import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import {
  AccountStatus,
  ensureWriterQuotaColumns,
  evaluateAndSyncWriterQuota,
  getColomboWeekWindow,
  normalizeAccountStatus,
  normalizeWriterType,
  WriterType,
} from '@/lib/writerQuota';
import { runContributorWeeklySchedulerTick } from '@/lib/contributorAutomation';

declare global {
  var _adminUsersLastTickMs: number | undefined;
}

export interface AdminUser {
  id: string | number;
  name: string;
  email: string;
  role: 'admin' | 'writer' | 'reader';
  writerType?: WriterType;
  accountHold?: boolean;
  accountStatus?: AccountStatus;
  blockedAt?: string | null;
  blockedBy?: string | null;
  unblockedAt?: string | null;
  unblockedBy?: string | null;
  blockingReason?: string | null;
  lastWeekSubmittedCount?: number | null;
  weeklySubmitted?: number;
  weeklyTarget?: number;
  weekEndsAt?: string | null;
  isDefaultAdmin?: boolean;
  avatar?: string;
  bio?: string;
  linkedinUrl?: string;
  createdAt?: string;
}

const DEFAULT_ADMIN_EMAILS = [
  'akramyoonos006@gmail.com',
];

function isDefaultAdminAccount(account?: {
  email?: string;
  name?: string;
  isDefaultAdmin?: boolean;
}): boolean {
  if (!account) return false;
  if (account.isDefaultAdmin) return true;
  const email = String(account.email || '').toLowerCase().trim();
  const name = String(account.name || '').toLowerCase().trim();
  if (DEFAULT_ADMIN_EMAILS.includes(email)) return true;
  if (
    name === 'mohamed azmy mohamed akram' ||
    name === 'mohamedajmi'
  ) {
    return true;
  }
  return false;
}

const INITIAL_REQUIRED_ACCOUNTS: AdminUser[] = [
  {
    id: 'init-1',
    name: 'Mohamed Azmy Mohamed Akram',
    email: 'akramyoonos006@gmail.com',
    role: 'admin',
    isDefaultAdmin: true,
    bio: 'New Washington Times subscriber via Google.',
    createdAt: '2026-10-15',
  },
];

function normalizeRole(roleStr: any): 'admin' | 'writer' | 'reader' {
  const r = String(roleStr || '').toLowerCase().trim();
  if (r === 'admin' || r === 'administrator') return 'admin';
  if (r === 'writer' || r === 'writter' || r === 'author' || r === 'editor') return 'writer';
  return 'reader';
}

export async function GET(request: Request) {
  try {
    await ensureWriterQuotaColumns();
    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');

    // Run catch-up check periodically when Admin views Users Desk
    const nowMs = Date.now();
    if (!globalThis._adminUsersLastTickMs || nowMs - globalThis._adminUsersLastTickMs > 20000) {
      globalThis._adminUsersLastTickMs = nowMs;
      try {
        await runContributorWeeklySchedulerTick();
      } catch {}
    }

    let dbUsers: any[] = [];
    try {
      dbUsers = await query<any[]>(
        'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, blocked_at, blocked_by, unblocked_at, unblocked_by, blocking_reason, last_week_submitted_count, writer_name, avatar, bio, linkedin_url as linkedinUrl, created_at as createdAt FROM users ORDER BY id ASC'
      );
    } catch (err) {
      console.warn('GET /api/admin/users DB query warning:', err);
    }

    // Fetch contributor weekly history records so Blocked Accounts tab always shows last week's count & reason
    const weeklyHistoryMap = new Map<number, { autoBlockedCount?: number | null; latestPrevCount?: number | null; reason?: string | null }>();
    try {
      const currentWeekKey = getColomboWeekWindow().weekKey;
      const recRows = await query<any[]>(
        'SELECT user_id, week_key, submitted_count, auto_blocked_at, blocking_reason FROM contributor_weekly_records ORDER BY week_key DESC'
      );
      for (const r of recRows || []) {
        const uid = Number(r.user_id);
        if (!uid) continue;
        const entry = weeklyHistoryMap.get(uid) || {};
        if (r.auto_blocked_at && entry.autoBlockedCount === undefined) {
          entry.autoBlockedCount = Number(r.submitted_count ?? 0);
          entry.reason = r.blocking_reason || entry.reason || null;
        }
        if (r.week_key !== currentWeekKey && entry.latestPrevCount === undefined) {
          entry.latestPrevCount = Number(r.submitted_count ?? 0);
          if (!entry.reason && r.blocking_reason) entry.reason = r.blocking_reason;
        }
        weeklyHistoryMap.set(uid, entry);
      }
    } catch {}

    const userMap = new Map<string, AdminUser>();

    // 1. Baseline initial Default Admin account
    INITIAL_REQUIRED_ACCOUNTS.forEach((acc) => {
      userMap.set(acc.email.toLowerCase(), { ...acc });
    });

    // 2. Overlay / add real users from the database
    if (Array.isArray(dbUsers) && dbUsers.length > 0) {
      for (const du of dbUsers) {
        const cleanEmail = String(du.email || '').trim().toLowerCase();
        if (!cleanEmail) continue;

        const normalizedRole = normalizeRole(du.role);
        const isDefAdmin = isDefaultAdminAccount({
          email: cleanEmail,
          name: du.name,
        });

        let writerType: WriterType | undefined = undefined;
        let accountHold = false;
        let weeklySubmitted = 0;
        let weeklyTarget = 0;
        let weekEndsAt: string | null = null;

        if (normalizedRole === 'writer') {
          const quota = await evaluateAndSyncWriterQuota(du);
          writerType = quota.writerType;
          accountHold = quota.isOnHold;
          weeklySubmitted = quota.weeklySubmitted;
          weeklyTarget = quota.weeklyTarget;
          weekEndsAt = quota.weekEndsAt;
        }

        // If avatar is placeholder butterfly, treat as unuploaded (null) so initials avatar is shown
        const rawAvatar = du.avatar ? String(du.avatar) : '';
        const cleanAvatar = rawAvatar && !rawAvatar.includes('butterfly') ? rawAvatar : undefined;

        const accountStatus = normalizeAccountStatus(du.account_status);
        const hist = weeklyHistoryMap.get(Number(du.id));
        const resolvedLastWeekCount =
          du.last_week_submitted_count !== null && du.last_week_submitted_count !== undefined
            ? Number(du.last_week_submitted_count)
            : hist?.autoBlockedCount !== undefined
            ? hist.autoBlockedCount
            : hist?.latestPrevCount !== undefined
            ? hist.latestPrevCount
            : null;
        const resolvedBlockingReason =
          du.blocking_reason ||
          (accountStatus === 'blocked' ? hist?.reason || 'Blocked by administrator' : null);

        userMap.set(cleanEmail, {
          id: `db-${du.id}`,
          name: du.name || (isDefAdmin ? 'Mohamed Azmy Mohamed Akram' : 'User'),
          email: du.email,
          role: normalizedRole,
          writerType,
          accountHold,
          accountStatus,
          blockedAt: du.blocked_at ? new Date(du.blocked_at).toISOString() : null,
          blockedBy: du.blocked_by || null,
          unblockedAt: du.unblocked_at ? new Date(du.unblocked_at).toISOString() : null,
          unblockedBy: du.unblocked_by || null,
          blockingReason: resolvedBlockingReason,
          lastWeekSubmittedCount: resolvedLastWeekCount,
          weeklySubmitted,
          weeklyTarget,
          weekEndsAt,
          avatar: cleanAvatar,
          bio: du.bio || undefined,
          linkedinUrl: normalizedRole === 'writer' ? (du.linkedinUrl || 'https://www.linkedin.com/in/fathima-samra-8823b634a') : undefined,
          createdAt: du.createdAt
            ? new Date(du.createdAt).toISOString().split('T')[0]
            : '2026-10-01',
          isDefaultAdmin: isDefAdmin,
        });
      }
    }

    const allUsersList = Array.from(userMap.values());

    // Sort: Default Admin (Mohamed Azmy Mohamed Akram) at the very top, others below
    allUsersList.sort((a, b) => {
      const aEmail = a.email.toLowerCase();
      const bEmail = b.email.toLowerCase();
      if (aEmail === 'akramyoonos006@gmail.com') return -1;
      if (bEmail === 'akramyoonos006@gmail.com') return 1;
      return 0;
    });

    let filtered = allUsersList;
    if (role && role !== 'all') {
      filtered = allUsersList.filter((u) => u.role === normalizeRole(role));
    }

    const counts = {
      all: allUsersList.length,
      admins: allUsersList.filter((u) => u.role === 'admin').length,
      writers: allUsersList.filter((u) => u.role === 'writer').length,
      readers: allUsersList.filter((u) => u.role === 'reader').length,
      blocked: allUsersList.filter((u) => u.accountStatus === 'blocked').length,
    };

    return NextResponse.json({
      success: true,
      users: filtered,
      counts,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch users' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureWriterQuotaColumns();
    const body = await request.json();
    const {
      name,
      email,
      role = 'reader',
      writerType = 'staff',
      password = 'Password123!',
    } = body;

    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: 'Name and email are required.' },
        { status: 400 }
      );
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanRole = normalizeRole(role);
    const cleanWriterType: WriterType = cleanRole === 'writer' ? normalizeWriterType(writerType) : 'staff';
    const quotaWeekStart = cleanRole === 'writer' && cleanWriterType === 'contributor' ? new Date() : null;
    const passwordHash = await bcrypt.hash(String(password || 'Password123!'), 10);

    let dbId: string | number = `u-${Date.now()}`;
    try {
      const insertRes: any = await query(
        `INSERT INTO users (name, email, role, writer_type, account_hold, quota_week_start, password_hash, writer_name)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           role = VALUES(role),
           writer_type = VALUES(writer_type),
           account_hold = 0,
           quota_week_start = VALUES(quota_week_start),
           writer_name = VALUES(writer_name),
           password_hash = COALESCE(password_hash, VALUES(password_hash))`,
        [cleanName, cleanEmail, cleanRole, cleanWriterType, quotaWeekStart, passwordHash, cleanName]
      );
      if (insertRes?.insertId) {
        dbId = `db-${insertRes.insertId}`;
      }
    } catch (err) {
      console.warn('POST /api/admin/users MySQL insert fallback:', (err as any)?.message);
    }

    const isDefAdmin = isDefaultAdminAccount({ email: cleanEmail, name: cleanName });

    const newUser: AdminUser = {
      id: dbId,
      name: cleanName,
      email: cleanEmail,
      role: cleanRole,
      writerType: cleanRole === 'writer' ? cleanWriterType : undefined,
      accountHold: false,
      accountStatus: 'active',
      weeklySubmitted: 0,
      weeklyTarget: cleanRole === 'writer' && cleanWriterType === 'contributor' ? 5 : 0,
      weekEndsAt: quotaWeekStart ? getColomboWeekWindow(quotaWeekStart).weekEndDisplay.toISOString() : null,
      isDefaultAdmin: isDefAdmin,
      createdAt: new Date().toISOString().split('T')[0],
    };

    return NextResponse.json({
      success: true,
      message: 'User created successfully',
      user: newUser,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to create user' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await ensureWriterQuotaColumns();
    const body = await request.json();
    const {
      id,
      name,
      email,
      originalEmail,
      role,
      writerType,
      accountHold,
      accountStatus,
      action,
      password,
      requesterEmail,
    } = body;

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'Email is required.' },
        { status: 400 }
      );
    }

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const lookupEmail = String(originalEmail || email).trim().toLowerCase();
    const cleanRole = normalizeRole(role);
    const cleanWriterType: WriterType = cleanRole === 'writer' ? normalizeWriterType(writerType) : 'staff';
    const cleanRequesterEmail = String(requesterEmail || '').trim().toLowerCase();

    const isRequesterDefaultAdmin = isDefaultAdminAccount({ email: cleanRequesterEmail });
    const isTargetDefaultAdmin =
      isDefaultAdminAccount({ email: lookupEmail }) || isDefaultAdminAccount({ email: cleanEmail });

    // Permissions logic:
    // Only Default Admin can edit any user.
    // A regular Admin can View and Edit their own account, View other Admin and Default Admin accounts only,
    // and View, Edit, and Delete Writer and Reader accounts.
    let existingUserRow: any = null;
    try {
      const rows: any[] = await query(
        'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, blocked_at, blocked_by, unblocked_at, unblocked_by FROM users WHERE LOWER(email) = ? LIMIT 1',
        [lookupEmail]
      );
      if (rows && rows.length > 0) {
        existingUserRow = rows[0];
      }
    } catch {}

    if (!isRequesterDefaultAdmin) {
      const isSelf = Boolean(cleanRequesterEmail && lookupEmail === cleanRequesterEmail);

      // Cannot edit Default Admin accounts
      if (isTargetDefaultAdmin) {
        return NextResponse.json(
          { success: false, error: 'Regular administrators cannot edit Default Administrator accounts.' },
          { status: 403 }
        );
      }

      const targetCurrentRole = existingUserRow ? normalizeRole(existingUserRow.role) : cleanRole;

      // If target is another admin and not self -> forbidden
      if (targetCurrentRole === 'admin' && !isSelf) {
        return NextResponse.json(
          { success: false, error: 'Regular administrators can only view other admin accounts.' },
          { status: 403 }
        );
      }
    }

    // Handle dedicated Block / Unblock action without altering role, writer_type, articles, or author page
    const normAction = String(action || '').toLowerCase().trim();
    if (normAction === 'block' || normAction === 'unblock') {
      if (!existingUserRow) {
        return NextResponse.json(
          { success: false, error: 'User account not found in database.' },
          { status: 404 }
        );
      }
      if (isTargetDefaultAdmin || (cleanRequesterEmail && lookupEmail === cleanRequesterEmail)) {
        return NextResponse.json(
          { success: false, error: 'Cannot block your own or Default Administrator account.' },
          { status: 403 }
        );
      }

      const nextStatus: AccountStatus = normAction === 'block' ? 'blocked' : 'active';
      const actor = cleanRequesterEmail || 'admin';
      const now = new Date();
      const targetRoleNorm = normalizeRole(existingUserRow.role);
      const targetWriterTypeNorm = normalizeWriterType(existingUserRow.writer_type);

      if (nextStatus === 'blocked') {
        const manualReason = String(body?.blockingReason || 'Blocked by administrator').trim();
        await query(
          "UPDATE users SET account_status = 'blocked', blocked_at = ?, blocked_by = ?, blocking_reason = ? WHERE id = ?",
          [now, actor, manualReason, existingUserRow.id]
        );
      } else {
        // Restore login and submission access, clear blocking reason & hold, and anchor quota_week_start
        // to unblock time so previous missed weeks never immediately re-block the writer.
        await query(
          `UPDATE users
           SET account_status = 'active',
               account_hold = 0,
               blocking_reason = NULL,
               unblocked_at = ?,
               unblocked_by = ?,
               quota_week_start = CASE WHEN ? = 'writer' AND ? = 'contributor' THEN ? ELSE quota_week_start END
           WHERE id = ?`,
          [now, actor, targetRoleNorm, targetWriterTypeNorm, now, existingUserRow.id]
        );
      }

      return NextResponse.json({
        success: true,
        message: nextStatus === 'blocked' ? 'User account blocked successfully' : 'User account unblocked successfully',
        user: {
          id: `db-${existingUserRow.id}`,
          name: existingUserRow.name,
          email: existingUserRow.email,
          role: targetRoleNorm,
          writerType: targetRoleNorm === 'writer' ? targetWriterTypeNorm : undefined,
          accountHold: nextStatus === 'blocked' ? Number(existingUserRow.account_hold) === 1 : false,
          accountStatus: nextStatus,
          blockedAt: nextStatus === 'blocked' ? now.toISOString() : existingUserRow.blocked_at ? new Date(existingUserRow.blocked_at).toISOString() : null,
          blockedBy: nextStatus === 'blocked' ? actor : existingUserRow.blocked_by || null,
          unblockedAt: nextStatus === 'active' ? now.toISOString() : existingUserRow.unblocked_at ? new Date(existingUserRow.unblocked_at).toISOString() : null,
          unblockedBy: nextStatus === 'active' ? actor : existingUserRow.unblocked_by || null,
          blockingReason: nextStatus === 'blocked' ? String(body?.blockingReason || 'Blocked by administrator').trim() : null,
        },
      });
    }

    // Determine updated account_hold and quota_week_start
    let nextHold = 0;
    let nextWeekStart: Date | null = existingUserRow?.quota_week_start
      ? new Date(existingUserRow.quota_week_start)
      : null;

    if (cleanRole === 'writer' && cleanWriterType === 'contributor') {
      const prevType = existingUserRow ? normalizeWriterType(existingUserRow.writer_type) : 'staff';
      const prevHold = existingUserRow ? Number(existingUserRow.account_hold) === 1 : false;

      if (typeof accountHold === 'boolean') {
        nextHold = accountHold ? 1 : 0;
        // Reset weekly cycle when admin lifts hold
        if (prevHold && !accountHold) {
          nextWeekStart = new Date();
        }
      } else {
        nextHold = prevHold ? 1 : 0;
      }

      // Initialize fresh 7-day cycle when newly granted contributor access
      if (prevType !== 'contributor' || !nextWeekStart || Number.isNaN(nextWeekStart.getTime())) {
        nextWeekStart = new Date();
        if (typeof accountHold !== 'boolean') {
          nextHold = 0;
        }
      }
    } else {
      // Staff writers & non-writers are never suspended/on hold
      nextHold = 0;
      nextWeekStart = null;
    }

    try {
      if (password && String(password).trim().length > 0) {
        const passwordHash = await bcrypt.hash(String(password).trim(), 10);
        await query(
          'UPDATE users SET name = ?, email = ?, role = ?, writer_type = ?, account_hold = ?, quota_week_start = ?, writer_name = ?, password_hash = ? WHERE LOWER(email) = ?',
          [cleanName, cleanEmail, cleanRole, cleanWriterType, nextHold, nextWeekStart, cleanName, passwordHash, lookupEmail]
        );
      } else {
        await query(
          'UPDATE users SET name = ?, email = ?, role = ?, writer_type = ?, account_hold = ?, quota_week_start = ?, writer_name = ? WHERE LOWER(email) = ?',
          [cleanName, cleanEmail, cleanRole, cleanWriterType, nextHold, nextWeekStart, cleanName, lookupEmail]
        );
      }
    } catch (err) {
      console.warn('PUT /api/admin/users MySQL update fallback:', (err as any)?.message);
    }

    return NextResponse.json({
      success: true,
      message: 'User updated successfully',
      user: {
        id,
        name: cleanName,
        email: cleanEmail,
        role: cleanRole,
        writerType: cleanRole === 'writer' ? cleanWriterType : undefined,
        accountHold: nextHold === 1,
        weekEndsAt: nextWeekStart ? getColomboWeekWindow(nextWeekStart).weekEndDisplay.toISOString() : null,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update user' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const requesterEmail = searchParams.get('requesterEmail');

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'Email is required to delete user.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanRequesterEmail = String(requesterEmail || '').trim().toLowerCase();

    // Cannot delete own logged-in account
    if (cleanRequesterEmail && cleanEmail === cleanRequesterEmail) {
      return NextResponse.json(
        { success: false, error: 'You cannot delete your own account.' },
        { status: 400 }
      );
    }

    const isRequesterDefaultAdmin = isDefaultAdminAccount({ email: cleanRequesterEmail });
    const isTargetDefaultAdmin = isDefaultAdminAccount({ email: cleanEmail });

    // Default admin accounts can never be deleted by regular admins
    if (isTargetDefaultAdmin && !isRequesterDefaultAdmin) {
      return NextResponse.json(
        { success: false, error: 'Default administrator account cannot be deleted.' },
        { status: 403 }
      );
    }

    // Regular admin permissions check:
    // "A regular Admin can View and Edit their own account, View other Admin and Default Admin accounts only, and View, Edit, and Delete Writer and Reader accounts."
    if (!isRequesterDefaultAdmin) {
      let targetRole = '';
      try {
        const rows: any[] = await query('SELECT role FROM users WHERE LOWER(email) = ?', [cleanEmail]);
        if (rows && rows.length > 0) {
          targetRole = normalizeRole(rows[0].role);
        }
      } catch {
        // fallback
      }

      if (targetRole === 'admin') {
        return NextResponse.json(
          { success: false, error: 'Regular administrators cannot delete other admin accounts.' },
          { status: 403 }
        );
      }
    }

    try {
      await query('DELETE FROM users WHERE LOWER(email) = ?', [cleanEmail]);
    } catch (err) {
      console.warn('DELETE /api/admin/users MySQL delete fallback:', (err as any)?.message);
    }

    return NextResponse.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to delete user' },
      { status: 500 }
    );
  }
}
