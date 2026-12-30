import { NextResponse } from 'next/server';
import { writeFile } from 'fs/promises';
import path from 'path';
import fs from 'fs';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

export async function POST(request: Request) {
  try {
    const data = await request.formData();
    const file: File | null = data.get('file') as unknown as File;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded.' }, { status: 400 });
    }

    const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ success: false, error: 'File exceeds 20 MB size limit.' }, { status: 400 });
    }

    const preserveFormat =
      String(data.get('preserveFormat') || '').toLowerCase() === 'true';

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Generate safe unique filename, blocking SVG (XSS risk) while allowing all standard raster image formats
    const timestamp = Date.now();
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const rawExt = path.extname(file.name || '').toLowerCase();
    const mimeType = (file.type || '').toLowerCase();
    if (rawExt === '.svg' || mimeType === 'image/svg+xml') {
      return NextResponse.json({ success: false, error: 'SVG images are not allowed.' }, { status: 400 });
    }
    const allowedExts = [
      '.jpg', '.jpeg', '.png', '.webp', '.gif',
      '.avif', '.jfif', '.bmp', '.tiff', '.tif', '.heic', '.heif', '.ico',
    ];
    if (rawExt && !allowedExts.includes(rawExt) && !mimeType.startsWith('image/')) {
      return NextResponse.json({ success: false, error: 'Unsupported image format.' }, { status: 400 });
    }
    const ext = allowedExts.includes(rawExt) ? rawExt : '.webp';
    const filename = `upload_${timestamp}_${cleanName}${ext}`;

    const b2KeyId = process.env.B2_KEY_ID;
    const b2AppKey = process.env.B2_APPLICATION_KEY;
    const b2Bucket = process.env.B2_BUCKET_NAME;
    const b2Endpoint = process.env.B2_ENDPOINT;
    const b2Region = process.env.B2_REGION || 'us-east-005';

    if (b2KeyId && b2AppKey && b2Bucket && b2Endpoint) {
      try {
        const s3 = new S3Client({
          region: b2Region,
          endpoint: `https://${b2Endpoint}`,
          credentials: {
            accessKeyId: b2KeyId,
            secretAccessKey: b2AppKey,
          },
          forcePathStyle: true,
        });

        const objectKey = `uploads/${filename}`;
        await s3.send(
          new PutObjectCommand({
            Bucket: b2Bucket,
            Key: objectKey,
            Body: buffer,
            ContentType: file.type || 'image/webp',
          })
        );

        const b2Url = `https://${b2Bucket}.${b2Endpoint}/${objectKey}`;
        return NextResponse.json({
          success: true,
          url: b2Url,
          message: 'Photo uploaded to Backblaze B2 successfully.',
        });
      } catch (b2Error) {
        console.error('Backblaze B2 upload failed, falling back to local:', b2Error);
      }
    }

    // Fallback: Save to frontend public uploads
    const frontendUploadDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(frontendUploadDir)) {
      fs.mkdirSync(frontendUploadDir, { recursive: true });
    }
    const frontendFilePath = path.join(frontendUploadDir, filename);
    await writeFile(frontendFilePath, buffer);

    const publicUrl = `/uploads/${filename}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      message: 'Photo uploaded successfully.',
    });
  } catch (error: any) {
    console.error('Error handling upload:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'File upload failed.' },
      { status: 500 }
    );
  }
}
