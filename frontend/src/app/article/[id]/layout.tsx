import type { Metadata } from 'next';
import React from 'react';
import { query } from '@/lib/db';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';
import { truncateAtWordBoundary } from '@/lib/seoUtils';

function slugifyCategory(cat: string): string {
  return String(cat || 'news')
    .toLowerCase()
    .trim()
    .replace(/&/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function findArticleForSeo(idOrSlug: string) {
  try {
    const cleanId = decodeURIComponent(idOrSlug || '').trim();
    if (!cleanId || cleanId === 'preview') return null;

    const numericId = /^\d+$/.test(cleanId) ? Number(cleanId) : null;
    const rows = numericId
      ? await query<any[]>(
          'SELECT id, slug, title, excerpt, meta_description, focus_keyword, tags, image_url, author_name, category_name, published_at, created_at FROM articles WHERE id = ? OR slug = ? LIMIT 1',
          [numericId, cleanId]
        )
      : await query<any[]>(
          'SELECT id, slug, title, excerpt, meta_description, focus_keyword, tags, image_url, author_name, category_name, published_at, created_at FROM articles WHERE slug = ? LIMIT 1',
          [cleanId]
        );

    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const siteUrl = getSiteUrl();
  const row = await findArticleForSeo(id);

  if (!row) {
    return {
      title: `${SITE_NAME} | News & Analysis`,
      alternates: { canonical: `${siteUrl}/article/${id}` },
    };
  }

  const canonicalSlug = row.slug || String(row.id);
  const canonicalUrl = `${siteUrl}/article/${canonicalSlug}`;
  const title = `${row.title} | ${SITE_NAME}`;
  const description = truncateAtWordBoundary(row.meta_description || row.excerpt || `Read ${row.title} on ${SITE_NAME}.`, 158);
  const keywords = [row.focus_keyword, row.category_name, SITE_NAME].filter(Boolean) as string[];
  const imageUrl = row.image_url && String(row.image_url).startsWith('http')
    ? row.image_url
    : row.image_url
    ? `${siteUrl}${row.image_url.startsWith('/') ? '' : '/'}${row.image_url}`
    : `${siteUrl}/Thumbail.jpg`;
  const publishedTime = row.published_at
    ? new Date(row.published_at).toISOString()
    : row.created_at
    ? new Date(row.created_at).toISOString()
    : undefined;

  return {
    title,
    description,
    keywords,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: row.title,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: 'article',
      publishedTime,
      authors: row.author_name ? [row.author_name] : undefined,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: row.title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: row.title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ArticleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const siteUrl = getSiteUrl();
  const row = await findArticleForSeo(id);

  const canonicalSlug = row ? row.slug || String(row.id) : id;
  const categoryName = row?.category_name || 'News';
  const categorySlug = slugifyCategory(categoryName);

  const jsonLd = row
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'NewsArticle',
          headline: row.title,
          description: truncateAtWordBoundary(row.meta_description || row.excerpt || row.title, 158),
          image: row.image_url ? [row.image_url] : [`${siteUrl}/Thumbail.jpg`],
          datePublished: row.published_at
            ? new Date(row.published_at).toISOString()
            : row.created_at
            ? new Date(row.created_at).toISOString()
            : undefined,
          author: {
            '@type': 'Person',
            name: row.author_name || `${SITE_NAME} Staff`,
          },
          publisher: {
            '@type': 'NewsMediaOrganization',
            name: SITE_NAME,
            logo: {
              '@type': 'ImageObject',
              url: `${siteUrl}/logo.png`,
            },
          },
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': `${siteUrl}/article/${canonicalSlug}`,
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: siteUrl,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: categoryName,
              item: `${siteUrl}/topic/${categorySlug}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: row.title,
              item: `${siteUrl}/article/${canonicalSlug}`,
            },
          ],
        },
      ]
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
