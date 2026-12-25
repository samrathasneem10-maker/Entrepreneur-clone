import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireAdminSession } from '@/lib/authSession';

async function ensureLeadershipTables() {
  await query(`
    CREATE TABLE IF NOT EXISTS leadership_sections (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      display_order INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS leadership_members (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      position VARCHAR(255) NOT NULL DEFAULT '',
      section_id INT NOT NULL,
      image_url LONGTEXT,
      display_order INT NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  try {
    await query('ALTER TABLE leadership_members MODIFY COLUMN image_url LONGTEXT');
  } catch {}

  const existing = await query<any[]>('SELECT id FROM leadership_sections LIMIT 1');
  if (!Array.isArray(existing) || existing.length === 0) {
    await query('INSERT INTO leadership_sections (name, display_order) VALUES (?, ?), (?, ?), (?, ?)', [
      'Executive Leadership',
      1,
      'Our Contributors',
      2,
      'Our Writers',
      3,
    ]);
  }
}

export async function GET() {
  try {
    await ensureLeadershipTables();
    const sections = await query<any[]>(
      'SELECT id, name, display_order FROM leadership_sections ORDER BY display_order ASC, id ASC'
    );
    const members = await query<any[]>(
      'SELECT id, name, position, section_id, image_url, display_order FROM leadership_members ORDER BY display_order ASC, id ASC'
    );
    return NextResponse.json({
      sections: Array.isArray(sections) ? sections : [],
      members: Array.isArray(members) ? members : [],
    });
  } catch (error) {
    console.error('GET /api/admin/leadership error:', error);
    return NextResponse.json({ sections: [], members: [] }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminSession(req);
    if (!admin) return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 401 });
    await ensureLeadershipTables();
    const body = await req.json();
    const type = body?.type;

    if (type === 'section') {
      const name = String(body?.name || '').trim();
      if (!name) return NextResponse.json({ error: 'Section name is required.' }, { status: 400 });
      const maxRows = await query<any[]>('SELECT COALESCE(MAX(display_order), 0) AS m FROM leadership_sections');
      const nextOrder = Number(maxRows?.[0]?.m || 0) + 1;
      await query('INSERT INTO leadership_sections (name, display_order) VALUES (?, ?)', [name, nextOrder]);
      return NextResponse.json({ success: true }, { status: 201 });
    }

    if (type === 'reorder_sections') {
      const orderedIds: number[] = Array.isArray(body?.orderedIds) ? body.orderedIds.map(Number) : [];
      for (let i = 0; i < orderedIds.length; i++) {
        await query('UPDATE leadership_sections SET display_order = ? WHERE id = ?', [i + 1, orderedIds[i]]);
      }
      return NextResponse.json({ success: true });
    }

    if (type === 'member') {
      const name = String(body?.name || '').trim();
      const position = String(body?.position || '').trim();
      const sectionId = Number(body?.section_id);
      const imageUrl = String(body?.image_url || '').trim();
      if (!name || !sectionId) {
        return NextResponse.json({ error: 'Member name and section are required.' }, { status: 400 });
      }
      const maxRows = await query<any[]>('SELECT COALESCE(MAX(display_order), 0) AS m FROM leadership_members');
      const nextOrder = Number(maxRows?.[0]?.m || 0) + 1;
      await query(
        'INSERT INTO leadership_members (name, position, section_id, image_url, display_order) VALUES (?, ?, ?, ?, ?)',
        [name, position, sectionId, imageUrl, nextOrder]
      );
      return NextResponse.json({ success: true }, { status: 201 });
    }

    return NextResponse.json({ error: 'Invalid request type.' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/admin/leadership error:', error);
    return NextResponse.json({ error: 'Operation failed.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdminSession(req);
    if (!admin) return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 401 });
    await ensureLeadershipTables();
    const body = await req.json();
    const type = body?.type;

    if (type === 'section') {
      const id = Number(body?.id);
      const name = String(body?.name || '').trim();
      if (!id || !name) return NextResponse.json({ error: 'Invalid section.' }, { status: 400 });
      await query('UPDATE leadership_sections SET name = ? WHERE id = ?', [name, id]);
      return NextResponse.json({ success: true });
    }

    if (type === 'member') {
      const id = Number(body?.id);
      const name = String(body?.name || '').trim();
      const position = String(body?.position || '').trim();
      const sectionId = Number(body?.section_id);
      const imageUrl = String(body?.image_url || '').trim();
      if (!id || !name || !sectionId) return NextResponse.json({ error: 'Invalid member.' }, { status: 400 });
      await query(
        'UPDATE leadership_members SET name = ?, position = ?, section_id = ?, image_url = ? WHERE id = ?',
        [name, position, sectionId, imageUrl, id]
      );
      return NextResponse.json({ success: true });
    }

    if (type === 'member_order') {
      const id = Number(body?.id);
      const displayOrder = Number(body?.display_order);
      if (!id || !displayOrder) return NextResponse.json({ error: 'Invalid order.' }, { status: 400 });
      await query('UPDATE leadership_members SET display_order = ? WHERE id = ?', [displayOrder, id]);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid request type.' }, { status: 400 });
  } catch (error) {
    console.error('PATCH /api/admin/leadership error:', error);
    return NextResponse.json({ error: 'Update failed.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdminSession(req);
    if (!admin) return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 401 });
    await ensureLeadershipTables();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const id = Number(searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'Missing id.' }, { status: 400 });

    if (type === 'section') {
      await query('DELETE FROM leadership_members WHERE section_id = ?', [id]);
      await query('DELETE FROM leadership_sections WHERE id = ?', [id]);
      return NextResponse.json({ success: true });
    }

    await query('DELETE FROM leadership_members WHERE id = ?', [id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/admin/leadership error:', error);
    return NextResponse.json({ error: 'Delete failed.' }, { status: 500 });
  }
}
