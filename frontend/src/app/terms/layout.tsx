import type { Metadata } from 'next';
import React from 'react';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `Terms of Use | ${SITE_NAME}`,
  description: `Terms and Conditions governing website use, reader accounts, and contributor publishing on ${SITE_NAME}.`,
  alternates: { canonical: `${getSiteUrl()}/terms` },
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
