import { NextRequest, NextResponse } from 'next/server';
import { verifySessionToken, SESSION_COOKIE_NAME } from '@/lib/authSession';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Allow public GET to /api/admin/leadership for the public /leadership page
  if (pathname === '/api/admin/leadership' && req.method === 'GET') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/admin')) {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(token);

    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    if (String(session.role || '').toLowerCase() !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Admin access required.' },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/admin/:path*'],
};
