import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { query } from '@/lib/db';
import { ALL_ARTICLES } from '@/data/newsData';
import { formatPublicationDate } from '@/lib/dateUtils';
import { resolveArticleAuthor } from '@/lib/authorUtils';
import {
  BLOCKED_ACCOUNT_MESSAGE,
  ensureWriterQuotaColumns,
  evaluateAndSyncWriterQuota,
  normalizeAccountStatus,
  normalizeUserRole,
} from '@/lib/writerQuota';
import {
  ensureNewsletterAutomationTables,
  parseTargetedEmails,
  sendNewsletterForPublishedArticle,
} from '@/lib/newsletterAutomation';
import {
  handleContributorArticleSubmitted,
  runContributorWeeklySchedulerTick,
} from '@/lib/contributorAutomation';

async function checkWriterHoldAndResolveAuthor(body: any, targetStatus: string): Promise<{
  blocked: boolean;
  error?: string;
  authorId?: number | null;
  submittedByUserId?: number | null;
}> {
  try {
    await ensureWriterQuotaColumns();
    const cookieStore = await cookies();
    const cookieEmail = cookieStore.get('user_email')?.value;
    const cookieRole = String(cookieStore.get('user_role')?.value || '').toLowerCase().trim();

    // Check active session user first so blocked accounts cannot bypass via forged payload
    if (cookieEmail) {
      const sessionRows = await query<any[]>(
        'SELECT id, role, account_status FROM users WHERE LOWER(email) = ? LIMIT 1',
        [cookieEmail.trim().toLowerCase()]
      );
      if (sessionRows && sessionRows[0] && normalizeAccountStatus(sessionRows[0].account_status) === 'blocked') {
        return {
          blocked: true,
          error: BLOCKED_ACCOUNT_MESSAGE,
          authorId: Number(sessionRows[0].id),
          submittedByUserId: Number(sessionRows[0].id),
        };
      }
    }

    const candidateEmail = String(body?.submittedByEmail || body?.authorEmail || cookieEmail || '').trim().toLowerCase();

    let userRow: any = null;
    if (candidateEmail) {
      const rows = await query<any[]>(
        'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, writer_name FROM users WHERE LOWER(email) = ? LIMIT 1',
        [candidateEmail]
      );
      if (rows && rows.length > 0) {
        userRow = rows[0];
      }
    } else if (body?.submittedByUserId || body?.authorId) {
      const rows = await query<any[]>(
        'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, writer_name FROM users WHERE id = ? LIMIT 1',
        [Number(String(body?.submittedByUserId || body.authorId).replace(/^db-/, ''))]
      );
      if (rows && rows.length > 0) {
        userRow = rows[0];
      }
    }

    if (!userRow) {
      return { blocked: false, authorId: null, submittedByUserId: null };
    }

    if (cookieRole !== 'admin' && normalizeAccountStatus(userRow.account_status) === 'blocked') {
      return {
        blocked: true,
        error: BLOCKED_ACCOUNT_MESSAGE,
        authorId: Number(userRow.id),
        submittedByUserId: Number(userRow.id),
      };
    }

    const normStatus = String(targetStatus || '').toLowerCase().replace(/\s+/g, '_');
    const isSubmission = normStatus === 'pending_review' || normStatus === 'published';
    const role = normalizeUserRole(userRow.role);

    if (role === 'writer' && isSubmission) {
      if (String(userRow.writer_type || '').toLowerCase().trim() === 'contributor' && Number(userRow.id) > 0) {
        try {
          await runContributorWeeklySchedulerTick({ onlyUserId: Number(userRow.id) });
          const refreshedUserRows = await query<any[]>(
            'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, writer_name, created_at FROM users WHERE id = ? LIMIT 1',
            [userRow.id]
          );
          if (refreshedUserRows?.[0]) {
            userRow = refreshedUserRows[0];
          }
        } catch {}
      }
      if (normalizeAccountStatus(userRow.account_status) === 'blocked') {
        return {
          blocked: true,
          error: BLOCKED_ACCOUNT_MESSAGE,
          authorId: Number(userRow.id),
          submittedByUserId: Number(userRow.id),
        };
      }
      const quota = await evaluateAndSyncWriterQuota(userRow);
      if (quota.isOnHold) {
        return {
          blocked: true,
          error:
            'Your contributor account is currently on hold because the weekly 5-article quota was not met. You cannot submit articles until an administrator restores your access.',
          authorId: Number(userRow.id),
          submittedByUserId: Number(userRow.id),
        };
      }
    }

    return {
      blocked: false,
      authorId: Number(userRow.id) || null,
      submittedByUserId: Number(userRow.id) || null,
    };
  } catch {
    return { blocked: false, authorId: null, submittedByUserId: null };
  }
}

async function resolveSafeAuthorsTableId(authorName?: string, candidateId?: number | null): Promise<number | null> {
  try {
    if (authorName && authorName.trim()) {
      const cleanName = authorName.trim().toLowerCase();
      const byName = await query<any[]>('SELECT id FROM authors WHERE LOWER(TRIM(name)) = ? LIMIT 1', [cleanName]);
      if (byName && byName[0]?.id) {
        return Number(byName[0].id);
      }
    }
    if (candidateId && Number(candidateId) > 0) {
      const byId = await query<any[]>('SELECT id FROM authors WHERE id = ? LIMIT 1', [Number(candidateId)]);
      if (byId && byId[0]?.id) {
        return Number(byId[0].id);
      }
    }
  } catch {}
  return null;
}

const PLACEMENT_LIMITS: Record<string, number> = {
  latest_news: 9,
  hero_section: 8,
  hero_section_2: 1,
  trending_news: 5,
};

async function handlePlacementAssignment(articleId: number, placement: string, status: string) {
  const normPlacement = (placement || 'none').toLowerCase().trim();
  const normStatus = (status || 'published').toLowerCase().replace(/\s+/g, '_');

  if (normStatus !== 'published' || normPlacement === 'none' || !normPlacement) {
    await query('UPDATE articles SET placement_order = NULL WHERE id = ?', [articleId]);
    return;
  }

  const limit = PLACEMENT_LIMITS[normPlacement];
  if (!limit) {
    return;
  }

  // 1. Shift all existing articles with this placement down by 1 position (order = order + 1)
  await query(
    'UPDATE articles SET placement_order = COALESCE(placement_order, 1) + 1 WHERE LOWER(COALESCE(placement, "none")) = ? AND id != ?',
    [normPlacement, articleId]
  );

  // 2. Assign position 1 to the newly assigned article
  await query(
    'UPDATE articles SET placement = ?, placement_order = 1 WHERE id = ?',
    [normPlacement, articleId]
  );

  // 3. Overflow: Any article that moved beyond capacity is automatically removed from homepage placement
  // Note: it is NOT deleted; it remains published and visible in its category page
  await query(
    'UPDATE articles SET placement = "none", placement_order = NULL WHERE LOWER(COALESCE(placement, "none")) = ? AND placement_order > ?',
    [normPlacement, limit]
  );
}


const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  // Delegate directly to the backend service in the backend folder
  try {
    const url = new URL(request.url);
    const backendRes = await fetch(`${BACKEND_URL}/api/articles${url.search}`, {
      cache: 'no-store',
    });
    if (backendRes.ok) {
      const data = await backendRes.json();
      if (data?.success && Array.isArray(data.data) && data.data.length > 0) {
        try {
          await ensureNewsletterAutomationTables();
          const ids = data.data
            .map((item: any) => Number(item?.dbId))
            .filter((n: number) => !Number.isNaN(n) && n > 0);
          if (ids.length > 0) {
            const placeholders = ids.map(() => '?').join(', ');
            const metaRows = await query<any[]>(
              `SELECT id, targeted_emails, COALESCE(broadcast_newsletter, 1) as broadcast_newsletter FROM articles WHERE id IN (${placeholders})`,
              ids
            );
            const metaMap = new Map<number, any>();
            for (const mr of metaRows || []) {
              metaMap.set(Number(mr.id), mr);
            }
            data.data = data.data.map((item: any) => {
              const mr = metaMap.get(Number(item?.dbId));
              if (!mr) return item;
              return {
                ...item,
                targetedEmails: parseTargetedEmails(mr.targeted_emails),
                broadcastToSubscribers:
                  mr.broadcast_newsletter === undefined
                    ? true
                    : Boolean(Number(mr.broadcast_newsletter)),
              };
            });
          }
        } catch {}
      }
      return NextResponse.json(data);
    }
  } catch (backendErr) {
    // Fallback to local handling if backend server is starting
  }

  const category = searchParams.get('category');
  const author = searchParams.get('author');
  const status = searchParams.get('status');
  const slug = searchParams.get('slug');
  const placement = searchParams.get('placement');
  const getCounts = searchParams.get('counts') === 'true';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const limit = Math.min(Number(searchParams.get('limit')) || 20, 200);
  const offset = (page - 1) * limit;

  try {
    await ensureNewsletterAutomationTables();
    // If counts requested, return status counts for Reader / Writer Dashboard tabs
    if (getCounts) {
      const countsRows = await query<any[]>(
        'SELECT COALESCE(status, "published") as status, COUNT(*) as count FROM articles GROUP BY COALESCE(status, "published")'
      );
      const counts: Record<string, number> = {
        modified: 0,
        published: 0,
        draft: 0,
        pending_review: 0,
        rejected: 0,
        trash: 0,
      };
      if (Array.isArray(countsRows)) {
        countsRows.forEach((r) => {
          const s = String(r.status).toLowerCase().replace(/\s+/g, '_');
          counts[s] = (counts[s] || 0) + (Number(r.count) || 0);
        });
      }
      try {
        const modRows = await query<any[]>(
          'SELECT COUNT(*) as c FROM articles WHERE LOWER(status) = "modified" OR (updated_at > created_at AND LOWER(status) != "trash")'
        );
        if (modRows && modRows[0] && Number(modRows[0].c) > 0) {
          counts.modified = Number(modRows[0].c);
        }
      } catch {}
      return NextResponse.json({ success: true, counts });
    }

    // Base WHERE clause
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (category) {
      whereClause += ' AND a.category_name = ?';
      params.push(category);
    }
    if (author) {
      whereClause += ' AND a.author_name = ?';
      params.push(author);
    }
    if (status) {
      const s = status.toLowerCase().replace(/\s+/g, '_');
      if (s === 'modified') {
        whereClause += ' AND (LOWER(COALESCE(a.status, "published")) = "modified" OR (a.updated_at > a.created_at AND LOWER(COALESCE(a.status, "published")) != "trash"))';
      } else if (s === 'pending_review') {
        whereClause += ' AND (LOWER(COALESCE(a.status, "published")) = "pending_review" OR LOWER(COALESCE(a.status, "published")) = "pending review")';
      } else {
        whereClause += ' AND LOWER(COALESCE(a.status, "published")) = ?';
        params.push(s);
      }
    }
    if (slug) {
      whereClause += ' AND (a.slug = ? OR a.id = ?)';
      params.push(slug, slug);
    }
    if (placement) {
      const p = placement.toLowerCase().trim();
      if (p === 'none') {
        whereClause += ' AND (a.placement IS NULL OR LOWER(a.placement) = "none" OR a.placement = "")';
      } else {
        whereClause += ' AND LOWER(COALESCE(a.placement, "none")) = ?';
        params.push(p);
      }
    }

    // 1. Fetch total count for pagination
    const countSql = `SELECT COUNT(*) as total FROM articles a ${whereClause}`;
    const countRows = await query<any[]>(countSql, params);
    const total = Number(countRows[0]?.total) || 0;

    // 2. Fetch paginated rows (ordered by newest first)
    const sql = `
      SELECT 
        a.id,
        a.slug,
        a.title,
        a.category_name as category,
        a.author_name as authorName,
        a.editor,
        a.date,
        a.published_at as publishedAt,
        a.read_time as readTime,
        a.excerpt,
        a.content,
        a.image_url as imageUrl,
        a.image_aspect as imageAspect,
        a.views,
        a.is_hero as isHero,
        a.is_featured as isFeatured,
        COALESCE(a.status, 'published') as status,
        COALESCE(a.placement, 'none') as placement,
        a.placement_order as placementOrder,
        COALESCE(a.newsletter_banner, 'auto') as newsletterBanner,
        a.rejection_reason as rejectionReason,
        a.reviewer_notes as reviewerNotes,
        a.tags,
        a.card_summary as cardSummary,
        a.focus_keyword as focusKeyword,
        a.meta_description as metaDescription,
        a.sub_categories as subCategories,
        a.targeted_emails as targetedEmails,
        COALESCE(a.broadcast_newsletter, 1) as broadcastNewsletter,
        a.created_at as createdAt,
        a.updated_at as updatedAt,
        COALESCE(u.avatar, au.avatar) as authorAvatar,
        COALESCE(au.role, 'Staff Contributor') as authorTitle,
        COALESCE(u.bio, au.bio) as authorBio,
        COALESCE(u.linkedin_url, au.linkedin_url) as authorLinkedinUrl
      FROM articles a
      LEFT JOIN authors au ON (a.author_id = au.id OR LOWER(TRIM(a.author_name)) = LOWER(TRIM(au.name)))
      LEFT JOIN users u ON (a.author_id = u.id OR LOWER(TRIM(a.author_name)) = LOWER(TRIM(u.name)) OR LOWER(TRIM(a.author_name)) = LOWER(TRIM(u.writer_name)))
      ${whereClause}
      ${(placement && placement.toLowerCase().trim() !== 'all')
        ? 'ORDER BY CASE WHEN a.placement_order IS NOT NULL AND a.placement_order > 0 THEN a.placement_order ELSE 999999 END ASC, COALESCE(a.updated_at, a.published_at, a.created_at) DESC, a.id DESC'
        : 'ORDER BY COALESCE(a.updated_at, a.published_at, a.created_at) DESC, a.id DESC'}
      LIMIT ? OFFSET ?
    `;

    const queryParams = [...params, limit, offset];
    const rows = await query(sql, queryParams);

    const formatted = (rows as any[]).map((r) => {
      let resolvedImg = r.imageUrl;
      if (!resolvedImg || resolvedImg.includes('placeholder')) {
        if (r.content) {
          const m = r.content.match(/<img[^>]+src=["']([^"']+)["']/i);
          if (m && m[1] && m[1].trim() !== '') {
            resolvedImg = m[1];
          }
        }
      }
      if (!resolvedImg || resolvedImg.includes('placeholder')) {
        resolvedImg = r.imageUrl && !r.imageUrl.includes('placeholder') ? r.imageUrl : '';
      }
      const displayDate = r.publishedAt
        ? formatPublicationDate(r.publishedAt)
        : (r.date || formatPublicationDate(r.createdAt));

      const resolvedAuthor = resolveArticleAuthor(r);

      return {
        id: r.slug || String(r.id),
        dbId: r.id,
        slug: r.slug,
        title: r.title,
        category: r.category || 'Business',
        editor: r.editor,
        date: displayDate,
        publishedAt: r.publishedAt ? new Date(r.publishedAt).toISOString() : null,
        readTime: r.readTime || '5 min read',
        excerpt: r.excerpt || '',
        content: r.content || '',
        imageUrl: resolvedImg || '',
        imageAspect: r.imageAspect,
        views: r.views || '1',
        placement: r.placement || 'none',
        placementOrder: r.placementOrder || null,
        status: (r.status || 'published').toLowerCase(),
      rejectionReason: r.rejectionReason || null,
      reviewerNotes: r.reviewerNotes || null,
      tags: r.tags ? (typeof r.tags === 'string' && (r.tags.startsWith('[') || r.tags.startsWith('{')) ? JSON.parse(r.tags) : r.tags.split(',').map((t: string) => t.trim())) : [],
      cardSummary: r.cardSummary || r.excerpt || '',
      focusKeyword: r.focusKeyword || '',
      metaDescription: r.metaDescription || '',
      subCategories: r.subCategories ? (typeof r.subCategories === 'string' && (r.subCategories.startsWith('[') || r.subCategories.startsWith('{')) ? JSON.parse(r.subCategories) : r.subCategories.split(',').map((s: string) => s.trim())) : [],
      targetedEmails: parseTargetedEmails(r.targetedEmails),
      broadcastToSubscribers: r.broadcastNewsletter === undefined ? true : Boolean(Number(r.broadcastNewsletter)),
      createdAt: r.createdAt || null,
      updatedAt: r.updatedAt || null,
      author: {
        name: resolvedAuthor.name,
        avatar: resolvedAuthor.avatar,
        title: resolvedAuthor.title,
        bio: resolvedAuthor.bio,
        linkedinUrl: resolvedAuthor.linkedinUrl,
      },
      authorLinkedinUrl: resolvedAuthor.linkedinUrl,
      };
    });

    return NextResponse.json({
      success: true,
      source: 'database',
      count: formatted.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      hasMore: offset + formatted.length < total,
      data: formatted,
    });
  } catch (error: any) {
    console.warn('MySQL articles query failed, falling back to static data:', error?.message);

    // Filter out the 4 old articles from fallback
    const excludedSlugs = [
      '53-side-hustle-ideas-to-make-extra-money-in-2026',
      'youve-been-overlooking-your-best-idea-people-ai-is-about-to-fix-that',
      'not-every-boss-deserves-a-thank-you-card',
      'how-to-biohack-your-brain-for-peak-performance',
    ];

    const fallbackList = ALL_ARTICLES.filter((a) => !excludedSlugs.includes(a.slug || a.id)).map((a, i) => ({
      ...a,
      dbId: i + 1,
      status: i < 3 ? 'draft' : i === 3 ? 'pending_review' : i === 4 ? 'trash' : 'published',
    }));

    let filtered = fallbackList;
    if (category) {
      filtered = filtered.filter((a) => a.category?.toLowerCase() === category.toLowerCase());
    }
    if (status) {
      filtered = filtered.filter((a) => a.status === status.toLowerCase());
    }
    if (slug) {
      filtered = filtered.filter((a) => a.slug === slug || a.id === slug);
    }

    const total = filtered.length;
    const paginated = filtered.slice(offset, offset + limit);

    return NextResponse.json({
      success: true,
      source: 'fallback',
      count: paginated.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      hasMore: offset + paginated.length < total,
      data: paginated,
      counts: {
        published: fallbackList.filter((a) => a.status === 'published').length,
        draft: fallbackList.filter((a) => a.status === 'draft').length,
        pending_review: fallbackList.filter((a) => a.status === 'pending_review').length,
        rejected: 0,
        trash: fallbackList.filter((a) => a.status === 'trash').length,
      },
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    await ensureNewsletterAutomationTables();
    const holdCheck = await checkWriterHoldAndResolveAuthor(body, body?.status || 'published');
    if (holdCheck.blocked) {
      return NextResponse.json(
        { success: false, error: holdCheck.error, accountHold: true },
        { status: 403 }
      );
    }

    const bodyTargetedEmails = parseTargetedEmails(body?.targetedEmails ?? body?.targeted_emails);
    const hasTargetedEmailsParam = body?.targetedEmails !== undefined || body?.targeted_emails !== undefined;
    const bodyBroadcastNewsletter =
      body?.broadcastToSubscribers !== undefined
        ? Boolean(body.broadcastToSubscribers)
        : body?.broadcast_newsletter !== undefined
        ? Boolean(Number(body.broadcast_newsletter))
        : true;
    const hasBroadcastParam = body?.broadcastToSubscribers !== undefined || body?.broadcast_newsletter !== undefined;

    const safeAuthorsTableId = await resolveSafeAuthorsTableId(body?.authorName, body?.authorId);
    const backendPostBody = { ...body, authorId: safeAuthorsTableId };

    // Delegate directly to the backend service in the backend folder
    try {
      const backendRes = await fetch(`${BACKEND_URL}/api/articles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(backendPostBody),
      });
      if (backendRes.ok) {
        const data = await backendRes.json();
        const createdArt = data?.article;
        const resolvedDbId = Number(createdArt?.dbId || data?.dbId || createdArt?.id || 0) || null;
        let resolvedSlug = String(createdArt?.slug || data?.slug || data?.id || '').trim();
        let dbRow: any = null;

        try {
          if (resolvedDbId || resolvedSlug) {
            const foundRows: any = await query(
              'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_id, submitted_by_user_id, author_name, date, published_at, submitted_at, status, targeted_emails, broadcast_newsletter FROM articles WHERE id = ? OR slug = ? LIMIT 1',
              [resolvedDbId || 0, resolvedSlug]
            );
            dbRow = foundRows?.[0] || null;
          }
          // Ensure submitted_by_user_id, submitted_at, sub_categories, and targeted distribution settings are persisted
          if (dbRow) {
            resolvedSlug = dbRow.slug || resolvedSlug;
            const resolvedSubmittedUserId =
              holdCheck.submittedByUserId ||
              (body?.submittedByUserId ? Number(String(body.submittedByUserId).replace(/^db-/, '')) || null : null);
            const postNormStatus = String(dbRow.status || body?.status || '').toLowerCase().replace(/\s+/g, '_');
            const isPostSubmission = postNormStatus === 'pending_review' || postNormStatus === 'published';
            const serializedSubCats = Array.isArray(body?.subCategories)
              ? JSON.stringify(body.subCategories)
              : body?.subCategories;
            if (
              (resolvedSubmittedUserId && !dbRow.submitted_by_user_id) ||
              (isPostSubmission && !dbRow.submitted_at) ||
              (serializedSubCats !== undefined && Array.isArray(body?.subCategories)) ||
              hasTargetedEmailsParam ||
              hasBroadcastParam
            ) {
              await query(
                `UPDATE articles SET
                  submitted_by_user_id = COALESCE(submitted_by_user_id, ?),
                  submitted_at = COALESCE(submitted_at, ?),
                  sub_categories = COALESCE(?, sub_categories),
                  targeted_emails = COALESCE(?, targeted_emails),
                  broadcast_newsletter = COALESCE(?, broadcast_newsletter)
                 WHERE id = ?`,
                [
                  resolvedSubmittedUserId,
                  isPostSubmission ? new Date() : null,
                  serializedSubCats !== undefined ? serializedSubCats : null,
                  hasTargetedEmailsParam ? JSON.stringify(bodyTargetedEmails) : null,
                  hasBroadcastParam ? (bodyBroadcastNewsletter ? 1 : 0) : null,
                  dbRow.id,
                ]
              );
              if (serializedSubCats !== undefined) dbRow.sub_categories = serializedSubCats;
              if (resolvedSubmittedUserId && !dbRow.submitted_by_user_id) dbRow.submitted_by_user_id = resolvedSubmittedUserId;
              if (hasTargetedEmailsParam) dbRow.targeted_emails = JSON.stringify(bodyTargetedEmails);
              if (hasBroadcastParam) dbRow.broadcast_newsletter = bodyBroadcastNewsletter ? 1 : 0;
            }
          }
        } catch (syncErr) {
          console.warn('Backend POST normalization warning:', syncErr);
        }

        if (!data.article && dbRow) {
          data.article = {
            id: dbRow.slug || String(dbRow.id),
            dbId: dbRow.id,
            slug: dbRow.slug,
            title: dbRow.title,
            category: dbRow.category_name,
            subCategories: dbRow.sub_categories,
            excerpt: dbRow.excerpt,
            cardSummary: dbRow.card_summary,
            content: dbRow.content,
            imageUrl: dbRow.image_url,
            authorName: dbRow.author_name,
            status: dbRow.status,
            publishedAt: dbRow.published_at,
            targetedEmails: parseTargetedEmails(dbRow.targeted_emails),
            broadcastToSubscribers: dbRow.broadcast_newsletter === undefined ? true : Boolean(Number(dbRow.broadcast_newsletter)),
          };
        }

        const createdStatus = String(
          dbRow?.status || createdArt?.status || body?.status || ''
        )
          .toLowerCase()
          .replace(/\s+/g, '_');

        if (createdStatus === 'pending_review' || createdStatus === 'published') {
          const contributorUserId =
            dbRow?.submitted_by_user_id ||
            holdCheck.submittedByUserId ||
            (body?.submittedByUserId ? Number(String(body.submittedByUserId).replace(/^db-/, '')) || null : null);
          if (contributorUserId) {
            try {
              data.contributorProgress = await handleContributorArticleSubmitted(contributorUserId);
            } catch (cpErr) {
              console.warn('Contributor weekly tracking hook error (backend POST):', cpErr);
            }
          }
        }

        if (createdStatus === 'published' && resolvedSlug) {
          try {
            const origin = request.headers.get('origin') || undefined;
            data.newsletterDelivery = await sendNewsletterForPublishedArticle(
              {
                id: dbRow?.id || resolvedDbId || createdArt?.id,
                slug: resolvedSlug,
                title: dbRow?.title || createdArt?.title || body?.title,
                category: dbRow?.category_name || createdArt?.category || body?.category || '',
                subCategories: dbRow?.sub_categories ?? createdArt?.subCategories ?? body?.subCategories,
                excerpt: dbRow?.excerpt || createdArt?.excerpt || body?.excerpt,
                cardSummary: dbRow?.card_summary || createdArt?.cardSummary || body?.cardSummary,
                content: dbRow?.content || createdArt?.content || body?.content,
                imageUrl: dbRow?.image_url || createdArt?.imageUrl || body?.imageUrl,
                authorName: dbRow?.author_name || createdArt?.authorName || body?.authorName,
                date: dbRow?.date,
                publishedAt: dbRow?.published_at || createdArt?.publishedAt || new Date(),
              },
              {
                siteUrl: origin,
                targetedEmails: hasTargetedEmailsParam ? bodyTargetedEmails : dbRow?.targeted_emails,
                broadcastToSubscribers: hasBroadcastParam
                  ? bodyBroadcastNewsletter
                  : dbRow?.broadcast_newsletter === undefined
                  ? true
                  : Boolean(Number(dbRow.broadcast_newsletter)),
              }
            );
          } catch (nlErr) {
            console.warn('Newsletter delivery hook error (backend POST):', nlErr);
          }
        }
        return NextResponse.json(data, { status: 201 });
      }
    } catch (backendErr) {
      // Fallback to local handling
    }
    const {
      title,
      category = 'Business',
      excerpt = '',
      content = '',
      imageUrl = '',
      status = 'published',
      authorName = 'Samra Thasneem',
      readTime = '5 min read',
      tags = [],
      cardSummary = '',
      focusKeyword = '',
      metaDescription = '',
      subCategories = [],
      placement = 'none',
      newsletterBanner = 'auto',
      newsletter_banner,
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ success: false, error: 'Title is required.' }, { status: 400 });
    }

    const normalizedStatus = (status || 'published').toLowerCase().replace(/\s+/g, '_');

    // Backend Validation for Pending Review Submissions
    if (normalizedStatus === 'pending_review') {
      const plainDescription = (content || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\u00a0/g, ' ')
        .trim();
      const hasDescription = plainDescription.length > 0 || Boolean(excerpt && excerpt.trim().length > 0) || Boolean(cardSummary && cardSummary.trim().length > 0);

      let extractedImg = (imageUrl || '').trim();
      if (!extractedImg || extractedImg.includes('placeholder')) {
        const m = (content || '').match(/<img[^>]+src=["']([^"']+)["']/i);
        if (m) {
          extractedImg = m[1];
        }
      }
      const hasImage = Boolean(extractedImg && extractedImg !== '' && !extractedImg.includes('placeholder'));

      if (!hasDescription && !hasImage) {
        return NextResponse.json(
          { success: false, error: 'Both an image and a description are required before submitting for review.' },
          { status: 400 }
        );
      }
      if (!hasImage) {
        return NextResponse.json(
          { success: false, error: 'Please add at least one image before submitting your article for review.' },
          { status: 400 }
        );
      }
      if (!hasDescription) {
        return NextResponse.json(
          { success: false, error: 'Please enter a description before submitting for review.' },
          { status: 400 }
        );
      }
    }

    // Resolve exact image: ALWAYS prefer actual image uploaded into content if present
    let finalImageUrl = '';
    if (content) {
      const m = (content || '').match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m && m[1] && m[1].trim() !== '') {
        finalImageUrl = m[1];
      }
    }
    if (!finalImageUrl) {
      finalImageUrl = (imageUrl || '').trim();
    }
    if (finalImageUrl.includes('placeholder')) {
      finalImageUrl = '';
    }

    // Resolve exact excerpt/description
    let finalExcerpt = (excerpt || '').trim();
    if (!finalExcerpt && content) {
      const plain = (content || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\u00a0/g, ' ').trim();
      if (plain) {
        finalExcerpt = plain.slice(0, 180) + (plain.length > 180 ? '...' : '');
      }
    }

    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + '-' + Date.now().toString().slice(-4);

    const now = new Date();
    const formattedDate = formatPublicationDate(now);
    const publishedAtVal = normalizedStatus === 'published' ? now : null;

    const formattedTags = Array.isArray(tags) ? JSON.stringify(tags) : (tags || '');
    const formattedSubCategories = Array.isArray(subCategories) ? JSON.stringify(subCategories) : (subCategories || '');
    const finalPlacement = (placement || 'none').toLowerCase().trim();
    const finalNb = (newsletterBanner !== undefined ? newsletterBanner : newsletter_banner) || 'auto';

    const resolvedSubmittedByUserId =
      holdCheck.submittedByUserId ||
      (body?.submittedByUserId ? Number(String(body.submittedByUserId).replace(/^db-/, '')) || null : null);

    let finalAuthorName = authorName;
    if (resolvedSubmittedByUserId) {
      try {
        const uRows = await query<any[]>('SELECT name FROM users WHERE id = ? LIMIT 1', [resolvedSubmittedByUserId]);
        if (uRows && uRows[0]?.name && String(uRows[0].name).trim()) {
          finalAuthorName = String(uRows[0].name).trim();
        }
      } catch {}
    }

    const resolvedAuthorId = await resolveSafeAuthorsTableId(finalAuthorName, body?.authorId);
    const submittedAtVal = normalizedStatus === 'pending_review' || normalizedStatus === 'published' ? now : null;

    const insertResult: any = await query(
      `INSERT INTO articles 
        (slug, title, category_name, author_id, submitted_by_user_id, author_name, date, published_at, submitted_at, read_time, excerpt, content, image_url, status, views, tags, card_summary, focus_keyword, meta_description, sub_categories, placement, newsletter_banner, targeted_emails, broadcast_newsletter)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '1', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        title.trim(),
        category,
        resolvedAuthorId,
        resolvedSubmittedByUserId,
        finalAuthorName,
        formattedDate,
        publishedAtVal,
        submittedAtVal,
        readTime || '5 min read',
        finalExcerpt,
        content,
        finalImageUrl,
        normalizedStatus,
        formattedTags,
        cardSummary || excerpt,
        focusKeyword || '',
        metaDescription || '',
        formattedSubCategories,
        finalPlacement,
        finalNb,
        hasTargetedEmailsParam ? JSON.stringify(bodyTargetedEmails) : null,
        bodyBroadcastNewsletter ? 1 : 0,
      ]
    );

    const insertedId = insertResult.insertId;
    if (finalPlacement && finalPlacement !== 'none' && normalizedStatus === 'published') {
      await handlePlacementAssignment(insertedId, finalPlacement, normalizedStatus);
    }

    let contributorProgress = null;
    if ((normalizedStatus === 'pending_review' || normalizedStatus === 'published') && resolvedSubmittedByUserId) {
      try {
        contributorProgress = await handleContributorArticleSubmitted(resolvedSubmittedByUserId);
      } catch (cpErr) {
        console.warn('Contributor weekly tracking hook error (local POST):', cpErr);
      }
    }

    let newsletterDelivery = null;
    if (normalizedStatus === 'published') {
      try {
        const origin = request.headers.get('origin') || undefined;
        newsletterDelivery = await sendNewsletterForPublishedArticle(
          {
            id: insertedId,
            slug,
            title: title.trim(),
            category,
            subCategories,
            excerpt: finalExcerpt,
            cardSummary: cardSummary || excerpt,
            content,
            imageUrl: finalImageUrl,
            authorName,
            date: formattedDate,
            publishedAt: publishedAtVal,
          },
          {
            siteUrl: origin,
            targetedEmails: bodyTargetedEmails,
            broadcastToSubscribers: bodyBroadcastNewsletter,
          }
        );
      } catch (nlErr) {
        console.warn('Newsletter delivery hook error (local POST):', nlErr);
      }
    }

    const resObj = NextResponse.json({
      success: true,
      message: 'Article created successfully',
      newsletterDelivery,
      contributorProgress,
      article: {
        id: slug,
        dbId: insertResult.insertId,
        slug,
        title: title.trim(),
        category,
        authorName,
        date: formattedDate,
        publishedAt: publishedAtVal ? publishedAtVal.toISOString() : null,
        readTime: readTime || '5 min read',
        excerpt: finalExcerpt,
        content,
        imageUrl: finalImageUrl,
        status: normalizedStatus,
        tags: Array.isArray(tags) ? tags : [],
        cardSummary: cardSummary || excerpt,
        focusKeyword: focusKeyword || '',
        metaDescription: metaDescription || '',
        subCategories: Array.isArray(subCategories) ? subCategories : [],
      },
    });
    try {
      revalidatePath('/');
      revalidatePath('/topic/[slug]', 'page');
    } catch {}
    return resObj;
  } catch (error: any) {
    console.error('Error creating article:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create article.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();

    await ensureNewsletterAutomationTables();
    const holdCheck = await checkWriterHoldAndResolveAuthor(body, body?.status || '');
    if (holdCheck.blocked) {
      return NextResponse.json(
        { success: false, error: holdCheck.error, accountHold: true },
        { status: 403 }
      );
    }

    const bodyTargetedEmails = parseTargetedEmails(body?.targetedEmails ?? body?.targeted_emails);
    const hasTargetedEmailsParam = body?.targetedEmails !== undefined || body?.targeted_emails !== undefined;
    const bodyBroadcastNewsletter =
      body?.broadcastToSubscribers !== undefined
        ? Boolean(body.broadcastToSubscribers)
        : body?.broadcast_newsletter !== undefined
        ? Boolean(Number(body.broadcast_newsletter))
        : true;
    const hasBroadcastParam = body?.broadcastToSubscribers !== undefined || body?.broadcast_newsletter !== undefined;

    // Snapshot pre-update status & submitted_at before delegating PUT to backend
    let prePutStatus: string | null = null;
    let prePutSubmittedAt: any = null;
    try {
      const lookupPre = body?.dbId || body?.id || body?.slug;
      if (lookupPre) {
        const preRows: any = await query(
          'SELECT status, submitted_at FROM articles WHERE id = ? OR slug = ? LIMIT 1',
          [Number(lookupPre) || 0, String(lookupPre || '')]
        );
        if (preRows && preRows[0]) {
          prePutStatus = String(preRows[0].status || 'published').toLowerCase().replace(/\s+/g, '_');
          prePutSubmittedAt = preRows[0].submitted_at;
        }
      }
    } catch {}

    // Delegate directly to the backend service in the backend folder
    try {
      const backendRes = await fetch(`${BACKEND_URL}/api/articles`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (backendRes.ok) {
        const data = await backendRes.json();
        const lookupKey = body?.dbId || body?.id || body?.slug;
        const reqStatus = String(body?.status || '').toLowerCase().replace(/\s+/g, '_');
        const isWriterSubmittingForReview =
          reqStatus === 'pending_review' ||
          (reqStatus === 'published' && prePutStatus !== 'published' && prePutStatus !== 'pending_review' && Boolean(body?.submittedByUserId || body?.submittedByEmail));
        const shouldSetSubmittedBy =
          Boolean(holdCheck.submittedByUserId) &&
          (reqStatus === 'pending_review' || Boolean(body?.submittedByUserId || body?.submittedByEmail));

        if ((hasTargetedEmailsParam || hasBroadcastParam || isWriterSubmittingForReview || shouldSetSubmittedBy || (reqStatus === 'published' && !prePutSubmittedAt)) && lookupKey) {
          try {
            await query(
              `UPDATE articles SET
                targeted_emails = COALESCE(?, targeted_emails),
                broadcast_newsletter = COALESCE(?, broadcast_newsletter),
                submitted_at = ${isWriterSubmittingForReview ? 'COALESCE(submitted_at, NOW())' : reqStatus === 'published' && !prePutSubmittedAt ? 'COALESCE(submitted_at, NOW())' : 'submitted_at'},
                submitted_by_user_id = ${shouldSetSubmittedBy ? 'COALESCE(submitted_by_user_id, ?)' : 'submitted_by_user_id'}
               WHERE id = ? OR slug = ?`,
              [
                hasTargetedEmailsParam ? JSON.stringify(bodyTargetedEmails) : null,
                hasBroadcastParam ? (bodyBroadcastNewsletter ? 1 : 0) : null,
                ...(shouldSetSubmittedBy ? [holdCheck.submittedByUserId] : []),
                Number(lookupKey) || 0,
                String(lookupKey || ''),
              ]
            );
          } catch (updErr) {
            console.warn('Targeted distribution / quota update warning (backend PUT):', updErr);
          }
        }
        if (reqStatus === 'pending_review' || reqStatus === 'published') {
          try {
            const subRows: any = await query(
              'SELECT submitted_by_user_id FROM articles WHERE id = ? OR slug = ? LIMIT 1',
              [Number(lookupKey) || 0, String(lookupKey || '')]
            );
            const ownerUserId = subRows?.[0]?.submitted_by_user_id || holdCheck.submittedByUserId;
            if (ownerUserId) {
              data.contributorProgress = await handleContributorArticleSubmitted(ownerUserId);
            }
          } catch (cpErr) {
            console.warn('Contributor weekly tracking hook error (backend PUT):', cpErr);
          }
        }
        if (reqStatus === 'published') {
          try {
            const rows: any = await query(
              'SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at, status, targeted_emails, broadcast_newsletter FROM articles WHERE id = ? OR slug = ? LIMIT 1',
              [Number(lookupKey) || 0, String(lookupKey || '')]
            );
            if (rows && rows[0] && String(rows[0].status || '').toLowerCase() === 'published') {
              const r = rows[0];
              const origin = request.headers.get('origin') || undefined;
              data.newsletterDelivery = await sendNewsletterForPublishedArticle(
                {
                  id: r.id,
                  slug: r.slug,
                  title: r.title,
                  category: r.category_name || '',
                  subCategories: r.sub_categories,
                  excerpt: r.excerpt,
                  cardSummary: r.card_summary,
                  content: r.content,
                  imageUrl: r.image_url,
                  authorName: r.author_name,
                  date: r.date,
                  publishedAt: r.published_at,
                },
                {
                  siteUrl: origin,
                  targetedEmails: hasTargetedEmailsParam ? bodyTargetedEmails : r.targeted_emails,
                  broadcastToSubscribers: hasBroadcastParam
                    ? bodyBroadcastNewsletter
                    : r.broadcast_newsletter === undefined
                    ? true
                    : Boolean(Number(r.broadcast_newsletter)),
                }
              );
            }
          } catch (nlErr) {
            console.warn('Newsletter delivery hook error (backend PUT):', nlErr);
          }
        }
        return NextResponse.json(data);
      }
    } catch (backendErr) {
      // Fallback to local handling
    }
    const {
      id,
      dbId,
      slug,
      status,
      republish,
      title,
      category,
      excerpt,
      content,
      imageUrl,
      rejectionReason,
      reviewerNotes,
      authorName,
      readTime,
      tags,
      cardSummary,
      card_summary,
      focusKeyword,
      focus_keyword,
      metaDescription,
      meta_description,
      subCategories,
      sub_categories,
      placement,
      newsletterBanner,
      newsletter_banner,
      publishedAt,
      date: customDate,
    } = body;

    if (!id && !dbId && !slug) {
      return NextResponse.json({ success: false, error: 'Article identifier is required.' }, { status: 400 });
    }

    let targetDbId: number | null = null;
    let existingStatus: string | null = null;
    let existingPublishedAt: any = null;

    const isNumericDbId = dbId !== undefined && dbId !== null && !isNaN(Number(dbId)) && Number(dbId) > 0;
    const isNumericId = id !== undefined && id !== null && !isNaN(Number(id)) && Number(id) > 0;

    let findWhere = '';
    let findParams: any[] = [];
    if (isNumericDbId) {
      findWhere = 'WHERE id = ?';
      findParams = [Number(dbId)];
    } else if (isNumericId) {
      findWhere = 'WHERE id = ?';
      findParams = [Number(id)];
    } else {
      findWhere = 'WHERE slug = ? OR id = ?';
      findParams = [slug || id || dbId, slug || id || dbId];
    }

    const existingRows: any = await query(`SELECT id, status, published_at FROM articles ${findWhere} LIMIT 1`, findParams);
    if (existingRows && existingRows[0]) {
      targetDbId = Number(existingRows[0].id);
      existingStatus = (existingRows[0].status || 'published').toLowerCase().replace(/\s+/g, '_');
      existingPublishedAt = existingRows[0].published_at;
    }

    // Backend Validation for Pending Review Submissions on Update
    if (status !== undefined && (status.toLowerCase() === 'pending_review' || status.toLowerCase() === 'pending review')) {
      let contentToCheck = content;
      let imageToCheck = imageUrl;

      if (contentToCheck === undefined || imageToCheck === undefined) {
        let whereQ = dbId ? 'WHERE id = ?' : 'WHERE slug = ? OR id = ?';
        let paramQ = dbId ? [dbId] : [id, id];
        const existingRows: any = await query(`SELECT content, image_url FROM articles ${whereQ} LIMIT 1`, paramQ);
        if (existingRows && existingRows[0]) {
          if (contentToCheck === undefined) contentToCheck = existingRows[0].content;
          if (imageToCheck === undefined) imageToCheck = existingRows[0].image_url;
        }
      }

      const plainDescription = (contentToCheck || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\u00a0/g, ' ')
        .trim();
      const hasDescription = plainDescription.length > 0 || Boolean(excerpt && excerpt.trim().length > 0) || Boolean(cardSummary && cardSummary.trim().length > 0) || Boolean(card_summary && card_summary.trim().length > 0);

      let extractedImg = imageToCheck;
      if (!extractedImg || extractedImg.trim() === '' || extractedImg.includes('placeholder')) {
        const m = (contentToCheck || '').match(/<img[^>]+src=["']([^"']+)["']/i);
        if (m) {
          extractedImg = m[1];
        }
      }
      const hasImage = Boolean(extractedImg && extractedImg.trim() !== '' && !extractedImg.includes('placeholder'));

      if (!hasDescription && !hasImage) {
        return NextResponse.json(
          { success: false, error: 'Both an image and a description are required before submitting for review.' },
          { status: 400 }
        );
      }
      if (!hasImage) {
        return NextResponse.json(
          { success: false, error: 'Please add at least one image before submitting your article for review.' },
          { status: 400 }
        );
      }
      if (!hasDescription) {
        return NextResponse.json(
          { success: false, error: 'Please enter a description before submitting for review.' },
          { status: 400 }
        );
      }
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (status !== undefined) {
      const normalizedStatus = status.toLowerCase().replace(/\s+/g, '_');
      updates.push('status = ?');
      params.push(normalizedStatus);

      if (normalizedStatus === 'pending_review') {
        updates.push('submitted_at = COALESCE(submitted_at, NOW())');
      }

      if (normalizedStatus === 'published') {
        if (existingStatus !== 'published' || republish === true || !existingPublishedAt) {
          updates.push('published_at = NOW()');
          updates.push('date = ?');
          params.push(formatPublicationDate(new Date()));
        }
        if (!prePutSubmittedAt && existingStatus !== 'pending_review') {
          updates.push('submitted_at = COALESCE(submitted_at, NOW())');
        }
      } else {
        updates.push('published_at = NULL');
      }
    } else if (republish === true) {
      updates.push('published_at = NOW()');
      updates.push('date = ?');
      params.push(formatPublicationDate(new Date()));
    }

    if (holdCheck.submittedByUserId && (String(status || '').toLowerCase().replace(/\s+/g, '_') === 'pending_review' || body?.submittedByUserId || body?.submittedByEmail)) {
      updates.push('submitted_by_user_id = ?');
      params.push(holdCheck.submittedByUserId);
    }

    if (publishedAt !== undefined) {
      updates.push('published_at = ?');
      params.push(publishedAt ? new Date(publishedAt) : null);
    }
    if (customDate !== undefined && !updates.some((u) => u.startsWith('date ='))) {
      updates.push('date = ?');
      params.push(customDate);
    }
    if (title !== undefined) {
      updates.push('title = ?');
      params.push(title.trim());
    }
    if (category !== undefined) {
      updates.push('category_name = ?');
      params.push(category);
    }
    if (authorName !== undefined) {
      updates.push('author_name = ?');
      params.push(authorName);
    }
    if (readTime !== undefined) {
      updates.push('read_time = ?');
      params.push(readTime);
    }
    if (excerpt !== undefined) {
      updates.push('excerpt = ?');
      params.push(excerpt);
    }
    if (content !== undefined) {
      updates.push('content = ?');
      params.push(content);
    }
    let finalImageUrl = imageUrl;
    if (content) {
      const m = (content || '').match(/<img[^>]+src=["']([^"']+)["']/i);
      if (m && m[1] && m[1].trim() !== '') {
        finalImageUrl = m[1];
      }
    }
    if (finalImageUrl && typeof finalImageUrl === 'string' && finalImageUrl.includes('placeholder')) {
      finalImageUrl = '';
    }
    if (finalImageUrl !== undefined && finalImageUrl !== null) {
      updates.push('image_url = ?');
      params.push(finalImageUrl || '');
    }
    if (rejectionReason !== undefined) {
      updates.push('rejection_reason = ?');
      params.push(rejectionReason);
    }
    if (reviewerNotes !== undefined) {
      updates.push('reviewer_notes = ?');
      params.push(reviewerNotes);
    }
    if (tags !== undefined) {
      updates.push('tags = ?');
      params.push(Array.isArray(tags) ? JSON.stringify(tags) : tags);
    }
    const finalCardSummary = cardSummary !== undefined ? cardSummary : card_summary;
    if (finalCardSummary !== undefined) {
      updates.push('card_summary = ?');
      params.push(finalCardSummary);
    }
    const finalFocusKeyword = focusKeyword !== undefined ? focusKeyword : focus_keyword;
    if (finalFocusKeyword !== undefined) {
      updates.push('focus_keyword = ?');
      params.push(finalFocusKeyword);
    }
    const finalMetaDescription = metaDescription !== undefined ? metaDescription : meta_description;
    if (finalMetaDescription !== undefined) {
      updates.push('meta_description = ?');
      params.push(finalMetaDescription);
    }
    const finalSubCats = subCategories !== undefined ? subCategories : sub_categories;
    if (finalSubCats !== undefined) {
      updates.push('sub_categories = ?');
      params.push(Array.isArray(finalSubCats) ? JSON.stringify(finalSubCats) : finalSubCats);
    }
    if (placement !== undefined) {
      const p = (placement || 'none').toLowerCase().trim();
      updates.push('placement = ?');
      params.push(p);
    }
    const finalNb = newsletterBanner !== undefined ? newsletterBanner : newsletter_banner;
    if (finalNb !== undefined) {
      updates.push('newsletter_banner = ?');
      params.push(finalNb || 'auto');
    }
    if (hasTargetedEmailsParam) {
      updates.push('targeted_emails = ?');
      params.push(JSON.stringify(bodyTargetedEmails));
    }
    if (hasBroadcastParam) {
      updates.push('broadcast_newsletter = ?');
      params.push(bodyBroadcastNewsletter ? 1 : 0);
    }

    updates.push('updated_at = NOW()');

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: 'No fields to update.' }, { status: 400 });
    }

    let whereClause = '';
    if (targetDbId) {
      whereClause = 'WHERE id = ?';
      params.push(targetDbId);
    } else if (isNumericDbId) {
      whereClause = 'WHERE id = ?';
      params.push(Number(dbId));
    } else if (isNumericId) {
      whereClause = 'WHERE id = ?';
      params.push(Number(id));
    } else {
      whereClause = 'WHERE slug = ? OR id = ?';
      params.push(slug || id || dbId, slug || id || dbId);
    }

    await query(`UPDATE articles SET ${updates.join(', ')} ${whereClause}`, params);

    if (targetDbId && (placement !== undefined || status !== undefined)) {
      const curRows: any = await query('SELECT id, placement, status FROM articles WHERE id = ?', [targetDbId]);
      if (curRows && curRows[0]) {
        const curPlacement = placement !== undefined ? placement : curRows[0].placement;
        const curStatus = status !== undefined ? status : curRows[0].status;
        await handlePlacementAssignment(targetDbId, curPlacement, curStatus);
      }
    }

    let contributorProgress = null;
    const finalRequestedStatus = status !== undefined ? status.toLowerCase().replace(/\s+/g, '_') : existingStatus;
    if (finalRequestedStatus === 'pending_review' || finalRequestedStatus === 'published') {
      try {
        const subRows: any = await query(
          `SELECT submitted_by_user_id FROM articles ${whereClause} LIMIT 1`,
          targetDbId
            ? [targetDbId]
            : isNumericDbId
            ? [Number(dbId)]
            : isNumericId
            ? [Number(id)]
            : [slug || id || dbId, slug || id || dbId]
        );
        const ownerUserId = subRows?.[0]?.submitted_by_user_id || holdCheck.submittedByUserId;
        if (ownerUserId) {
          contributorProgress = await handleContributorArticleSubmitted(ownerUserId);
        }
      } catch (cpErr) {
        console.warn('Contributor weekly tracking hook error (local PUT):', cpErr);
      }
    }

    let newsletterDelivery = null;
    if (finalRequestedStatus === 'published' && existingStatus !== 'published') {
      try {
        const pubRows: any = await query(
          `SELECT id, slug, title, category_name, sub_categories, excerpt, card_summary, content, image_url, author_name, date, published_at, status, targeted_emails, broadcast_newsletter FROM articles ${whereClause} LIMIT 1`,
          targetDbId
            ? [targetDbId]
            : isNumericDbId
            ? [Number(dbId)]
            : isNumericId
            ? [Number(id)]
            : [slug || id || dbId, slug || id || dbId]
        );
        if (pubRows && pubRows[0] && String(pubRows[0].status || '').toLowerCase() === 'published') {
          const r = pubRows[0];
          const origin = request.headers.get('origin') || undefined;
          newsletterDelivery = await sendNewsletterForPublishedArticle(
            {
              id: r.id,
              slug: r.slug,
              title: r.title,
              category: r.category_name || '',
              subCategories: r.sub_categories,
              excerpt: r.excerpt,
              cardSummary: r.card_summary,
              content: r.content,
              imageUrl: r.image_url,
              authorName: r.author_name,
              date: r.date,
              publishedAt: r.published_at,
            },
            {
              siteUrl: origin,
              targetedEmails: hasTargetedEmailsParam ? bodyTargetedEmails : r.targeted_emails,
              broadcastToSubscribers: hasBroadcastParam
                ? bodyBroadcastNewsletter
                : r.broadcast_newsletter === undefined
                ? true
                : Boolean(Number(r.broadcast_newsletter)),
            }
          );
        }
      } catch (nlErr) {
        console.warn('Newsletter delivery hook error (local PUT):', nlErr);
      }
    }

    try {
      revalidatePath('/');
      revalidatePath('/topic/[slug]', 'page');
    } catch {}

    return NextResponse.json({
      success: true,
      message: 'Article updated successfully',
      newsletterDelivery,
      contributorProgress,
    });
  } catch (error: any) {
    console.error('Error updating article:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update article.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureWriterQuotaColumns();
    const cookieStore = await cookies();
    const cookieEmail = cookieStore.get('user_email')?.value;
    if (cookieEmail) {
      const sessionRows = await query<any[]>(
        'SELECT account_status FROM users WHERE LOWER(email) = ? LIMIT 1',
        [cookieEmail.trim().toLowerCase()]
      );
      if (sessionRows?.[0] && normalizeAccountStatus(sessionRows[0].account_status) === 'blocked') {
        return NextResponse.json(
          { success: false, blocked: true, error: BLOCKED_ACCOUNT_MESSAGE },
          { status: 403 }
        );
      }
    }
  } catch {}

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const dbId = searchParams.get('dbId');
  const permanent = searchParams.get('permanent') === 'true';

  // Delegate directly to the backend service in the backend folder
  try {
    const url = new URL(request.url);
    const backendRes = await fetch(`${BACKEND_URL}/api/articles${url.search}`, {
      method: 'DELETE',
    });
    if (backendRes.ok) {
      const data = await backendRes.json();
      if (data?.success && Array.isArray(data.data) && data.data.length > 0) {
        try {
          await ensureNewsletterAutomationTables();
          const ids = data.data
            .map((item: any) => Number(item?.dbId))
            .filter((n: number) => !Number.isNaN(n) && n > 0);
          if (ids.length > 0) {
            const placeholders = ids.map(() => '?').join(', ');
            const metaRows = await query<any[]>(
              `SELECT id, targeted_emails, COALESCE(broadcast_newsletter, 1) as broadcast_newsletter FROM articles WHERE id IN (${placeholders})`,
              ids
            );
            const metaMap = new Map<number, any>();
            for (const mr of metaRows || []) {
              metaMap.set(Number(mr.id), mr);
            }
            data.data = data.data.map((item: any) => {
              const mr = metaMap.get(Number(item?.dbId));
              if (!mr) return item;
              return {
                ...item,
                targetedEmails: parseTargetedEmails(mr.targeted_emails),
                broadcastToSubscribers:
                  mr.broadcast_newsletter === undefined
                    ? true
                    : Boolean(Number(mr.broadcast_newsletter)),
              };
            });
          }
        } catch {}
      }
      return NextResponse.json(data);
    }
  } catch (backendErr) {
    // Fallback to local handling
  }

  if (!id && !dbId) {
    return NextResponse.json({ success: false, error: 'Article identifier is required.' }, { status: 400 });
  }

  try {
    if (permanent) {
      // Hard delete
      let whereClause = '';
      const params: any[] = [];
      if (dbId) {
        whereClause = 'WHERE id = ?';
        params.push(dbId);
      } else {
        whereClause = 'WHERE slug = ? OR id = ?';
        params.push(id, id);
      }
      await query(`DELETE FROM articles ${whereClause}`, params);
      try {
        revalidatePath('/');
        revalidatePath('/topic/[slug]', 'page');
      } catch {}
      return NextResponse.json({ success: true, message: 'Article permanently deleted' });
    } else {
      // Soft delete: move to trash
      let whereClause = '';
      const params: any[] = ['trash'];
      if (dbId) {
        whereClause = 'WHERE id = ?';
        params.push(dbId);
      } else {
        whereClause = 'WHERE slug = ? OR id = ?';
        params.push(id, id);
      }
      await query(`UPDATE articles SET status = ? ${whereClause}`, params);
      try {
        revalidatePath('/');
        revalidatePath('/topic/[slug]', 'page');
      } catch {}
      return NextResponse.json({ success: true, message: 'Article moved to trash' });
    }
  } catch (error: any) {
    console.error('Error deleting article:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete article.' },
      { status: 500 }
    );
  }
}
