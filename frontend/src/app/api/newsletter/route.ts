import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { MAIN_CATEGORIES } from '@/data/categoriesData';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

let columnEnsured = false;

async function ensureNewslettersColumn() {
  if (columnEnsured) return;
  try {
    const cols = await query<any[]>('SHOW COLUMNS FROM subscribers LIKE ?', ['newsletters']);
    if (!Array.isArray(cols) || cols.length === 0) {
      await query('ALTER TABLE subscribers ADD COLUMN newsletters TEXT NULL AFTER status');
    }
    columnEnsured = true;
  } catch {
    // Proceed even if SHOW COLUMNS fails; query fallback will handle gracefully
  }
}

function normalizeNewsletterLabel(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const noPrefix = trimmed.replace(/^newsletter-/i, '').trim();
  const slug = noPrefix.toLowerCase();
  const matched = MAIN_CATEGORIES.find(
    (c) =>
      String(c.id) === noPrefix ||
      c.slug.toLowerCase() === slug ||
      c.name.toLowerCase() === noPrefix.toLowerCase() ||
      (c.id === 1 && slug === 'breaking-business-news') ||
      (c.id === 7 && (slug === 'technology-ai' || slug === 'technology-and-ai'))
  );
  if (matched) return matched.name.toUpperCase();
  return noPrefix
    .replace(/-/g, ' ')
    .toUpperCase();
}

function normalizeNewslettersInput(input: unknown): string[] {
  if (!input) return [];
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
    ? input.split(',')
    : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of arr) {
    const label = normalizeNewsletterLabel(String(item));
    if (label && !seen.has(label)) {
      seen.add(label);
      result.push(label);
    }
  }
  return result;
}

function parseNewslettersField(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return normalizeNewslettersInput(raw);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return normalizeNewslettersInput(parsed);
    } catch {
      // Fallback to comma-separated parsing
    }
    return normalizeNewslettersInput(trimmed.split(','));
  }
  return [];
}

export async function GET() {
  try {
    await ensureNewslettersColumn();
    const rows = await query<any[]>(
      'SELECT id, email, COALESCE(status, "active") as status, newsletters, subscribed_at as subscribedAt FROM subscribers ORDER BY id DESC'
    );
    const subscribers = (Array.isArray(rows) ? rows : []).map((r) => ({
      id: r.id,
      email: r.email,
      status: r.status || 'active',
      newsletters: parseNewslettersField(r.newsletters),
      subscribedAt: r.subscribedAt,
    }));
    return NextResponse.json({
      success: true,
      subscribers,
    });
  } catch {
    return NextResponse.json({
      success: false,
      subscribers: [],
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const rl = checkRateLimit(`newsletter:${getClientIp(request)}`, 20, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: 'Too many requests. Please try again later.' }, { status: 429 });
    }
    await ensureNewslettersColumn();
    const body = await request.json();
    const { email, newsletters } = body;

    if (!email || !email.includes('@')) {
      return NextResponse.json({
        success: false,
        error: 'Valid email address is required',
      }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existingRows = await query<any[]>(
      'SELECT id, status FROM subscribers WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );
    if (
      Array.isArray(existingRows) &&
      existingRows.length > 0 &&
      String(existingRows[0].status || 'active').toLowerCase() === 'active'
    ) {
      return NextResponse.json(
        {
          success: false,
          alreadySubscribed: true,
          error: 'You already signed up!',
        },
        { status: 409 }
      );
    }

    const normalizedList = normalizeNewslettersInput(newsletters);
    const newslettersJson = normalizedList.length > 0 ? JSON.stringify(normalizedList) : null;

    await query(
      `INSERT INTO subscribers (email, status, newsletters)
       VALUES (?, 'active', ?)
       ON DUPLICATE KEY UPDATE
         status = 'active',
         newsletters = COALESCE(VALUES(newsletters), newsletters),
         subscribed_at = CURRENT_TIMESTAMP`,
      [cleanEmail, newslettersJson]
    );

    return NextResponse.json({
      success: true,
      message: 'Subscribed successfully! Saved to MySQL database.',
      newsletters: normalizedList,
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error?.message || 'Failed to save subscription',
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    let emailsToDelete: string[] = [];
    if (email) {
      emailsToDelete.push(email.trim().toLowerCase());
    } else {
      try {
        const body = await request.json();
        if (Array.isArray(body?.emails)) {
          emailsToDelete = body.emails
            .map((e: unknown) => String(e || '').trim().toLowerCase())
            .filter(Boolean);
        }
      } catch {
        // Ignore empty body
      }
    }

    if (emailsToDelete.length === 0) {
      return NextResponse.json({ success: false, error: 'Email is required' }, { status: 400 });
    }

    try {
      const placeholders = emailsToDelete.map(() => '?').join(', ');
      await query(
        `DELETE FROM subscribers WHERE LOWER(email) IN (${placeholders})`,
        emailsToDelete
      );
    } catch {}

    return NextResponse.json({
      success: true,
      message: 'Subscriber removed successfully',
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error?.message || 'Failed to remove subscriber',
    }, { status: 500 });
  }
}
