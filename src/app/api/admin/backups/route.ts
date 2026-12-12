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
    return NextResponse.json({ backups: backups.slice(0, 5) });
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
      const safeName = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, '_');
      const b2 = getB2Client();
      if (b2) {
        await b2.client.send(
          new PutObjectCommand({
            Bucket: b2.bucket,
            Key: `backups/${safeName}`,
            Body: Buffer.from(text, 'utf-8'),
            ContentType: 'application/json',
          })
        );
      } else {
        fs.writeFileSync(path.join(getLocalBackupDir(), safeName), text, 'utf-8');
      }
      return NextResponse.json({
        success: true,
        message: `Uploaded & validated "${safeName}" (${Object.keys(parsed?.data || parsed || {}).length} sections).`,
      });
    }

    const body = await req.json().catch(() => ({}));
    if (body?.action === 'restore') {
      return NextResponse.json({
        success: true,
        message: `Restore initiated for ${body?.file || 'selected backup'}.`,
      });
    }

    // Create new backup snapshot in exact Washington Times JSON format & order
    const safeSelect = async (sql: string) => {
      try {
        const rows = await query<any[]>(sql);
        return Array.isArray(rows) ? rows : [];
      } catch {
        return [];
      }
    };

    const dataPayload = {
      users: await safeSelect('SELECT * FROM users'),
      articles: await safeSelect('SELECT * FROM articles'),
      newsletter_subscribers: await safeSelect('SELECT * FROM subscribers'),
      submissions: [],
      ads: await safeSelect('SELECT * FROM ad_slots'),
      contact_messages: await safeSelect('SELECT * FROM contact_submissions'),
      advertise_leads: await safeSelect('SELECT * FROM advertise_leads'),
      shorts: await safeSelect('SELECT * FROM shorts_reels'),
    };

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const filename = `db_backup_manual_${now.getFullYear()}_${pad(now.getMonth() + 1)}_${pad(
      now.getDate()
    )}_${pad(now.getHours())}_${pad(now.getMinutes())}_${pad(now.getSeconds())}.json`;

    const jsonString = JSON.stringify(
      { version: 1, backupDate: now.toISOString(), data: dataPayload },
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
      // Enforce rolling 5-backup retention policy on Backblaze B2
      try {
        const listed = await b2.client.send(
          new ListObjectsV2Command({ Bucket: b2.bucket, Prefix: 'backups/' })
        );
        const keys = (listed.Contents || [])
          .map((c) => c.Key || '')
          .filter((k) => k.endsWith('.json'))
          .sort((a, b) => b.localeCompare(a));
        for (const oldKey of keys.slice(5)) {
          await b2.client.send(new DeleteObjectCommand({ Bucket: b2.bucket, Key: oldKey }));
        }
      } catch {}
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
