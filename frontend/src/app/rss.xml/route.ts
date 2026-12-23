import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';
import { truncateAtWordBoundary } from '@/lib/seoUtils';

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
      "SELECT id, slug, title, meta_description, excerpt, published_at, created_at FROM articles WHERE LOWER(status) = 'published' ORDER BY COALESCE(published_at, created_at) DESC, id DESC LIMIT 40"
    );
  } catch {
    rows = [];
  }

  const itemsXml = (Array.isArray(rows) ? rows : [])
    .filter((r) => r.title && (r.slug || r.id))
    .map((r) => {
      const link = `${siteUrl}/article/${r.slug || r.id}`;
      const desc = truncateAtWordBoundary(r.meta_description || r.excerpt || r.title, 158);
      const pubDate = (r.published_at ? new Date(r.published_at) : r.created_at ? new Date(r.created_at) : new Date()).toUTCString();
      return `    <item>
      <title>${escapeXml(String(r.title))}</title>
      <link>${escapeXml(link)}</link>
      <description>${escapeXml(desc)}</description>
      <pubDate>${pubDate}</pubDate>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
    </item>`;
    })
    .join('\n');

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>Latest U.S. and global business news, markets, economy, technology, and leadership from ${escapeXml(SITE_NAME)}.</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(`${siteUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(rssXml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
