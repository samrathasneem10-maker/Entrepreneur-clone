import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

async function ensureAdvertiseLeadsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS advertise_leads (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      company VARCHAR(255) NOT NULL DEFAULT '',
      phone VARCHAR(100) NOT NULL DEFAULT '',
      whatsapp VARCHAR(100) NOT NULL DEFAULT '',
      budget VARCHAR(100) NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status ENUM('new', 'contacted', 'proposal_sent', 'won', 'lost', 'closed') NOT NULL DEFAULT 'new',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  for (const col of [
    "ADD COLUMN IF NOT EXISTS phone VARCHAR(100) NOT NULL DEFAULT ''",
    "ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(100) NOT NULL DEFAULT ''",
  ]) {
    try {
      await query(`ALTER TABLE advertise_leads ${col}`);
    } catch {
      // Ignore if already exists
    }
  }
}

export async function GET() {
  try {
    await ensureAdvertiseLeadsTable();
    const rows = await query<any[]>(
      'SELECT id, name, email, company, phone, whatsapp, budget, message, status, created_at FROM advertise_leads ORDER BY created_at DESC LIMIT 200'
    );
    return NextResponse.json({ leads: Array.isArray(rows) ? rows : [] });
  } catch (error) {
    console.error('GET /api/advertise-leads error:', error);
    return NextResponse.json({ leads: [] }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(`advertise:${getClientIp(req)}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Too many submissions. Please try again later.' }, { status: 429 });
    }
    const body = await req.json();
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim();
    const company = String(body?.company || '').trim();
    const phone = String(body?.phone || '').trim();
    const whatsapp = String(body?.whatsapp || '').trim();
    const budget = String(body?.budget || '').trim();
    const message = String(body?.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required.' }, { status: 400 });
    }

    await ensureAdvertiseLeadsTable();
    await query(
      'INSERT INTO advertise_leads (name, email, company, phone, whatsapp, budget, message, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, company, phone, whatsapp, budget, message, 'new']
    );

    return NextResponse.json({ success: true, message: 'Advertising lead submitted successfully.' }, { status: 201 });
  } catch (error) {
    console.error('POST /api/advertise-leads error:', error);
    return NextResponse.json({ error: 'Failed to submit advertising lead.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body?.id);
    const status = String(body?.status || '').trim();
    if (!id || !['new', 'contacted', 'proposal_sent', 'won', 'lost', 'closed'].includes(status)) {
      return NextResponse.json({ error: 'Invalid id or status.' }, { status: 400 });
    }
    await ensureAdvertiseLeadsTable();
    await query('UPDATE advertise_leads SET status = ? WHERE id = ?', [status, id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PATCH /api/advertise-leads error:', error);
    return NextResponse.json({ error: 'Failed to update lead status.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'Missing id.' }, { status: 400 });
    }
    await ensureAdvertiseLeadsTable();
    await query('DELETE FROM advertise_leads WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/advertise-leads error:', error);
    return NextResponse.json({ error: 'Failed to delete lead.' }, { status: 500 });
  }
}
