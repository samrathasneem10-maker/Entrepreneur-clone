import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/authSession';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import {
  BLOCKED_ACCOUNT_MESSAGE,
  ensureWriterQuotaColumns,
  evaluateAndSyncWriterQuota,
  normalizeAccountStatus,
  normalizeUserRole,
  normalizeWriterType,
} from '@/lib/writerQuota';
import { runContributorWeeklySchedulerTick } from '@/lib/contributorAutomation';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many login attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    await ensureWriterQuotaColumns();
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const plainPassword = String(password);

    // Security defense: Reject any attempt to pass raw bcrypt hashes directly
    if (
      plainPassword.startsWith('$2a$') ||
      plainPassword.startsWith('$2b$') ||
      plainPassword.startsWith('$2y$') ||
      plainPassword.length > 200
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Security rejection: Raw password hashes cannot be used to authenticate.',
        },
        { status: 401 }
      );
    }

    // Query MySQL database for user by email
    const users = await query<any[]>(
      'SELECT id, name, email, password_hash, role, writer_type, account_hold, quota_week_start, account_status, writer_name, avatar FROM users WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );

    if (!users || users.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    let user = users[0];

    if (!user.password_hash) {
      return NextResponse.json(
        { success: false, error: 'Account password not configured.' },
        { status: 401 }
      );
    }

    // Verify password against secure bcrypt hash stored in database
    const passwordMatches = await bcrypt.compare(plainPassword, user.password_hash);

    if (!passwordMatches) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // Sync any missed weekly deadline/blocking state for active Contributors before checking login
    if (
      normalizeUserRole(user.role) === 'writer' &&
      normalizeWriterType(user.writer_type) === 'contributor' &&
      normalizeAccountStatus(user.account_status) !== 'blocked'
    ) {
      try {
        await runContributorWeeklySchedulerTick({ onlyUserId: Number(user.id) });
        const refreshedRows = await query<any[]>(
          'SELECT id, name, email, password_hash, role, writer_type, account_hold, quota_week_start, account_status, writer_name, avatar FROM users WHERE id = ? LIMIT 1',
          [user.id]
        );
        if (refreshedRows?.[0]) {
          user = refreshedRows[0];
        }
      } catch {}
    }

    // Enforce admin / automated block restriction in backend authentication
    if (normalizeAccountStatus(user.account_status) === 'blocked') {
      const blockedRes = NextResponse.json(
        {
          success: false,
          blocked: true,
          error: BLOCKED_ACCOUNT_MESSAGE,
        },
        { status: 403 }
      );
      blockedRes.cookies.delete(SESSION_COOKIE_NAME);
      blockedRes.cookies.delete('user_role');
      blockedRes.cookies.delete('user_email');
      blockedRes.cookies.set('logged_out', 'true', {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return blockedRes;
    }

    // Determine dashboard redirect based on role
    const normalizedRole = (user.role || 'reader').toLowerCase();
    let redirectUrl = '/dashboard';

    if (normalizedRole === 'writer' || normalizedRole === 'writter') {
      redirectUrl = '/dashboard/writer';
    } else if (normalizedRole === 'admin') {
      redirectUrl = '/dashboard/admin';
    }

    const quota = await evaluateAndSyncWriterQuota({ ...user, role: normalizedRole });

    const userProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: normalizedRole,
      writerType: quota.writerType,
      accountHold: quota.isOnHold,
      accountStatus: 'active' as const,
      quota,
      avatar: user.avatar || '/images/user-avatar-butterfly.png',
    };

    const response = NextResponse.json({
      success: true,
      message: 'Authentication successful',
      user: userProfile,
      redirectUrl,
    });

    const sessionToken = await signSessionToken({
      id: user.id,
      email: user.email,
      role: normalizedRole,
      name: user.name,
    });

    // Set signed HTTP-only session cookie (authoritative server-side auth)
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    // Role & email cookies for UI convenience (server verifies ust_session)
    response.cookies.set('user_role', normalizedRole, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    response.cookies.set('user_email', user.email, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    response.cookies.delete('logged_out');
    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Authentication error.' },
      { status: 500 }
    );
  }
}
