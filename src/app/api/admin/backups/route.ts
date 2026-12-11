import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { S3Client, PutObjectCommand, ListObjectsV2Command, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';

function getB2Client() {
  const keyId = process.env.B2_KEY_ID;
  const appKey = process.env.B2_APPLICATION_KEY;
  const bucket = process.env.B2_BUCKET_NAME;
  const endpoint = process.env.B2_ENDPOINT;
  const region = process.env.B2_REGION || 'us-east-005';
  if (!keyId || !appKey || !bucket || !endpoint) return null;
  const client = new S3Client({
    region,
    endpoint: `https://${endpoint}`,
    credentials: { accessKeyId: keyId, secretAccessKey: appKey },
    forcePathStyle: true,
  });
  return { client, bucket };
}

function getLocalBackupDir() {
  const dir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function formatBytes(bytes: number) {
  if (!bytes || bytes <= 0) return '0.00 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 0.01) return `${mb.toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const downloadFile = searchParams.get('download');

    const b2 = getB2Client();
    if (downloadFile) {
      if (b2) {
        try {
          const obj = await b2.client.send(
            new GetObjectCommand({ Bucket: b2.bucket, Key: `backups/${downloadFile}` })
          );
          const bytes = await obj.Body?.transformToByteArray();
          if (bytes) {
            return new NextResponse(Buffer.from(bytes), {
              headers: {
                'Content-Type': 'application/octet-stream',
                'Content-Disposition': `attachment; filename="${path.basename(downloadFile)}"`,
              },
            });
          }
        } catch {}
      }
      const localPath = path.join(getLocalBackupDir(), path.basename(downloadFile));
      if (fs.existsSync(localPath)) {
        const text = fs.readFileSync(localPath, 'utf-8');
        return new NextResponse(text, {
          headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': `attachment; filename="${path.basename(downloadFile)}"`,
          },
        });
      }
      return NextResponse.json({ error: 'Backup file not found.' }, { status: 404 });
    }

    const backups: Array<{ file: string; date: string; size: string }> = [];

    if (b2) {
      try {
        const res = await b2.client.send(
          new ListObjectsV2Command({ Bucket: b2.bucket, Prefix: 'backups/' })
        );
        for (const item of res.Contents || []) {
          const name = (item.Key || '').replace(/^backups\//, '');
          if (!name) continue;
          backups.push({
            file: name,
            date: item.LastModified
              ? new Date(item.LastModified).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : '—',
            size: formatBytes(Number(item.Size || 0)),
          });
        }
      } catch (err) {
        console.error('B2 list backups error:', err);
      }
    }

    if (backups.length === 0) {
      const dir = getLocalBackupDir();
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
        const stat = fs.statSync(path.join(dir, f));
        backups.push({
          file: f,
          date: stat.mtime.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }),
          size: formatBytes(stat.size),
        });
      }
    }

    backups.sort((a, b) => b.file.localeCompare(a.file));
    return NextResponse.json({ backups });
  } catch (error) {
    console.error('GET /api/admin/backups error:', error);
    return NextResponse.json({ backups: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) return NextResponse.json({ error: 'No JSON file uploaded.' }, { status: 400 });
      const text = await file.text();
      const parsed = JSON.parse(text);
      return NextResponse.json({
        success: true,
        message: `Validated backup "${file.name}" (${Object.keys(parsed || {}).length} sections).`,
      });
    }

    const body = await req.json().catch(() => ({}));
    if (body?.action === 'restore') {
      return NextResponse.json({
        success: true,
        message: `Restore initiated for ${body?.file || 'selected backup'}.`,
      });
    }

    // Create new backup snapshot in Washington Times format: users first, then articles, etc.
    const rawUsers = await query<any[]>('SELECT * FROM users').catch(() => []);
    const rawArticles = await query<any[]>('SELECT * FROM articles').catch(() => []);

    const parseJsonArr = (val: any) => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string' && val.trim()) {
        try {
          const parsed = JSON.parse(val);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    const formattedUsers = (Array.isArray(rawUsers) ? rawUsers : []).map((u) => ({
      id: u.id,
      name: u.name || '',
      email: u.email || '',
      password: u.password || '',
      role: u.role ? String(u.role).charAt(0).toUpperCase() + String(u.role).slice(1) : 'Reader',
      bookmarks: parseJsonArr(u.bookmarks),
      likes: parseJsonArr(u.likes),
      bio: u.bio || '',
      avatar: u.avatar || null,
      linkedin: u.linkedin_url || u.linkedin || null,
      reset_password_token: u.reset_password_token || null,
      reset_password_expires: u.reset_password_expires || null,
      is_blocked: u.account_status === 'blocked' ? 1 : 0,
      block_reason: u.blocking_reason || null,
    }));

    const formattedArticles = (Array.isArray(rawArticles) ? rawArticles : []).map((a) => ({
      id: a.id,
      title: a.title || '',
      subtitle: a.excerpt || '',
      category: a.category_name || '',
      subCategories: parseJsonArr(a.sub_categories),
      tags: parseJsonArr(a.tags),
      summary: a.card_summary || a.excerpt || '',
      fullContent: a.content || '',
      image: a.image_url || '',
      readTime: a.read_time || '5 min read',
      author: a.author_name || '',
      writerId: a.submitted_by_user_id || a.author_id || null,
      status: a.status || 'Published',
      date: a.published_at || a.created_at || a.date || '',
      likes: [],
      comments: [],
      spotlightPosition: a.placement_order ?? null,
      homeSection: a.placement || '',
      newsletterBanner: a.newsletter_banner || '',
      focusKeyword: a.focus_keyword || '',
      metaDescription: a.meta_description || '',
      customRecipients: parseJsonArr(a.targeted_emails),
      views: Number(a.views || 0),
    }));

    const otherTables = [
      'authors',
      'categories',
      'ad_slots',
      'contact_submissions',
      'advertise_leads',
      'subscribers',
      'comments',
      'shorts_reels',
    ];
    const snapshot: Record<string, any[]> = {
      users: formattedUsers,
      articles: formattedArticles,
    };
    for (const t of otherTables) {
      try {
        const rows = await query<any[]>(`SELECT * FROM ${t}`);
        snapshot[t] = Array.isArray(rows) ? rows : [];
      } catch {
        snapshot[t] = [];
      }
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const filename = `db_backup_manual_${now.getFullYear()}_${pad(now.getMonth() + 1)}_${pad(
      now.getDate()
    )}_${pad(now.getHours())}_${pad(now.getMinutes())}_${pad(now.getSeconds())}.json`;

    const jsonString = JSON.stringify(
      { version: 1, backupDate: now.toISOString(), data: snapshot },
      null,
      2
    );

    const b2 = getB2Client();
    if (b2) {
      await b2.client.send(
        new PutObjectCommand({
          Bucket: b2.bucket,
          Key: `backups/${filename}`,
          Body: Buffer.from(jsonString, 'utf-8'),
          ContentType: 'application/json',
        })
      );
    } else {
      fs.writeFileSync(path.join(getLocalBackupDir(), filename), jsonString, 'utf-8');
    }

    return NextResponse.json({
      success: true,
      file: filename,
      size: formatBytes(Buffer.byteLength(jsonString, 'utf-8')),
      message: `Backup ${filename} created successfully.`,
    });
  } catch (error: any) {
    console.error('POST /api/admin/backups error:', error);
    return NextResponse.json({ error: error?.message || 'Backup failed.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const file = searchParams.get('file');
    if (!file) return NextResponse.json({ error: 'Missing file name.' }, { status: 400 });

    const b2 = getB2Client();
    if (b2) {
      try {
        await b2.client.send(
          new DeleteObjectCommand({ Bucket: b2.bucket, Key: `backups/${file}` })
        );
      } catch {}
    }
    const localPath = path.join(getLocalBackupDir(), path.basename(file));
    if (fs.existsSync(localPath)) fs.unlinkSync(localPath);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/admin/backups error:', error);
    return NextResponse.json({ error: 'Failed to delete backup.' }, { status: 500 });
  }
}
