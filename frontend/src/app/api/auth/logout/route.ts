import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/lib/authSession';

export async function POST() {
  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete('user_role');
  response.cookies.delete('user_email');
  response.cookies.set('logged_out', 'true', {
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    sameSite: 'lax',
  });
  return response;
}
