import { query } from '@/lib/db';

export type WriterType = 'staff' | 'contributor';
export type AccountStatus = 'active' | 'blocked';

export const BLOCKED_ACCOUNT_MESSAGE =
  'Your account has been blocked by the administrator. Please contact the administrator for assistance.';

export function normalizeAccountStatus(val: unknown): AccountStatus {
  const s = String(val || '').toLowerCase().trim();
  return s === 'blocked' ? 'blocked' : 'active';
}

export interface WriterQuotaStatus {
  writerType: WriterType;
  accountHold: boolean;
  isOnHold: boolean;
  weeklyTarget: number;
  weeklySubmitted: number;
  remainingArticles: number;
  monthlyTarget: number;
  monthlySubmitted: number;
  monthlyRemaining: number;
  quotaMet: boolean;
  weekKey?: string | null;
  weekStartsAt: string | null;
  weekEndsAt: string | null;
}

export const WEEKLY_CONTRIBUTOR_QUOTA = 5;
export const MONTHLY_CONTRIBUTOR_QUOTA = 20;
export const QUOTA_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const QUOTA_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
export const COLOMBO_TIMEZONE = 'Asia/Colombo';
// Asia/Colombo is strictly UTC+05:30 year-round with no DST
export const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export interface ColomboParts {
  year: number;
  month: number; // 0-11
  day: number; // 1-31
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  dateStr: string; // YYYY-MM-DD in Asia/Colombo
}

export interface ColomboWeekWindow {
  weekKey: string; // YYYY-MM-DD of Monday in Asia/Colombo
  weekStart: Date; // Monday 00:00:00.000 Asia/Colombo (UTC instant)
  weekEndExclusive: Date; // Next Monday 00:00:00.000 Asia/Colombo (UTC instant)
  weekEndDisplay: Date; // Sunday 23:59:59.000 Asia/Colombo (UTC instant)
  sundayReminderStart: Date; // Sunday 00:00:00.000 Asia/Colombo (UTC instant)
  sundayDeadlineCheck: Date; // Sunday 23:59:00.000 Asia/Colombo (UTC instant)
  label: string;
}

export function getColomboParts(date: Date = new Date()): ColomboParts {
  const shifted = new Date(date.getTime() + COLOMBO_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const day = shifted.getUTCDate();
  const dayOfWeek = shifted.getUTCDay();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    year,
    month,
    day,
    dayOfWeek,
    hour,
    minute,
    second,
    dateStr: `${year}-${mm}-${dd}`,
  };
}

function formatColomboShortDate(date: Date): string {
  try {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: COLOMBO_TIMEZONE,
    });
  } catch {
    return getColomboParts(date).dateStr;
  }
}

export function formatColomboDateTime(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: COLOMBO_TIMEZONE,
    }) + ' IST';
  } catch {
    return d.toISOString();
  }
}

/**
 * Computes exact Monday 12:00 AM -> Sunday 11:59 PM (Asia/Colombo) boundaries
 * containing the provided reference Date.
 */
export function getColomboWeekWindow(referenceDate: Date = new Date()): ColomboWeekWindow {
  const p = getColomboParts(referenceDate);
  const daysSinceMonday = p.dayOfWeek === 0 ? 6 : p.dayOfWeek - 1;
  const mondayColomboMs = Date.UTC(p.year, p.month, p.day - daysSinceMonday, 0, 0, 0, 0);

  const weekStart = new Date(mondayColomboMs - COLOMBO_OFFSET_MS);
  const weekEndExclusive = new Date(weekStart.getTime() + QUOTA_WEEK_MS);
  const weekEndDisplay = new Date(weekEndExclusive.getTime() - 1000);
  // Saturday 11:59 PM IST (1 minute before Sunday 12:00 AM IST)
  const sundayReminderStart = new Date(weekStart.getTime() + (5 * 24 * 60 + 23 * 60 + 59) * 60 * 1000);
  // Sunday 11:59 PM IST
  const sundayDeadlineCheck = new Date(weekStart.getTime() + (6 * 24 * 60 + 23 * 60 + 59) * 60 * 1000);

  const weekKey = getColomboParts(weekStart).dateStr;
  const label = `${formatColomboShortDate(weekStart)} – ${formatColomboShortDate(weekEndDisplay)}`;

  return {
    weekKey,
    weekStart,
    weekEndExclusive,
    weekEndDisplay,
    sundayReminderStart,
    sundayDeadlineCheck,
    label,
  };
}

export function getPreviousColomboWeekWindow(referenceDate: Date = new Date()): ColomboWeekWindow {
  const current = getColomboWeekWindow(referenceDate);
  return getColomboWeekWindow(new Date(current.weekStart.getTime() - 1000));
}

export function getColomboMonthWindow(referenceDate: Date = new Date()): { start: Date; endExclusive: Date } {
  const p = getColomboParts(referenceDate);
  const startColomboMs = Date.UTC(p.year, p.month, 1, 0, 0, 0, 0);
  const nextMonthColomboMs = Date.UTC(p.year, p.month + 1, 1, 0, 0, 0, 0);
  return {
    start: new Date(startColomboMs - COLOMBO_OFFSET_MS),
    endExclusive: new Date(nextMonthColomboMs - COLOMBO_OFFSET_MS),
  };
}

let quotaColumnsEnsured = false;

export function normalizeWriterType(val: unknown): WriterType {
  const s = String(val || '').toLowerCase().trim();
  if (s === 'contributor') return 'contributor';
  return 'staff';
}

export function normalizeUserRole(roleStr: unknown): 'admin' | 'writer' | 'reader' {
  const r = String(roleStr || '').toLowerCase().trim();
  if (r === 'admin' || r === 'administrator') return 'admin';
  if (r === 'writer' || r === 'writter' || r === 'author' || r === 'editor') return 'writer';
  return 'reader';
}

export async function ensureWriterQuotaColumns(): Promise<void> {
  if (quotaColumnsEnsured) return;
  try {
    const cols = await query<any[]>('SHOW COLUMNS FROM users');
    const fields = new Set((Array.isArray(cols) ? cols : []).map((c: any) => c.Field));
    if (!fields.has('writer_type')) {
      await query("ALTER TABLE users ADD COLUMN writer_type VARCHAR(30) NOT NULL DEFAULT 'staff' AFTER role");
    }
    if (!fields.has('account_hold')) {
      await query('ALTER TABLE users ADD COLUMN account_hold TINYINT(1) NOT NULL DEFAULT 0 AFTER writer_type');
    }
    if (!fields.has('quota_week_start')) {
      await query('ALTER TABLE users ADD COLUMN quota_week_start DATETIME NULL AFTER account_hold');
    }
    if (!fields.has('account_status')) {
      await query("ALTER TABLE users ADD COLUMN account_status VARCHAR(20) NOT NULL DEFAULT 'active' AFTER quota_week_start");
    }
    if (!fields.has('blocked_at')) {
      await query('ALTER TABLE users ADD COLUMN blocked_at DATETIME NULL AFTER account_status');
    }
    if (!fields.has('blocked_by')) {
      await query('ALTER TABLE users ADD COLUMN blocked_by VARCHAR(255) NULL AFTER blocked_at');
    }
    if (!fields.has('unblocked_at')) {
      await query('ALTER TABLE users ADD COLUMN unblocked_at DATETIME NULL AFTER blocked_by');
    }
    if (!fields.has('unblocked_by')) {
      await query('ALTER TABLE users ADD COLUMN unblocked_by VARCHAR(255) NULL AFTER unblocked_at');
    }
    if (!fields.has('blocking_reason')) {
      await query('ALTER TABLE users ADD COLUMN blocking_reason VARCHAR(500) NULL AFTER unblocked_by');
    }
    if (!fields.has('last_week_submitted_count')) {
      await query('ALTER TABLE users ADD COLUMN last_week_submitted_count INT NULL AFTER blocking_reason');
    }

    const articleCols = await query<any[]>('SHOW COLUMNS FROM articles');
    const articleFields = new Set((Array.isArray(articleCols) ? articleCols : []).map((c: any) => c.Field));
    if (!articleFields.has('submitted_at')) {
      await query('ALTER TABLE articles ADD COLUMN submitted_at DATETIME NULL AFTER published_at');
    }
    if (!articleFields.has('submitted_by_user_id')) {
      await query('ALTER TABLE articles ADD COLUMN submitted_by_user_id INT NULL AFTER author_id');
    }

    await query(`
      CREATE TABLE IF NOT EXISTS contributor_weekly_records (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        user_email VARCHAR(255) NOT NULL,
        user_name VARCHAR(255) NULL,
        week_key VARCHAR(20) NOT NULL,
        week_start DATETIME NOT NULL,
        week_end DATETIME NOT NULL,
        submitted_count INT NOT NULL DEFAULT 0,
        target_count INT NOT NULL DEFAULT 5,
        reminder_sent_at DATETIME NULL,
        completion_sent_at DATETIME NULL,
        deadline_checked_at DATETIME NULL,
        block_eligible TINYINT(1) NOT NULL DEFAULT 0,
        auto_blocked_at DATETIME NULL,
        blocking_email_sent_at DATETIME NULL,
        blocking_reason VARCHAR(500) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_contributor_week (user_id, week_key)
      )
    `);

    quotaColumnsEnsured = true;
  } catch {
    // Graceful fallback if permissions restrict DDL
  }
}

export async function countSubmittedArticlesInWindow(
  userRow: { id?: number | string; name?: string; writer_name?: string; writerName?: string; email?: string },
  startDate: Date,
  endDate?: Date
): Promise<number> {
  await ensureWriterQuotaColumns();
  const numericId = Number(String(userRow.id || '').replace(/^db-/, ''));
  const nameCandidates = Array.from(
    new Set(
      [userRow.name, userRow.writer_name, userRow.writerName]
        .map((n) => String(n || '').trim().toLowerCase())
        .filter((n) => n.length > 0 && n !== 'writer' && n !== 'user')
    )
  );

  const matchClauses: string[] = [];
  const params: any[] = [];

  if (!Number.isNaN(numericId) && numericId > 0) {
    matchClauses.push('submitted_by_user_id = ?');
    params.push(numericId);
  }
  if (nameCandidates.length > 0) {
    const placeholders = nameCandidates.map(() => '?').join(', ');
    matchClauses.push(`(submitted_by_user_id IS NULL AND LOWER(TRIM(author_name)) IN (${placeholders}))`);
    params.push(...nameCandidates);
  }

  if (matchClauses.length === 0) return 0;

  let sql = `
    SELECT COUNT(DISTINCT id) as c
    FROM articles
    WHERE (${matchClauses.join(' OR ')})
      AND LOWER(COALESCE(status, 'published')) IN ('pending_review', 'pending review', 'published', 'rejected')
      AND COALESCE(submitted_at, created_at) >= ?
  `;
  params.push(startDate);

  if (endDate) {
    sql += ' AND COALESCE(submitted_at, created_at) < ?';
    params.push(endDate);
  }

  try {
    const rows = await query<any[]>(sql, params);
    return Number(rows?.[0]?.c || 0);
  } catch {
    return 0;
  }
}

export async function syncContributorWeeklyRecordCount(
  userRow: any,
  weekWindow: ColomboWeekWindow,
  submittedCount: number
): Promise<void> {
  const numericId = Number(String(userRow?.id || '').replace(/^db-/, ''));
  const cleanEmail = String(userRow?.email || '').trim().toLowerCase();
  if (!numericId || Number.isNaN(numericId) || !cleanEmail) return;

  try {
    await query(
      `INSERT INTO contributor_weekly_records
        (user_id, user_email, user_name, week_key, week_start, week_end, submitted_count, target_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         user_email = VALUES(user_email),
         user_name = VALUES(user_name),
         week_start = VALUES(week_start),
         week_end = VALUES(week_end),
         submitted_count = VALUES(submitted_count),
         target_count = VALUES(target_count)`,
      [
        numericId,
        cleanEmail,
        String(userRow?.name || userRow?.writer_name || 'Contributor').trim(),
        weekWindow.weekKey,
        weekWindow.weekStart,
        weekWindow.weekEndDisplay,
        submittedCount,
        WEEKLY_CONTRIBUTOR_QUOTA,
      ]
    );
  } catch {
    // non-fatal
  }
}

export async function evaluateAndSyncWriterQuota(
  userRow: any,
  referenceDate: Date = new Date()
): Promise<WriterQuotaStatus> {
  await ensureWriterQuotaColumns();
  const role = normalizeUserRole(userRow?.role);
  const writerType = normalizeWriterType(userRow?.writer_type ?? userRow?.writerType);

  // Staff writers and non-writers are never put on weekly quota hold
  if (role !== 'writer' || writerType === 'staff') {
    return {
      writerType: 'staff',
      accountHold: false,
      isOnHold: false,
      weeklyTarget: 0,
      weeklySubmitted: 0,
      remainingArticles: 0,
      monthlyTarget: 0,
      monthlySubmitted: 0,
      monthlyRemaining: 0,
      quotaMet: true,
      weekKey: null,
      weekStartsAt: null,
      weekEndsAt: null,
    };
  }

  const numericId = Number(String(userRow.id || '').replace(/^db-/, ''));
  const currentWeek = getColomboWeekWindow(referenceDate);
  const currentMonth = getColomboMonthWindow(referenceDate);

  // Initialize quota_week_start if missing, preserving mid-week start date when newly created/unblocked
  const parsedStart = userRow.quota_week_start ? new Date(userRow.quota_week_start) : null;
  if (!parsedStart || Number.isNaN(parsedStart.getTime())) {
    if (!Number.isNaN(numericId) && numericId > 0) {
      try {
        await query('UPDATE users SET quota_week_start = ? WHERE id = ?', [currentWeek.weekStart, numericId]);
      } catch {}
    }
  }

  const accountStatus = normalizeAccountStatus(userRow.account_status);
  const isOnHold =
    accountStatus === 'blocked' ||
    Number(userRow.account_hold) === 1 ||
    userRow.account_hold === true;

  const weeklySubmitted = await countSubmittedArticlesInWindow(
    userRow,
    currentWeek.weekStart,
    currentWeek.weekEndExclusive
  );
  const remainingArticles = Math.max(0, WEEKLY_CONTRIBUTOR_QUOTA - weeklySubmitted);

  await syncContributorWeeklyRecordCount(userRow, currentWeek, weeklySubmitted);

  const monthlySubmitted = await countSubmittedArticlesInWindow(
    userRow,
    currentMonth.start,
    currentMonth.endExclusive
  );
  const monthlyRemaining = Math.max(0, MONTHLY_CONTRIBUTOR_QUOTA - monthlySubmitted);

  return {
    writerType: 'contributor',
    accountHold: isOnHold,
    isOnHold,
    weeklyTarget: WEEKLY_CONTRIBUTOR_QUOTA,
    weeklySubmitted,
    remainingArticles,
    monthlyTarget: MONTHLY_CONTRIBUTOR_QUOTA,
    monthlySubmitted,
    monthlyRemaining,
    quotaMet: weeklySubmitted >= WEEKLY_CONTRIBUTOR_QUOTA,
    weekKey: currentWeek.weekKey,
    weekStartsAt: currentWeek.weekStart.toISOString(),
    weekEndsAt: currentWeek.weekEndDisplay.toISOString(),
  };
}
