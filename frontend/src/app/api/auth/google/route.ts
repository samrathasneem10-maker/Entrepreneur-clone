import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query } from '@/lib/db';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/authSession';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import {
  BLOCKED_ACCOUNT_MESSAGE,
  ensureWriterQuotaColumns,
  evaluateAndSyncWriterQuota,
  normalizeAccountStatus,
} from '@/lib/writerQuota';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`google-login:${ip}`, 20, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many login attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
      );
    }

    await ensureWriterQuotaColumns();
    const body = await request.json().catch(() => ({}));
    const credential = typeof body?.credential === 'string' ? body.credential.trim() : '';
    const accessToken = typeof body?.accessToken === 'string' ? body.accessToken.trim() : '';

    if (!credential && !accessToken) {
      return NextResponse.json(
        { success: false, error: 'Google authentication token is required.' },
        { status: 400 }
      );
    }

    const expectedClientId =
      process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

    let email = '';
    let name = '';
    let picture = '';

    if (credential) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      if (!verifyRes.ok) {
        return NextResponse.json(
          { success: false, error: 'Invalid Google ID token.' },
          { status: 401 }
        );
      }
      const info = await verifyRes.json();
      if (expectedClientId && info.aud !== expectedClientId) {
        return NextResponse.json(
          { success: false, error: 'Google token audience mismatch.' },
          { status: 401 }
        );
      }
      if (info.email_verified !== 'true' && info.email_verified !== true) {
        return NextResponse.json(
          { success: false, error: 'Google email is not verified.' },
          { status: 401 }
        );
      }
      email = String(info.email || '').trim().toLowerCase();
      name = String(info.name || email.split('@')[0] || 'Reader').trim();
      picture = String(info.picture || '').trim();
    } else {
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!userInfoRes.ok) {
        return NextResponse.json(
          { success: false, error: 'Failed to verify Google access token.' },
          { status: 401 }
        );
      }
      const info = await userInfoRes.json();
      if (info.email_verified === false) {
        return NextResponse.json(
          { success: false, error: 'Google email is not verified.' },
          { status: 401 }
        );
      }
      email = String(info.email || '').trim().toLowerCase();
      name = String(info.name || email.split('@')[0] || 'Reader').trim();
      picture = String(info.picture || '').trim();
    }

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'No email address returned by Google.' },
        { status: 400 }
      );
    }

    let users = await query<any[]>('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    let user = users && users.length > 0 ? users[0] : null;

    if (!user) {
      const randomSecret = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomSecret, 10);
      const avatarVal = picture || '/images/user-avatar-butterfly.png';
      const insertRes: any = await query(
        'INSERT INTO users (name, email, password_hash, role, avatar, bio, account_status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          name,
          email,
          passwordHash,
          'Reader',
          avatarVal,
          'United States Today subscriber via Google.',
          'active',
        ]
      );
      const insertedId = insertRes?.insertId;
      users = insertedId
        ? await query<any[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [insertedId])
        : await query<any[]>('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
      user = users && users.length > 0 ? users[0] : null;
    }

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Unable to load or create user account.' },
        { status: 500 }
      );
    }

    if (normalizeAccountStatus(user.account_status) === 'blocked') {
      const blockedRes = NextResponse.json(
        { success: false, blocked: true, error: BLOCKED_ACCOUNT_MESSAGE },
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
      avatar: user.avatar || picture || '/images/user-avatar-butterfly.png',
    };

    const response = NextResponse.json({
      success: true,
      message: 'Google authentication successful',
      user: userProfile,
      redirectUrl,
    });

    const sessionToken = await signSessionToken({
      id: user.id,
      email: user.email,
      role: normalizedRole,
      name: user.name,
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    response.cookies.set('user_role', normalizedRole, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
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
    console.error('Google auth error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Google authentication failed.' },
      { status: 500 }
    );
  }
}
