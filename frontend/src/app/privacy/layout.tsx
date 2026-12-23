import type { Metadata } from 'next';
import React from 'react';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `Privacy Policy | ${SITE_NAME}`,
  description: `How ${SITE_NAME} collects, uses, stores, and protects your personal information.`,
  alternates: { canonical: `${getSiteUrl()}/privacy` },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
