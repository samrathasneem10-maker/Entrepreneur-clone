import type { Metadata } from 'next';
import React from 'react';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `Cookie Policy | ${SITE_NAME}`,
  description: `Cookie Policy explaining how ${SITE_NAME} uses cookies, session tokens, and similar technologies.`,
  alternates: { canonical: `${getSiteUrl()}/cookies` },
};

export default function CookiesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
