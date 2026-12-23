import type { Metadata } from 'next';
import React from 'react';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `Accessibility Statement | ${SITE_NAME}`,
  description: `Accessibility commitment, WCAG 2.2 Level AA approach, and feedback contact for ${SITE_NAME}.`,
  alternates: { canonical: `${getSiteUrl()}/accessibility` },
};

export default function AccessibilityLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
