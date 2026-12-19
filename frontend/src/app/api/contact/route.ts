import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

async function ensureContactTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS contact_submissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(100) NOT NULL DEFAULT '',
      whatsapp VARCHAR(100) NOT NULL DEFAULT '',
      company VARCHAR(255) NOT NULL DEFAULT '',
      subject VARCHAR(500) NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status ENUM('unread', 'read', 'resolved', 'archived') NOT NULL DEFAULT 'unread',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  // Ensure new columns exist if table was created earlier
  for (const col of [
    "ADD COLUMN IF NOT EXISTS phone VARCHAR(100) NOT NULL DEFAULT ''",
    "ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(100) NOT NULL DEFAULT ''",
    "ADD COLUMN IF NOT EXISTS company VARCHAR(255) NOT NULL DEFAULT ''",
  ]) {
    try {
      await query(`ALTER TABLE contact_submissions ${col}`);
    } catch {
      // Ignore if already exists or unsupported syntax
    }
  }
}

export async function GET() {
  try {
    await ensureContactTable();
    const rows = await query<any[]>(
      'SELECT id, name, email, phone, whatsapp, company, subject, message, status, created_at FROM contact_submissions ORDER BY created_at DESC LIMIT 200'
    );
    return NextResponse.json({ submissions: Array.isArray(rows) ? rows : [] });
  } catch (error) {
    console.error('GET /api/contact error:', error);
    return NextResponse.json({ submissions: [] }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(`contact:${getClientIp(req)}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many submissions. Please try again later.' }, { status: 429 });
    }
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim();
    const phone = String(body?.phone || '').trim();
    const whatsapp = String(body?.whatsapp || '').trim();
    const company = String(body?.company || '').trim();
    const subject = String(body?.subject || 'General Inquiry').trim();
    const message = String(body?.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required.' }, { status: 400 });
    }

    await ensureContactTable();
    await query(
      'INSERT INTO contact_submissions (name, email, phone, whatsapp, company, subject, message, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, phone, whatsapp, company, subject, message, 'unread']
    );

    return NextResponse.json({ success: true, message: 'Inquiry submitted successfully.' }, { status: 201 });
  } catch (error) {
    console.error('POST /api/contact error:', error);
    return NextResponse.json({ error: 'Failed to submit inquiry.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body?.id);
    const status = String(body?.status || '').trim();
    if (!id || !['unread', 'read', 'resolved', 'archived'].includes(status)) {
      return NextResponse.json({ error: 'Invalid id or status.' }, { status: 400 });
    }
    await ensureContactTable();
    await query('UPDATE contact_submissions SET status = ? WHERE id = ?', [status, id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PATCH /api/contact error:', error);
    return NextResponse.json({ error: 'Failed to update status.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Missing id.' }, { status: 400 });
    }
    await ensureContactTable();
    await query('DELETE FROM contact_submissions WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/contact error:', error);
    return NextResponse.json({ error: 'Failed to delete submission.' }, { status: 500 });
  }
}
