import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/siteConfig';
import { query } from '@/lib/db';
import { MAIN_CATEGORIES_20 } from '@/data/categoriesData';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
    { url: `${siteUrl}/latest`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${siteUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/leadership`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/newsletters`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${siteUrl}/advertise`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${siteUrl}/contact-us`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${siteUrl}/cookies`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${siteUrl}/accessibility`, lastModified: now, changeFrequency: 'yearly', priority: 0.4 },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = MAIN_CATEGORIES_20.map((cat) => ({
    url: `${siteUrl}/topic/${cat.slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  let articleRoutes: MetadataRoute.Sitemap = [];
  let authorRoutes: MetadataRoute.Sitemap = [];

  try {
    const articles = await query<any[]>(
      "SELECT id, slug, published_at, created_at FROM articles WHERE LOWER(status) = 'published' ORDER BY id DESC LIMIT 500"
    );
    if (Array.isArray(articles)) {
      articleRoutes = articles
        .filter((a) => a.slug || a.id)
        .map((a) => ({
          url: `${siteUrl}/article/${a.slug || a.id}`,
          lastModified: a.published_at ? new Date(a.published_at) : a.created_at ? new Date(a.created_at) : now,
          changeFrequency: 'weekly' as const,
          priority: 0.85,
        }));
    }
  } catch {}

  try {
    const users = await query<any[]>(
      "SELECT name FROM users WHERE LOWER(role) IN ('writer', 'writter', 'contributor', 'admin') AND name IS NOT NULL"
    );
    if (Array.isArray(users)) {
      const seen = new Set<string>();
      for (const u of users) {
        const slug = String(u.name || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        if (slug && !seen.has(slug)) {
          seen.add(slug);
          authorRoutes.push({
            url: `${siteUrl}/author/${slug}`,
            lastModified: now,
            changeFrequency: 'weekly',
            priority: 0.6,
          });
        }
      }
    }
  } catch {}

  return [...staticRoutes, ...categoryRoutes, ...articleRoutes, ...authorRoutes];
}
