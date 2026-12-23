import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const siteUrl = getSiteUrl();
  let rows: any[] = [];

  try {
    rows = await query<any[]>(
      "SELECT id, slug, title, published_at, created_at FROM articles WHERE LOWER(status) = 'published' AND COALESCE(published_at, created_at) >= DATE_SUB(NOW(), INTERVAL 48 HOUR) ORDER BY COALESCE(published_at, created_at) DESC, id DESC LIMIT 100"
    );
  } catch {
    rows = [];
  }

  const itemsXml = (Array.isArray(rows) ? rows : [])
    .filter((r) => r.title && (r.slug || r.id))
    .map((r) => {
      const loc = `${siteUrl}/article/${r.slug || r.id}`;
      const pubDate = (r.published_at ? new Date(r.published_at) : r.created_at ? new Date(r.created_at) : new Date()).toISOString();
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE_NAME)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${pubDate}</news:publication_date>
      <news:title>${escapeXml(String(r.title))}</news:title>
    </news:news>
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${itemsXml}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
