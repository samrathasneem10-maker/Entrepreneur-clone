import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import {
  computeAdSlotCounts,
  ensureAdSlotsTable,
  getAllAdSlotsFromDb,
  getCanonicalSlotDef,
  isValidHttpsUrl,
  normalizeAdActionType,
} from '@/lib/adSlots';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    await ensureAdSlotsTable();
    const { searchParams } = new URL(request.url);
    const includeArticles = searchParams.get('includeArticles') === '1' || searchParams.get('includeArticles') === 'true';

    const slots = await getAllAdSlotsFromDb();
    const counts = computeAdSlotCounts(slots);

    let publishedArticles: Array<{
      id: number;
      slug: string;
      title: string;
      category: string;
      imageUrl: string;
    }> = [];

    if (includeArticles) {
      try {
        const rows = await query<any[]>(`
          SELECT id, slug, title, category_name as category, image_url as imageUrl
          FROM articles
          WHERE LOWER(COALESCE(status, 'published')) = 'published'
          ORDER BY COALESCE(published_at, created_at) DESC, id DESC
          LIMIT 500
        `);
        publishedArticles = (rows || [])
          .filter((r) => r.id && r.title)
          .map((r) => ({
            id: Number(r.id),
            slug: String(r.slug || r.id),
            title: String(r.title).trim(),
            category: String(r.category || 'News').trim(),
            imageUrl: String(r.imageUrl || '').trim(),
          }));
      } catch {}
    }

    return NextResponse.json({
      success: true,
      slots,
      counts,
      ...(includeArticles ? { publishedArticles } : {}),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load ad slots.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureAdSlotsTable();
    const body = await request.json();
    const slotKey = String(body?.slotKey || '').trim();
    const canonical = getCanonicalSlotDef(slotKey);

    if (!canonical) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported advertisement slot.' },
        { status: 400 }
      );
    }

    const toggleOnly = Boolean(body?.toggleOnly);
    const isActive = body?.isActive !== undefined ? Boolean(body.isActive) : true;

    if (toggleOnly) {
      const updRes: any = await query(
        'UPDATE ad_slots SET is_active = ? WHERE slot_key = ?',
        [isActive ? 1 : 0, slotKey]
      );
      if (!updRes || Number(updRes.affectedRows || 0) === 0) {
        return NextResponse.json(
          { success: false, error: 'Failed to update slot status in database.' },
          { status: 500 }
        );
      }
      const slots = await getAllAdSlotsFromDb();
      return NextResponse.json({
        success: true,
        message: `${canonical.title} ${isActive ? 'activated' : 'paused'}.`,
        slot: slots.find((s) => s.slotKey === slotKey) || null,
        slots,
        counts: computeAdSlotCounts(slots),
      });
    }

    const actionType = normalizeAdActionType(body?.actionType);
    const rawTargetUrl = String(body?.targetUrl || '').trim();
    let resolvedImageUrl = String(body?.imageUrl || '').trim();
    const rawArticleId = body?.targetArticleId ? Number(body.targetArticleId) : null;

    let savedTargetUrl: string | null = null;
    let savedArticleId: number | null = null;
    let savedArticleSlug: string | null = null;

    if (actionType === 'external_url') {
      if (!isValidHttpsUrl(rawTargetUrl)) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid complete HTTPS URL (e.g. https://example.com).' },
          { status: 400 }
        );
      }
      if (!resolvedImageUrl) {
        return NextResponse.json(
          { success: false, error: 'Please upload a banner image before saving this external link ad.' },
          { status: 400 }
        );
      }
      savedTargetUrl = rawTargetUrl;
    } else if (actionType === 'internal_article') {
      if (!rawArticleId || Number.isNaN(rawArticleId) || rawArticleId <= 0) {
        return NextResponse.json(
          { success: false, error: 'Please select a published article from Choose Published Story.' },
          { status: 400 }
        );
      }
      const artRows = await query<any[]>(
        `SELECT id, slug, title, image_url
         FROM articles
         WHERE id = ? AND LOWER(COALESCE(status, 'published')) = 'published'
         LIMIT 1`,
        [rawArticleId]
      );
      const art = artRows?.[0];
      if (!art) {
        return NextResponse.json(
          { success: false, error: 'Selected article does not exist or is not published.' },
          { status: 400 }
        );
      }
      savedArticleId = Number(art.id);
      savedArticleSlug = String(art.slug || art.id);
      if (!resolvedImageUrl && art.image_url && !String(art.image_url).includes('placeholder')) {
        resolvedImageUrl = String(art.image_url).trim();
      }
      if (!resolvedImageUrl) {
        return NextResponse.json(
          { success: false, error: 'Please upload a banner image for this promoted article slot.' },
          { status: 400 }
        );
      }
    } else {
      // image_upload
      if (!resolvedImageUrl) {
        return NextResponse.json(
          { success: false, error: 'Please choose and upload an advertisement banner image.' },
          { status: 400 }
        );
      }
      if (rawTargetUrl) {
        if (!isValidHttpsUrl(rawTargetUrl)) {
          return NextResponse.json(
            { success: false, error: 'Optional destination URL must be a valid HTTPS URL (e.g. https://example.com).' },
            { status: 400 }
          );
        }
        savedTargetUrl = rawTargetUrl;
      }
    }

    const updateRes: any = await query(
      `UPDATE ad_slots
       SET action_type = ?,
           target_url = ?,
           target_article_id = ?,
           target_article_slug = ?,
           image_url = ?,
           is_active = ?
       WHERE slot_key = ?`,
      [
        actionType,
        savedTargetUrl,
        savedArticleId,
        savedArticleSlug,
        resolvedImageUrl || null,
        isActive ? 1 : 0,
        slotKey,
      ]
    );

    if (!updateRes || Number(updateRes.affectedRows || 0) === 0) {
      return NextResponse.json(
        { success: false, error: 'Database update failed; advertisement slot was not saved.' },
        { status: 500 }
      );
    }

    const slots = await getAllAdSlotsFromDb();
    const updatedSlot = slots.find((s) => s.slotKey === slotKey) || null;

    return NextResponse.json({
      success: true,
      message: `${canonical.title} saved and updated successfully.`,
      slot: updatedSlot,
      slots,
      counts: computeAdSlotCounts(slots),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to save ad slot configuration.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureAdSlotsTable();
    const { searchParams } = new URL(request.url);
    const slotKey = String(searchParams.get('slotKey') || '').trim();
    const canonical = getCanonicalSlotDef(slotKey);

    if (!canonical) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unsupported advertisement slot.' },
        { status: 400 }
      );
    }

    const clearRes: any = await query(
      `UPDATE ad_slots
       SET target_url = NULL,
           target_article_id = NULL,
           target_article_slug = NULL,
           image_url = NULL
       WHERE slot_key = ?`,
      [slotKey]
    );

    if (!clearRes || Number(clearRes.affectedRows || 0) === 0) {
      return NextResponse.json(
        { success: false, error: 'Failed to clear slot from database.' },
        { status: 500 }
      );
    }

    const slots = await getAllAdSlotsFromDb();
    return NextResponse.json({
      success: true,
      message: `Cleared advertisement assignment for ${canonical.title}.`,
      slot: slots.find((s) => s.slotKey === slotKey) || null,
      slots,
      counts: computeAdSlotCounts(slots),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to clear advertisement slot.' },
      { status: 500 }
    );
  }
}
