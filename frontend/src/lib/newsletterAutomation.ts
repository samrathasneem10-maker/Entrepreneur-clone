import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { query } from '@/lib/db';
import { MAIN_CATEGORIES } from '@/data/categoriesData';

export interface NewsletterArticlePayload {
  id?: number | string | null;
  slug: string;
  title: string;
  category: string;
  subCategories?: string[] | string | null;
  excerpt?: string | null;
  cardSummary?: string | null;
  content?: string | null;
  imageUrl?: string | null;
  authorName?: string | null;
  date?: string | null;
  publishedAt?: Date | string | null;
}

export interface EmailConfig {
  provider: 'smtp' | 'resend' | 'none';
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  resendApiKey: string;
  fromName: string;
  fromEmail: string;
  replyToEmail: string;
  enabled: boolean;
  configured: boolean;
}

export interface DeliveryResultSummary {
  triggered: boolean;
  skippedReason?: string;
  matchedSubscribers: number;
  sentCount: number;
  failedCount: number;
  deliveries: Array<{
    recipientEmail: string;
    status: 'sent' | 'failed';
    matchedCategories: string[];
    messageId?: string | null;
    error?: string | null;
  }>;
}

const DEFAULT_FROM_NAME = 'United States Today';
const DEFAULT_FROM_EMAIL = 'headlines@united-statestoday.com';
const DEFAULT_REPLY_TO = 'headlines@united-statestoday.com';

let tablesEnsured = false;

export async function ensureNewsletterAutomationTables(): Promise<void> {
  if (tablesEnsured) return;
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS newsletter_deliveries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        article_id INT NULL,
        article_slug VARCHAR(255) NULL,
        article_title VARCHAR(500) NOT NULL,
        category VARCHAR(255) NOT NULL,
        recipient_email VARCHAR(255) NOT NULL,
        matched_categories TEXT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'sent',
        error_message TEXT NULL,
        message_id VARCHAR(255) NULL,
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_article_recipient (article_slug, recipient_email)
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS newsletter_settings (
        id INT PRIMARY KEY DEFAULT 1,
        provider VARCHAR(50) NOT NULL DEFAULT 'smtp',
        smtp_host VARCHAR(255) NULL,
        smtp_port INT NOT NULL DEFAULT 587,
        smtp_secure TINYINT(1) NOT NULL DEFAULT 0,
        smtp_user VARCHAR(255) NULL,
        smtp_pass VARCHAR(500) NULL,
        from_name VARCHAR(255) NOT NULL DEFAULT 'United States Today',
        from_email VARCHAR(255) NOT NULL DEFAULT 'headlines@united-statestoday.com',
        reply_to_email VARCHAR(255) NOT NULL DEFAULT 'headlines@united-statestoday.com',
        enabled TINYINT(1) NOT NULL DEFAULT 1,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await query(
      `INSERT IGNORE INTO newsletter_settings (id, provider, from_name, from_email, reply_to_email, enabled)
       VALUES (1, 'smtp', ?, ?, ?, 1)`,
      [DEFAULT_FROM_NAME, DEFAULT_FROM_EMAIL, DEFAULT_REPLY_TO]
    );

    const cols = await query<any[]>('SHOW COLUMNS FROM articles LIKE ?', ['newsletter_sent_at']);
    if (!Array.isArray(cols) || cols.length === 0) {
      await query('ALTER TABLE articles ADD COLUMN newsletter_sent_at DATETIME NULL');
    }

    const targetedCols = await query<any[]>('SHOW COLUMNS FROM articles LIKE ?', ['targeted_emails']);
    if (!Array.isArray(targetedCols) || targetedCols.length === 0) {
      await query('ALTER TABLE articles ADD COLUMN targeted_emails TEXT NULL');
    }

    const broadcastCols = await query<any[]>('SHOW COLUMNS FROM articles LIKE ?', ['broadcast_newsletter']);
    if (!Array.isArray(broadcastCols) || broadcastCols.length === 0) {
      await query('ALTER TABLE articles ADD COLUMN broadcast_newsletter TINYINT(1) NOT NULL DEFAULT 1');
    }

    tablesEnsured = true;
  } catch {
    // Graceful fallback if DDL is restricted
  }
}

export async function getNewsletterEmailConfig(): Promise<EmailConfig> {
  await ensureNewsletterAutomationTables();
  let dbRow: any = null;
  try {
    const rows = await query<any[]>('SELECT * FROM newsletter_settings WHERE id = 1 LIMIT 1');
    if (rows && rows[0]) dbRow = rows[0];
  } catch {}

  const resendApiKey = String(process.env.RESEND_API_KEY || '').trim();
  const smtpHost = String(process.env.SMTP_HOST || dbRow?.smtp_host || '').trim();
  const smtpPort = Number(process.env.SMTP_PORT || dbRow?.smtp_port || 587);
  const smtpSecure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : Boolean(dbRow?.smtp_secure === 1 || smtpPort === 465);
  const smtpUser = String(process.env.SMTP_USER || dbRow?.smtp_user || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || dbRow?.smtp_pass || '').trim();

  const fromName = String(
    process.env.NEWSLETTER_FROM_NAME || dbRow?.from_name || DEFAULT_FROM_NAME
  ).trim();
  const fromEmail = String(
    process.env.NEWSLETTER_FROM_EMAIL || process.env.SMTP_FROM || dbRow?.from_email || DEFAULT_FROM_EMAIL
  ).trim();
  const replyToEmail = String(
    process.env.NEWSLETTER_REPLY_TO || dbRow?.reply_to_email || DEFAULT_REPLY_TO
  ).trim();
  const enabled = dbRow?.enabled !== undefined ? Number(dbRow.enabled) !== 0 : true;

  const hasSmtp = Boolean(smtpHost && smtpUser && smtpPass);
  const hasResend = Boolean(resendApiKey);
  const provider: 'smtp' | 'resend' | 'none' =
    dbRow?.provider === 'resend' && hasResend
      ? 'resend'
      : hasSmtp
      ? 'smtp'
      : hasResend
      ? 'resend'
      : 'none';

  return {
    provider,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    resendApiKey,
    fromName,
    fromEmail,
    replyToEmail,
    enabled,
    configured: enabled && provider !== 'none',
  };
}

function normalizeCategoryToken(rawValue: string): string {
  return String(rawValue || '')
    .trim()
    .replace(/^newsletter-/i, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Resolve any newsletter or article category to a strict unique canonical identifier.
 * Matches only exact MAIN_CATEGORIES IDs, slugs, or exact display names (never
 * approximate words or cross-category subcategories) so unrelated categories never match.
 */
export function resolveStrictCategoryKey(rawValue: string): string | null {
  const clean = String(rawValue || '').trim();
  if (!clean) return null;

  const trimmedNoPrefix = clean.replace(/^newsletter-/i, '').trim();
  const normalized = normalizeCategoryToken(clean);
  if (!normalized) return null;

  for (const cat of MAIN_CATEGORIES) {
    const catNameToken = normalizeCategoryToken(cat.name);
    const catSlugToken = normalizeCategoryToken(cat.slug);

    if (
      String(cat.id) === trimmedNoPrefix ||
      cat.name.toLowerCase() === trimmedNoPrefix.toLowerCase() ||
      cat.slug.toLowerCase() === trimmedNoPrefix.toLowerCase() ||
      catNameToken === normalized ||
      catSlugToken === normalized
    ) {
      return `cat:${cat.id}`;
    }

    // Only keep explicit full-name display variants where UI uses an alternate main label
    if (cat.id === 1 && (normalized === 'breaking-business-news' || normalized === 'breaking-news')) {
      return `cat:1`;
    }
    if (cat.id === 7 && (normalized === 'technology-ai' || normalized === 'technology-and-ai')) {
      return `cat:7`;
    }
  }

  return `exact:${normalized}`;
}

export function resolveCanonicalCategoryKeys(rawValue: string): string[] {
  const key = resolveStrictCategoryKey(rawValue);
  return key ? [key] : [];
}

/**
 * Extract only the article's actual published category (never expanding optional
 * secondary sub-category tags into unrelated newsletter categories).
 */
export function extractArticleCategoryList(article: {
  category?: string | null;
  subCategories?: string[] | string | null;
}): string[] {
  const result: string[] = [];
  if (article.category) {
    String(article.category)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => result.push(s));
  }
  return Array.from(new Set(result));
}

export function matchSubscriberToArticleCategories(
  articleCategories: string[],
  subscriberNewsletters: string[]
): string[] {
  if (!articleCategories.length || !subscriberNewsletters.length) return [];

  const articleKeySet = new Set<string>();
  for (const cat of articleCategories) {
    const key = resolveStrictCategoryKey(cat);
    if (key) {
      articleKeySet.add(key);
    }
  }
  if (articleKeySet.size === 0) return [];

  const matched = new Set<string>();
  for (const subCat of subscriberNewsletters) {
    const subKey = resolveStrictCategoryKey(subCat);
    if (subKey && articleKeySet.has(subKey)) {
      matched.add(subCat.trim().toUpperCase());
    }
  }

  return Array.from(matched);
}

function parseSubscriberNewsletters(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((r) => String(r || '').trim()).filter(Boolean);
  if (typeof raw === 'string') {
    const t = raw.trim();
    if (!t) return [];
    try {
      const parsed = JSON.parse(t);
      if (Array.isArray(parsed)) return parsed.map((r) => String(r || '').trim()).filter(Boolean);
    } catch {}
    return t.split(',').map((r) => r.trim()).filter(Boolean);
  }
  return [];
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveSiteBaseUrl(originOverride?: string): string {
  const raw =
    originOverride ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
    'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export interface NewsletterEmailAttachment {
  filename: string;
  cid: string;
  path?: string;
  content?: Buffer;
  contentType?: string;
  contentDisposition?: 'inline' | 'attachment';
}

function resolvePublicFilePath(webPath: string): string | null {
  if (!webPath || !webPath.startsWith('/')) return null;
  const cleanRel = webPath.split('?')[0].replace(/^\/+/, '');
  const candidates = [
    path.join(/*turbopackIgnore: true*/ process.cwd(), 'public', cleanRel),
    path.join(/*turbopackIgnore: true*/ process.cwd(), '..', 'backend', cleanRel),
    path.join(/*turbopackIgnore: true*/ process.cwd(), '..', 'backend', 'public', cleanRel),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

async function normalizeInlineImageForEmail(
  source: { buffer?: Buffer; filePath?: string; mimeType?: string; fallbackName: string }
): Promise<{ content?: Buffer; path?: string; contentType?: string; filename: string }> {
  const lowerMime = String(source.mimeType || '').toLowerCase();
  const lowerPath = String(source.filePath || '').toLowerCase();
  const needsJpegConversion =
    lowerMime.includes('webp') ||
    lowerPath.endsWith('.webp') ||
    lowerPath.endsWith('.avif') ||
    lowerMime.includes('avif');

  if (needsJpegConversion) {
    try {
      const sharpMod = await import('sharp');
      const sharpFn = (sharpMod as any).default || sharpMod;
      const input = source.buffer ? source.buffer : source.filePath;
      if (input) {
        const jpgBuf: Buffer = await sharpFn(input)
          .flatten({ background: '#ffffff' })
          .jpeg({ quality: 90 })
          .toBuffer();
        const baseName = path.basename(source.fallbackName, path.extname(source.fallbackName)) || 'article-image';
        return {
          content: jpgBuf,
          contentType: 'image/jpeg',
          filename: `${baseName}.jpg`,
        };
      }
    } catch (convErr) {
      console.warn('Newsletter WebP-to-JPEG conversion fallback:', convErr);
    }
  }

  if (source.buffer) {
    return {
      content: source.buffer,
      contentType: source.mimeType || 'image/jpeg',
      filename: source.fallbackName,
    };
  }
  return {
    path: source.filePath,
    filename: source.fallbackName,
  };
}

export async function buildUnitedStatesTodayNewsletterEmail(
  article: NewsletterArticlePayload,
  options?: { siteUrl?: string; inlineAttachments?: boolean }
): Promise<{
  subject: string;
  html: string;
  text: string;
  attachments: NewsletterEmailAttachment[];
}> {
  const siteUrl = resolveSiteBaseUrl(options?.siteUrl);
  const siteDomain = (
    process.env.NEXT_PUBLIC_SITE_DOMAIN ||
    siteUrl.replace(/^https?:\/\//i, '').split('/')[0] ||
    'unitedstatestoday.com'
  ).toLowerCase();

  const articleUrl = `${siteUrl}/article/${encodeURIComponent(article.slug)}`;
  const manageUrl = `${siteUrl}/newsletters`;

  const categoryText = String(article.category || 'BREAKING NEWS').trim().toUpperCase();
  const titleText = String(article.title || '').trim();
  const authorText = String(article.authorName || '').trim();

  // Clean description from excerpt, cardSummary, or plain HTML content
  let descText = String(article.excerpt || article.cardSummary || '').trim();
  if (!descText && article.content) {
    descText = article.content
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (descText.length > 165) {
    descText = descText.slice(0, 162).trim() + '...';
  }

  // Format date like "DECEMBER 2, 2026" matching reference image
  const dateObj = article.publishedAt ? new Date(article.publishedAt) : new Date();
  const validDate = !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
  const formattedDate = validDate
    .toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    .toUpperCase();

  const attachments: NewsletterEmailAttachment[] = [];
  const useInlineCid = options?.inlineAttachments !== false;

  // Logo resolution (attach local public/logo.png via CID for Gmail/Outlook reliability)
  let logoSrc = `${siteUrl}/logo.png`;
  if (useInlineCid) {
    const logoFile = resolvePublicFilePath('/logo.png');
    if (logoFile) {
      attachments.push({
        filename: 'united-states-today-logo.png',
        path: logoFile,
        cid: 'ust-logo',
        contentDisposition: 'inline',
      });
      logoSrc = 'cid:ust-logo';
    }
  }

  // Featured image resolution (extract from content if imageUrl missing; handle data:image base64 via CID Buffer for Gmail)
  let rawImageUrl = String(article.imageUrl || '').trim();
  if ((!rawImageUrl || rawImageUrl.includes('placeholder')) && article.content) {
    const m = article.content.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (m && m[1]) rawImageUrl = m[1].trim();
  }
  if (rawImageUrl.includes('placeholder')) {
    rawImageUrl = '';
  }

  let articleImageSrc = '';
  if (rawImageUrl) {
    const dataUriMatch = rawImageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/i);
    if (dataUriMatch) {
      if (useInlineCid) {
        const mimeType = dataUriMatch[1].toLowerCase();
        const ext = (mimeType.split('/')[1] || 'png').replace('+xml', '').replace('jpeg', 'jpg');
        try {
          const imgBuffer = Buffer.from(dataUriMatch[2], 'base64');
          if (imgBuffer.length > 0) {
            const normalized = await normalizeInlineImageForEmail({
              buffer: imgBuffer,
              mimeType,
              fallbackName: `article-image.${ext}`,
            });
            attachments.push({
              ...normalized,
              cid: 'ust-article-image',
              contentDisposition: 'inline',
            });
            articleImageSrc = 'cid:ust-article-image';
          }
        } catch {}
      } else {
        // In browser HTML preview modal, data URI renders directly
        articleImageSrc = rawImageUrl;
      }
    } else if (rawImageUrl.startsWith('http://localhost') || rawImageUrl.startsWith('/')) {
      const localPath = rawImageUrl.startsWith('http://localhost')
        ? '/' + rawImageUrl.replace(/^https?:\/\/[^/]+\/?/, '')
        : rawImageUrl;
      const diskFile = useInlineCid ? resolvePublicFilePath(localPath) : null;
      if (diskFile) {
        const normalized = await normalizeInlineImageForEmail({
          filePath: diskFile,
          fallbackName: path.basename(diskFile),
        });
        attachments.push({
          ...normalized,
          cid: 'ust-article-image',
          contentDisposition: 'inline',
        });
        articleImageSrc = 'cid:ust-article-image';
      } else if (useInlineCid) {
        const fallbackFile = resolvePublicFilePath('/images/topic-hero-leaders.jpg');
        if (fallbackFile) {
          attachments.push({
            filename: 'article-image.jpg',
            path: fallbackFile,
            cid: 'ust-article-image',
            contentDisposition: 'inline',
          });
          articleImageSrc = 'cid:ust-article-image';
        }
      } else {
        articleImageSrc = rawImageUrl.startsWith('/') ? `${siteUrl}${rawImageUrl}` : rawImageUrl;
      }
    } else {
      articleImageSrc = rawImageUrl;
    }
  }

  const subject = `${article.category || 'Breaking News'}: ${titleText}`;
  const currentYear = new Date().getFullYear();

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
  <style type="text/css">
    @media only screen and (max-width: 620px) {
      .email-shell { padding: 14px 10px !important; }
      .email-card { padding: 14px !important; }
      .article-img-col, .article-text-col {
        display: block !important;
        width: 100% !important;
        padding-right: 0 !important;
      }
      .article-img-col { padding-bottom: 12px !important; }
      .article-img { width: 100% !important; max-width: 100% !important; height: auto !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; font-family: Arial, Helvetica, sans-serif; color: #111827;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #ffffff;">
    <tr>
      <td align="center" style="padding: 16px 10px;">
        <!-- Outer Warm Cream Container matching Reference Image 4 -->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="max-width: 560px; width: 100%; background-color: #FAF8F3; border: 1px solid #EDE8DD;">
          <tr>
            <td class="email-shell" align="center" style="padding: 20px 24px 20px 24px;">
              <!-- Top Website Domain -->
              <div style="font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; color: #78716C; letter-spacing: 0.02em; margin-bottom: 10px;">
                ${escapeHtml(siteDomain)}
              </div>

              <!-- United States Today Logo Header -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto 16px auto; background-color: #FFFFFF; border: 1px solid #EFECE5;">
                <tr>
                  <td align="center" style="padding: 8px 18px;">
                    <a href="${escapeHtml(siteUrl)}" style="text-decoration: none; display: inline-block;">
                      <img src="${escapeHtml(logoSrc)}" alt="United States Today" height="32" style="height: 32px; width: auto; display: block; border: 0;" />
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Category Heading & Publication Date -->
              <h1 style="font-family: Georgia, 'Times New Roman', serif; font-size: 18px; font-weight: 700; color: #111827; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 4px 0; line-height: 1.25;">
                ${escapeHtml(categoryText)}
              </h1>
              <p style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #857F75; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 18px 0;">
                ${escapeHtml(formattedDate)}
              </p>

              <!-- Main White Article Card -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color: #FFFFFF; border: 1px solid #EAE6DD;">
                <tr>
                  <td class="email-card" style="padding: 16px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                      <tr>
                        ${
                          articleImageSrc
                            ? `<td class="article-img-col" width="175" valign="top" style="width: 175px; padding-right: 16px; vertical-align: top;">
                          <a href="${escapeHtml(articleUrl)}" style="text-decoration: none; display: block;">
                            <img class="article-img" src="${escapeHtml(articleImageSrc)}" alt="${escapeHtml(titleText)}" width="175" height="118" style="width: 175px; max-width: 175px; height: 118px; object-fit: cover; display: block; border: 0;" />
                          </a>
                        </td>`
                            : ''
                        }
                        <td class="article-text-col" valign="top" align="left" style="vertical-align: top; text-align: left;">
                          <h2 style="font-family: Georgia, 'Times New Roman', serif; font-size: 16px; font-weight: 700; color: #111827; line-height: 1.3; margin: 0 0 6px 0;">
                            <a href="${escapeHtml(articleUrl)}" style="color: #111827; text-decoration: none;">
                              ${escapeHtml(titleText)}
                            </a>
                          </h2>
                          ${
                            descText
                              ? `<p style="font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #4B5563; line-height: 1.48; margin: 0 0 8px 0;">
                            ${escapeHtml(descText)}
                          </p>`
                              : ''
                          }
                          ${
                            authorText
                              ? `<p style="font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; color: #6B7280; margin: 0 0 10px 0;">
                            By ${escapeHtml(authorText)}
                          </p>`
                              : ''
                          }
                          <div>
                            <a href="${escapeHtml(articleUrl)}" style="font-family: Arial, Helvetica, sans-serif; font-size: 10px; font-weight: 700; color: #991B1B; text-transform: uppercase; letter-spacing: 0.04em; text-decoration: underline;">
                              READ FULL ARTICLE &raquo;
                            </a>
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Email Footer -->
              <div style="border-top: 1px solid #EAE4D8; margin-top: 18px; padding-top: 14px; font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #78716C; line-height: 1.6; text-align: center;">
                <div>&copy; ${currentYear} United States Today LLC. All Rights Reserved.</div>
                <div>You received this email because you are on the United States Today distribution list.</div>
                <div>
                  To manage your notification preferences, <a href="${escapeHtml(manageUrl)}" style="color: #991B1B; text-decoration: underline;">click here</a>.
                </div>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `UNITED STATES TODAY — ${categoryText}`,
    formattedDate,
    '',
    titleText,
    descText ? `\n${descText}` : '',
    authorText ? `\nBy ${authorText}` : '',
    `\nRead Full Article: ${articleUrl}`,
    '',
    `Manage notification preferences: ${manageUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text, attachments };
}

export async function dispatchSingleEmail(
  config: EmailConfig,
  params: {
    to: string;
    subject: string;
    html: string;
    text: string;
    attachments?: NewsletterEmailAttachment[];
  }
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const fromHeader = `"${config.fromName || DEFAULT_FROM_NAME}" <${config.fromEmail || DEFAULT_FROM_EMAIL}>`;
  const replyToHeader = config.replyToEmail || DEFAULT_REPLY_TO;

  if (!config.configured) {
    return {
      success: false,
      error:
        'Email service not configured. Add SMTP credentials in .env.local or Admin → Newsletter → Email Settings.',
    };
  }

  try {
    if (config.provider === 'resend' && config.resendApiKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromHeader,
          to: [params.to],
          reply_to: replyToHeader,
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          error: data?.message || data?.error || `Resend HTTP ${res.status}`,
        };
      }
      return { success: true, messageId: data?.id || null };
    }

    if (config.provider === 'smtp') {
      const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpSecure,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
      });

      const info = await transporter.sendMail({
        from: fromHeader,
        to: params.to,
        replyTo: replyToHeader,
        subject: params.subject,
        html: params.html,
        text: params.text,
        attachments: params.attachments || [],
      });

      return { success: true, messageId: info?.messageId || undefined };
    }

    return { success: false, error: 'Unsupported email provider configuration.' };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Email transport error',
    };
  }
}

export function parseTargetedEmails(raw: unknown): string[] {
  if (!raw) return [];
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw.map((x) => String(x || '').trim());
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          list = parsed.map((x) => String(x || '').trim());
        } else {
          list = trimmed.split(/[\s,;]+/).map((x) => x.trim());
        }
      } catch {
        list = trimmed.split(/[\s,;]+/).map((x) => x.trim());
      }
    }
  }
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const item of list) {
    const lower = item.toLowerCase();
    if (!lower || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower)) continue;
    if (!seen.has(lower)) {
      seen.add(lower);
      valid.push(item);
    }
  }
  return valid;
}

export async function sendNewsletterForPublishedArticle(
  article: NewsletterArticlePayload,
  options?: {
    siteUrl?: string;
    forceResend?: boolean;
    targetedEmails?: string[] | string | null;
    broadcastToSubscribers?: boolean;
  }
): Promise<DeliveryResultSummary> {
  await ensureNewsletterAutomationTables();

  const slug = String(article.slug || '').trim();
  if (!slug) {
    return {
      triggered: false,
      skippedReason: 'Missing article slug.',
      matchedSubscribers: 0,
      sentCount: 0,
      failedCount: 0,
      deliveries: [],
    };
  }

  // Validate published status and actual category directly from the articles table in MySQL
  let effectiveArticle: NewsletterArticlePayload = { ...article };
  let dbTargetedEmails: unknown = undefined;
  let dbBroadcastFlag: boolean | undefined = undefined;
  try {
    const dbRows = await query<any[]>(
      'SELECT id, slug, title, category_name, excerpt, card_summary, content, image_url, author_name, date, published_at, status, targeted_emails, broadcast_newsletter FROM articles WHERE slug = ? LIMIT 1',
      [slug]
    );
    const dbRow = dbRows?.[0];
    if (dbRow) {
      const dbStatus = String(dbRow.status || '').toLowerCase().trim();
      if (dbStatus !== 'published') {
        return {
          triggered: false,
          skippedReason: `Article status "${dbRow.status}" is not published.`,
          matchedSubscribers: 0,
          sentCount: 0,
          failedCount: 0,
          deliveries: [],
        };
      }
      effectiveArticle = {
        ...effectiveArticle,
        id: dbRow.id,
        slug: dbRow.slug,
        title: dbRow.title || effectiveArticle.title,
        category: dbRow.category_name || '',
        excerpt: dbRow.excerpt ?? effectiveArticle.excerpt,
        cardSummary: dbRow.card_summary ?? effectiveArticle.cardSummary,
        content: dbRow.content ?? effectiveArticle.content,
        imageUrl: dbRow.image_url ?? effectiveArticle.imageUrl,
        authorName: dbRow.author_name ?? effectiveArticle.authorName,
        date: dbRow.date ?? effectiveArticle.date,
        publishedAt: dbRow.published_at ?? effectiveArticle.publishedAt,
      };
      dbTargetedEmails = dbRow.targeted_emails;
      dbBroadcastFlag =
        dbRow.broadcast_newsletter === undefined
          ? true
          : Boolean(Number(dbRow.broadcast_newsletter));
    }
  } catch {}

  const articleCategories = extractArticleCategoryList(effectiveArticle);

  if (articleCategories.length === 0) {
    return {
      triggered: false,
      skippedReason: 'Missing valid article category.',
      matchedSubscribers: 0,
      sentCount: 0,
      failedCount: 0,
      deliveries: [],
    };
  }

  // Prevent duplicate newsletters if already sent for this article unless forced
  if (!options?.forceResend) {
    try {
      const existingDelivered = await query<any[]>(
        'SELECT COUNT(*) as c FROM newsletter_deliveries WHERE article_slug = ? AND status = "sent"',
        [slug]
      );
      if (Number(existingDelivered?.[0]?.c || 0) > 0) {
        return {
          triggered: false,
          skippedReason: 'Newsletter already delivered for this article.',
          matchedSubscribers: 0,
          sentCount: 0,
          failedCount: 0,
          deliveries: [],
        };
      }
    } catch {}
  }

  // Resolve targeted Mail Box recipients and subscriber broadcast flag
  const storedTargeted: unknown =
    options?.targetedEmails !== undefined ? options.targetedEmails : dbTargetedEmails;
  const shouldBroadcast =
    options?.broadcastToSubscribers !== undefined
      ? options.broadcastToSubscribers
      : dbBroadcastFlag !== undefined
      ? dbBroadcastFlag
      : true;

  // Deduplicate matching subscribers + targeted emails by lowercase email
  const matchedMap = new Map<string, { email: string; matchedCategories: string[] }>();

  if (shouldBroadcast) {
    let subscribersRows: any[] = [];
    try {
      subscribersRows = await query<any[]>(
        'SELECT id, email, COALESCE(status, "active") as status, newsletters FROM subscribers WHERE LOWER(COALESCE(status, "active")) = "active" ORDER BY id DESC'
      );
    } catch {
      subscribersRows = [];
    }

    for (const row of subscribersRows) {
      const email = String(row.email || '').trim();
      const emailLower = email.toLowerCase();
      if (!emailLower || !emailLower.includes('@')) continue;

      const subCategories = parseSubscriberNewsletters(row.newsletters);
      if (subCategories.length === 0) continue;

      const matched = matchSubscriberToArticleCategories(articleCategories, subCategories);
      if (matched.length > 0 && !matchedMap.has(emailLower)) {
        matchedMap.set(emailLower, { email, matchedCategories: matched });
      }
    }
  }

  for (const targetedEmail of parseTargetedEmails(storedTargeted)) {
    const emailLower = targetedEmail.toLowerCase();
    if (!matchedMap.has(emailLower)) {
      matchedMap.set(emailLower, {
        email: targetedEmail,
        matchedCategories: [effectiveArticle.category.toUpperCase()],
      });
    }
  }

  if (matchedMap.size === 0) {
    return {
      triggered: true,
      skippedReason: 'No subscribers or targeted recipients matched this article.',
      matchedSubscribers: 0,
      sentCount: 0,
      failedCount: 0,
      deliveries: [],
    };
  }

  const emailConfig = await getNewsletterEmailConfig();
  const emailContent = await buildUnitedStatesTodayNewsletterEmail(effectiveArticle, {
    siteUrl: options?.siteUrl,
    inlineAttachments: emailConfig.provider === 'smtp',
  });

  const numericArticleId =
    effectiveArticle.id !== undefined && effectiveArticle.id !== null && !Number.isNaN(Number(effectiveArticle.id))
      ? Number(effectiveArticle.id)
      : null;

  let sentCount = 0;
  let failedCount = 0;
  const deliveries: DeliveryResultSummary['deliveries'] = [];

  for (const [, target] of matchedMap) {
    // Double-check per-recipient duplicate guard
    if (!options?.forceResend) {
      try {
        const dup = await query<any[]>(
          'SELECT id FROM newsletter_deliveries WHERE article_slug = ? AND LOWER(recipient_email) = ? AND status = "sent" LIMIT 1',
          [slug, target.email.toLowerCase()]
        );
        if (dup && dup.length > 0) {
          continue;
        }
      } catch {}
    }

    const sendRes = await dispatchSingleEmail(emailConfig, {
      to: target.email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
      attachments: emailContent.attachments,
    });

    const deliveryStatus: 'sent' | 'failed' = sendRes.success ? 'sent' : 'failed';
    if (deliveryStatus === 'sent') sentCount += 1;
    else failedCount += 1;

    deliveries.push({
      recipientEmail: target.email,
      status: deliveryStatus,
      matchedCategories: target.matchedCategories,
      messageId: sendRes.messageId || null,
      error: sendRes.error || null,
    });

    try {
      await query(
        `INSERT INTO newsletter_deliveries
          (article_id, article_slug, article_title, category, recipient_email, matched_categories, status, error_message, message_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           article_title = VALUES(article_title),
           category = VALUES(category),
           matched_categories = VALUES(matched_categories),
           status = VALUES(status),
           error_message = VALUES(error_message),
           message_id = VALUES(message_id),
           sent_at = CURRENT_TIMESTAMP`,
        [
          numericArticleId,
          slug,
          article.title,
          article.category || 'Breaking News',
          target.email.toLowerCase(),
          JSON.stringify(target.matchedCategories),
          deliveryStatus,
          sendRes.error || null,
          sendRes.messageId || null,
        ]
      );
    } catch (logErr) {
      console.warn('Failed to log newsletter delivery:', logErr);
    }
  }

  if (sentCount > 0 && numericArticleId) {
    try {
      await query('UPDATE articles SET newsletter_sent_at = NOW() WHERE id = ?', [numericArticleId]);
    } catch {}
  }

  return {
    triggered: true,
    matchedSubscribers: matchedMap.size,
    sentCount,
    failedCount,
    deliveries,
  };
}
