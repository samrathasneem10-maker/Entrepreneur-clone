import type { Metadata } from 'next';
import React from 'react';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const siteUrl = getSiteUrl();
  const authorName = slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  const canonicalUrl = `${siteUrl}/author/${slug}`;
  const title = `${authorName} — Author Profile | ${SITE_NAME}`;
  const description = `Read articles, news coverage, and insights by ${authorName} on ${SITE_NAME}.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: 'profile',
    },
  };
}

export default function AuthorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
