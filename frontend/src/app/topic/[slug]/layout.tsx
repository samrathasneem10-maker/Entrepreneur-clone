import type { Metadata } from 'next';
import React from 'react';
import { MAIN_CATEGORIES_20 } from '@/data/categoriesData';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const siteUrl = getSiteUrl();
  const matched = MAIN_CATEGORIES_20.find((c) => c.slug.toLowerCase() === slug.toLowerCase());
  const categoryName =
    matched?.name ||
    slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  const canonicalUrl = `${siteUrl}/topic/${slug}`;
  const title = `${categoryName} News & Analysis | ${SITE_NAME}`;
  const description = `Latest ${categoryName} news, expert insights, and breaking coverage from ${SITE_NAME}.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default function TopicLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
