import { query } from '@/lib/db';

export type AdSlotCategory = 'homepage' | 'category' | 'article';
export type AdActionType = 'external_url' | 'internal_article' | 'image_upload';

export interface CanonicalAdSlotDef {
  slotKey: string;
  slotNumber: number;
  slotCategory: AdSlotCategory;
  title: string;
  description: string;
  width: number;
  height: number;
}

export interface AdSlotRecord extends CanonicalAdSlotDef {
  id?: number;
  actionType: AdActionType;
  targetUrl: string;
  targetArticleId: number | null;
  targetArticleSlug: string | null;
  targetArticleTitle: string | null;
  imageUrl: string;
  isActive: boolean;
  updatedAt?: string | null;
}

/**
 * Exact 8 advertising slots matching the active Homepage (4),
 * Category Page (2), and Article Page (2) containers.
 * Author Page and Other Page slots remain strictly 0.
 */
export const CANONICAL_AD_SLOTS: CanonicalAdSlotDef[] = [
  {
    slotKey: 'home_slot_1',
    slotNumber: 1,
    slotCategory: 'homepage',
    title: 'Home Page Slot 1',
    description: 'Displayed horizontally between Economy & Public Policy and Global Business.',
    width: 788,
    height: 176,
  },
  {
    slotKey: 'home_slot_2',
    slotNumber: 2,
    slotCategory: 'homepage',
    title: 'Home Page Slot 2',
    description: 'Displayed horizontally between Technology & Super Intelligence and Global Resilience.',
    width: 788,
    height: 176,
  },
  {
    slotKey: 'home_slot_3',
    slotNumber: 3,
    slotCategory: 'homepage',
    title: 'Home Page Slot 3',
    description: 'Displayed horizontally between Luxury & Lifestyle and Interviews & Opinions.',
    width: 788,
    height: 176,
  },
  {
    slotKey: 'home_slot_4',
    slotNumber: 4,
    slotCategory: 'homepage',
    title: 'Home Page Slot 4',
    description: 'Displayed horizontally between Business & Legal Affairs and Retail & E-commerce.',
    width: 788,
    height: 176,
  },
  {
    slotKey: 'category_slot_1',
    slotNumber: 1,
    slotCategory: 'category',
    title: 'Category Page Slot 1',
    description: 'Displayed in the top right-side advertisement position of Category pages.',
    width: 463,
    height: 726,
  },
  {
    slotKey: 'category_slot_2',
    slotNumber: 2,
    slotCategory: 'category',
    title: 'Category Page Slot 2',
    description: 'Displayed in the lower right-side advertisement position of Category pages.',
    width: 463,
    height: 726,
  },
  {
    slotKey: 'article_slot_1',
    slotNumber: 1,
    slotCategory: 'article',
    title: 'Article Page Slot 1',
    description: 'Displayed horizontally inside the left main column below the author bio.',
    width: 760,
    height: 144,
  },
  {
    slotKey: 'article_slot_2',
    slotNumber: 2,
    slotCategory: 'article',
    title: 'Article Page Slot 2',
    description: 'Displayed in the right sidebar above Latest Article on Article pages.',
    width: 340,
    height: 192,
  },
];

const CANONICAL_MAP = new Map<string, CanonicalAdSlotDef>(
  CANONICAL_AD_SLOTS.map((s) => [s.slotKey, s])
);

let adTableEnsured = false;

export function normalizeAdActionType(val: unknown): AdActionType {
  const s = String(val || '').toLowerCase().trim();
  if (s === 'internal_article' || s === 'internal promoted article') return 'internal_article';
  if (s === 'image_upload' || s === 'image upload') return 'image_upload';
  return 'external_url';
}

export function isValidHttpsUrl(urlStr: string): boolean {
  const trimmed = String(urlStr || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export async function ensureAdSlotsTable(): Promise<void> {
  if (adTableEnsured) return;
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS ad_slots (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slot_key VARCHAR(64) NOT NULL UNIQUE,
        slot_number INT NOT NULL,
        slot_category VARCHAR(32) NOT NULL,
        title VARCHAR(150) NOT NULL,
        description VARCHAR(500) NULL,
        width INT NOT NULL,
        height INT NOT NULL,
        action_type VARCHAR(40) NOT NULL DEFAULT 'external_url',
        target_url TEXT NULL,
        target_article_id INT NULL,
        target_article_slug VARCHAR(255) NULL,
        image_url TEXT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    for (const def of CANONICAL_AD_SLOTS) {
      await query(
        `INSERT INTO ad_slots (slot_key, slot_number, slot_category, title, description, width, height, action_type, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'external_url', 1)
         ON DUPLICATE KEY UPDATE
           slot_number = VALUES(slot_number),
           slot_category = VALUES(slot_category),
           title = VALUES(title),
           description = VALUES(description),
           width = VALUES(width),
           height = VALUES(height)`,
        [def.slotKey, def.slotNumber, def.slotCategory, def.title, def.description, def.width, def.height]
      );
    }

    // Remove any non-canonical dummy slots so total stays strictly 8
    const validKeys = CANONICAL_AD_SLOTS.map(() => '?').join(', ');
    await query(
      `DELETE FROM ad_slots WHERE slot_key NOT IN (${validKeys})`,
      CANONICAL_AD_SLOTS.map((s) => s.slotKey)
    );

    adTableEnsured = true;
  } catch (err) {
    console.warn('ensureAdSlotsTable warning:', (err as any)?.message);
  }
}

export function buildDefaultAdSlots(): AdSlotRecord[] {
  return CANONICAL_AD_SLOTS.map((def) => ({
    ...def,
    actionType: 'external_url',
    targetUrl: '',
    targetArticleId: null,
    targetArticleSlug: null,
    targetArticleTitle: null,
    imageUrl: '',
    isActive: true,
    updatedAt: null,
  }));
}

export async function getAllAdSlotsFromDb(): Promise<AdSlotRecord[]> {
  await ensureAdSlotsTable();
  try {
    const rows = await query<any[]>(`
      SELECT
        s.id,
        s.slot_key,
        s.slot_number,
        s.slot_category,
        s.title,
        s.description,
        s.width,
        s.height,
        s.action_type,
        s.target_url,
        s.target_article_id,
        s.target_article_slug,
        s.image_url,
        s.is_active,
        s.updated_at,
        a.title as article_title,
        a.slug as article_slug,
        a.status as article_status
      FROM ad_slots s
      LEFT JOIN articles a ON s.target_article_id = a.id
    `);

    const rowMap = new Map<string, any>();
    for (const r of rows || []) {
      rowMap.set(String(r.slot_key), r);
    }

    return CANONICAL_AD_SLOTS.map((def) => {
      const r = rowMap.get(def.slotKey);
      if (!r) {
        return {
          ...def,
          actionType: 'external_url',
          targetUrl: '',
          targetArticleId: null,
          targetArticleSlug: null,
          targetArticleTitle: null,
          imageUrl: '',
          isActive: true,
          updatedAt: null,
        };
      }
      const isPublishedArticle = String(r.article_status || '').toLowerCase().trim() === 'published';
      return {
        id: Number(r.id),
        slotKey: def.slotKey,
        slotNumber: def.slotNumber,
        slotCategory: def.slotCategory,
        title: def.title,
        description: def.description,
        width: def.width,
        height: def.height,
        actionType: normalizeAdActionType(r.action_type),
        targetUrl: String(r.target_url || ''),
        targetArticleId: r.target_article_id ? Number(r.target_article_id) : null,
        targetArticleSlug: (isPublishedArticle && r.article_slug) ? String(r.article_slug) : (r.target_article_slug ? String(r.target_article_slug) : null),
        targetArticleTitle: (isPublishedArticle && r.article_title) ? String(r.article_title) : null,
        imageUrl: String(r.image_url || ''),
        isActive: r.is_active === undefined ? true : Boolean(Number(r.is_active)),
        updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null,
      };
    });
  } catch (err) {
    console.warn('getAllAdSlotsFromDb fallback:', (err as any)?.message);
    return buildDefaultAdSlots();
  }
}

export function getCanonicalSlotDef(slotKey: string): CanonicalAdSlotDef | undefined {
  return CANONICAL_MAP.get(String(slotKey || '').trim());
}

export function computeAdSlotCounts(slots: AdSlotRecord[]) {
  return {
    all: slots.length,
    homepage: slots.filter((s) => s.slotCategory === 'homepage').length,
    category: slots.filter((s) => s.slotCategory === 'category').length,
    article: slots.filter((s) => s.slotCategory === 'article').length,
    author: 0,
    other: 0,
  };
}
