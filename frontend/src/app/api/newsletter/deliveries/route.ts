import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { query } from '@/lib/db';
import {
  buildUnitedStatesTodayNewsletterEmail,
  dispatchSingleEmail,
  ensureNewsletterAutomationTables,
  getNewsletterEmailConfig,
  sendNewsletterForPublishedArticle,
} from '@/lib/newsletterAutomation';

export async function GET() {
  try {
    await ensureNewsletterAutomationTables();

    const rows = await query<any[]>(
      `SELECT id, article_id as articleId, article_slug as articleSlug, article_title as articleTitle,
              category, recipient_email as recipientEmail, matched_categories as matchedCategories,
              status, error_message as errorMessage, message_id as messageId, sent_at as sentAt
       FROM newsletter_deliveries
       ORDER BY id DESC
       LIMIT 100`
    );

    const deliveries = (Array.isArray(rows) ? rows : []).map((r) => {
      let matched: string[] = [];
      if (r.matchedCategories) {
        try {
          const parsed = JSON.parse(r.matchedCategories);
          if (Array.isArray(parsed)) matched = parsed;
        } catch {}
      }
      return {
        id: r.id,
        articleId: r.articleId,
        articleSlug: r.articleSlug,
        articleTitle: r.articleTitle,
        category: r.category,
        recipientEmail: r.recipientEmail,
        matchedCategories: matched,
        status: String(r.status || 'sent').toLowerCase(),
        errorMessage: r.errorMessage || null,
        messageId: r.messageId || null,
        sentAt: r.sentAt,
      };
    });

    const sentCount = deliveries.filter((d) => d.status === 'sent').length;
    const failedCount = deliveries.filter((d) => d.status === 'failed').length;

    const config = await getNewsletterEmailConfig();

    return NextResponse.json({
      success: true,
      deliveries,
      summary: {
        total: deliveries.length,
        sent: sentCount,
        failed: failedCount,
      },
      settings: {
        provider: config.provider,
        configured: config.configured,
        hasPassword: Boolean(config.smtpPass),
        fromName: config.fromName,
        fromEmail: config.fromEmail,
        replyToEmail: config.replyToEmail,
        enabled: config.enabled,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        deliveries: [],
        summary: { total: 0, sent: 0, failed: 0 },
        error: error?.message || 'Failed to load newsletter delivery history.',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureNewsletterAutomationTables();
    const body = await request.json();
    const { action } = body;
    const origin = request.headers.get('origin') || undefined;

    if (action === 'save_settings') {
      const {
        smtpHost = '',
        smtpPort = 587,
        smtpSecure = false,
        smtpUser = '',
        smtpPass,
        fromName = 'United States Today',
        fromEmail = 'headlines@united-statestoday.com',
        replyToEmail = 'headlines@united-statestoday.com',
        enabled = true,
      } = body;

      const existingRows = await query<any[]>('SELECT smtp_pass FROM newsletter_settings WHERE id = 1 LIMIT 1');
      const resolvedPass =
        smtpPass && String(smtpPass).trim().length > 0
          ? String(smtpPass).trim()
          : existingRows?.[0]?.smtp_pass || '';

      await query(
        `INSERT INTO newsletter_settings (id, provider, smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_name, from_email, reply_to_email, enabled)
         VALUES (1, 'smtp', ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           smtp_host = VALUES(smtp_host),
           smtp_port = VALUES(smtp_port),
           smtp_secure = VALUES(smtp_secure),
           smtp_user = VALUES(smtp_user),
           smtp_pass = VALUES(smtp_pass),
           from_name = VALUES(from_name),
           from_email = VALUES(from_email),
           reply_to_email = VALUES(reply_to_email),
           enabled = VALUES(enabled)`,
        [
          String(smtpHost || '').trim(),
          Number(smtpPort) || 587,
          smtpSecure ? 1 : 0,
          String(smtpUser || '').trim(),
          resolvedPass,
          String(fromName || 'United States Today').trim(),
          String(fromEmail || 'headlines@united-statestoday.com').trim(),
          String(replyToEmail || 'headlines@united-statestoday.com').trim(),
          enabled ? 1 : 0,
        ]
      );

      // Verify SMTP connection if credentials are provided
      let verified = false;
      let verifyError: string | null = null;
      if (smtpHost && smtpUser && resolvedPass) {
        try {
          const transporter = nodemailer.createTransport({
            host: String(smtpHost).trim(),
            port: Number(smtpPort) || 587,
            secure: Boolean(smtpSecure),
            auth: {
              user: String(smtpUser).trim(),
              pass: resolvedPass,
            },
          });
          await transporter.verify();
          verified = true;
        } catch (vErr: any) {
          verifyError = vErr?.message || 'SMTP verification failed';
        }
      }

      return NextResponse.json({
        success: true,
        verified,
        verifyError,
        message: verified
          ? 'Email settings saved and SMTP connection verified!'
          : verifyError
          ? `Settings saved, but SMTP verification failed: ${verifyError}`
          : 'Email settings saved.',
      });
    }

    if (action === 'preview') {
      const { articleSlug } = body;
      let row: any = null;
      if (articleSlug) {
        const rows = await query<any[]>(
          'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at FROM articles WHERE slug = ? LIMIT 1',
          [String(articleSlug)]
        );
        if (rows && rows[0]) row = rows[0];
      }
      if (!row) {
        const rows = await query<any[]>(
          'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at FROM articles WHERE LOWER(COALESCE(status, "published")) = "published" ORDER BY COALESCE(published_at, created_at) DESC LIMIT 1'
        );
        if (rows && rows[0]) row = rows[0];
      }

      const sampleArticle = row
        ? {
            id: row.id,
            slug: row.slug,
            title: row.title,
            category: row.category_name || 'Breaking News',
            subCategories: row.sub_categories,
            excerpt: row.excerpt,
            cardSummary: row.card_summary,
            content: row.content,
            imageUrl: row.image_url,
            authorName: row.author_name,
            date: row.date,
            publishedAt: row.published_at,
          }
        : {
            id: 1,
            slug: 'sample-breaking-news',
            title: 'Global Markets Rally as New Enterprise Growth Initiatives Accelerate',
            category: 'Corporate News',
            excerpt:
              'Major enterprises across technology, finance, and global trade reported stronger-than-expected quarterly momentum.',
            authorName: 'United States Today Editorial Desk',
            imageUrl: '/images/topic-hero-leaders.jpg',
            publishedAt: new Date(),
          };

      const built = await buildUnitedStatesTodayNewsletterEmail(sampleArticle, {
        siteUrl: origin,
        inlineAttachments: false,
      });

      return NextResponse.json({
        success: true,
        subject: built.subject,
        html: built.html,
      });
    }

    if (action === 'send_test') {
      const { testEmail, articleSlug } = body;
      if (!testEmail || !String(testEmail).includes('@')) {
        return NextResponse.json(
          { success: false, error: 'A valid recipient email address is required.' },
          { status: 400 }
        );
      }

      let row: any = null;
      if (articleSlug) {
        const rows = await query<any[]>(
          'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at FROM articles WHERE slug = ? LIMIT 1',
          [String(articleSlug)]
        );
        if (rows && rows[0]) row = rows[0];
      }
      if (!row) {
        const rows = await query<any[]>(
          'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at FROM articles WHERE LOWER(COALESCE(status, "published")) = "published" ORDER BY COALESCE(published_at, created_at) DESC LIMIT 1'
        );
        if (rows && rows[0]) row = rows[0];
      }

      if (!row) {
        return NextResponse.json(
          { success: false, error: 'No published article found to use for test delivery.' },
          { status: 400 }
        );
      }

      const config = await getNewsletterEmailConfig();
      const emailContent = await buildUnitedStatesTodayNewsletterEmail(
        {
          id: row.id,
          slug: row.slug,
          title: row.title,
          category: row.category_name || 'Breaking News',
          subCategories: row.sub_categories,
          excerpt: row.excerpt,
          cardSummary: row.card_summary,
          content: row.content,
          imageUrl: row.image_url,
          authorName: row.author_name,
          date: row.date,
          publishedAt: row.published_at,
        },
        { siteUrl: origin, inlineAttachments: config.provider === 'smtp' }
      );

      const sendRes = await dispatchSingleEmail(config, {
        to: String(testEmail).trim(),
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
        attachments: emailContent.attachments,
      });

      if (!sendRes.success) {
        return NextResponse.json(
          { success: false, error: sendRes.error || 'Failed to send test newsletter email.' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Test newsletter sent to ${String(testEmail).trim()}!`,
        messageId: sendRes.messageId || null,
      });
    }

    if (action === 'resend_article') {
      const { articleSlug, forceResend = false } = body;
      if (!articleSlug) {
        return NextResponse.json({ success: false, error: 'articleSlug is required.' }, { status: 400 });
      }
      const rows = await query<any[]>(
        'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at, status FROM articles WHERE slug = ? LIMIT 1',
        [String(articleSlug)]
      );
      if (!rows || !rows[0]) {
        return NextResponse.json({ success: false, error: 'Article not found.' }, { status: 404 });
      }
      const r = rows[0];
      if (String(r.status || '').toLowerCase() !== 'published') {
        return NextResponse.json(
          { success: false, error: 'Only published articles can be sent via newsletter.' },
          { status: 400 }
        );
      }
      const summary = await sendNewsletterForPublishedArticle(
        {
          id: r.id,
          slug: r.slug,
          title: r.title,
          category: r.category_name || 'Breaking News',
          subCategories: r.sub_categories,
          excerpt: r.excerpt,
          cardSummary: r.card_summary,
          content: r.content,
          imageUrl: r.image_url,
          authorName: r.author_name,
          date: r.date,
          publishedAt: r.published_at,
        },
        { siteUrl: origin, forceResend: Boolean(forceResend) }
      );
      return NextResponse.json({ success: true, summary });
    }

    return NextResponse.json({ success: false, error: 'Unknown action.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Newsletter delivery action failed.' },
      { status: 500 }
    );
  }
}
