import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { query } from '@/lib/db';
import {
  BLOCKED_ACCOUNT_MESSAGE,
  ensureWriterQuotaColumns,
  evaluateAndSyncWriterQuota,
  normalizeAccountStatus,
  normalizeUserRole,
  normalizeWriterType,
} from '@/lib/writerQuota';
import { runContributorWeeklySchedulerTick } from '@/lib/contributorAutomation';

export async function GET() {
  try {
    await ensureWriterQuotaColumns();
    const cookieStore = await cookies();
    const emailCookie = cookieStore.get('user_email')?.value;
    const isLoggedOut = cookieStore.get('logged_out')?.value === 'true';

    const roleCookie = cookieStore.get('user_role')?.value;

    // Prioritize active session email from cookie; fallback based on role or default user
    let fallbackEmail = 'samrathasneem20@gmail.com';
    if (roleCookie === 'admin') {
      fallbackEmail = 'admin@gmail.com';
    } else if (roleCookie === 'writer' || roleCookie === 'writter') {
      fallbackEmail = 'writter@gmail.com';
    }
    const targetEmail = emailCookie || (!isLoggedOut ? fallbackEmail : null);

    if (!targetEmail) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
    }

    const users = await query<any[]>(
      'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, avatar, bio, writer_name, linkedin_url FROM users WHERE LOWER(email) = ? LIMIT 1',
      [targetEmail.toLowerCase()]
    );

    if (!users || users.length === 0) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
    }

    let u = users[0];

    if (
      normalizeUserRole(u.role) === 'writer' &&
      normalizeWriterType(u.writer_type) === 'contributor' &&
      normalizeAccountStatus(u.account_status) !== 'blocked'
    ) {
      try {
        await runContributorWeeklySchedulerTick({ onlyUserId: Number(u.id) });
        const refreshed = await query<any[]>(
          'SELECT id, name, email, role, writer_type, account_hold, quota_week_start, account_status, avatar, bio, writer_name, linkedin_url FROM users WHERE id = ? LIMIT 1',
          [u.id]
        );
        if (refreshed?.[0]) {
          u = refreshed[0];
        }
      } catch {}
    }

    if (normalizeAccountStatus(u.account_status) === 'blocked') {
      const res = NextResponse.json(
        {
          authenticated: false,
          blocked: true,
          user: null,
          error: BLOCKED_ACCOUNT_MESSAGE,
        },
        { status: 200 }
      );
      res.cookies.delete('user_email');
      res.cookies.delete('user_role');
      res.cookies.set('logged_out', 'true', {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    const resolvedRole = u.role || (roleCookie === 'admin' ? 'admin' : (roleCookie === 'writer' || roleCookie === 'writter') ? 'writer' : 'reader');
    const quota = await evaluateAndSyncWriterQuota({ ...u, role: resolvedRole });

    // Check user_settings for any additional overrides
    const settings = await query<any[]>(
      'SELECT bio, writer_name, linkedin_url, avatar FROM user_settings WHERE LOWER(user_email) = ? LIMIT 1',
      [targetEmail.toLowerCase()]
    );
    const s = settings?.[0] || {};

    return NextResponse.json({
      authenticated: true,
      user: {
        id: u.id,
        name: u.name || 'Writer',
        email: u.email,
        role: resolvedRole,
        writerType: quota.writerType,
        accountHold: quota.isOnHold,
        accountStatus: 'active' as const,
        quota,
        avatar: s.avatar || u.avatar || '/images/user-avatar-butterfly.png',
        bio: s.bio || u.bio || '',
        writerName: u.name || s.writer_name || u.writer_name || 'Writer',
        linkedinUrl: s.linkedin_url || u.linkedin_url || '',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ authenticated: false, error: error?.message }, { status: 500 });
  }
}
