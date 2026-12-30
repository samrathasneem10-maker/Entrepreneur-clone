import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import { SITE_NAME, getSiteUrl } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: `Site Map | ${SITE_NAME}`,
  description: `A complete guide to sections, coverage, and services across ${SITE_NAME}.`,
  alternates: { canonical: `${getSiteUrl()}/sitemap` },
};

const SITEMAP_SECTIONS = [
  {
    title: 'News & Breaking',
    links: [
      { label: 'Breaking News', href: '/topic/breaking-news' },
      { label: 'Latest News', href: '/latest' },
      { label: 'Global Business', href: '/topic/global-business' },
      { label: 'Corporate News', href: '/topic/corporate-news' },
      { label: 'Business & Legal Affairs', href: '/topic/business-legal-affairs' },
      { label: 'Economy & Policy', href: '/topic/economy-policy' },
    ],
  },
  {
    title: 'Business & Startups',
    links: [
      { label: 'Startups & Entrepreneurship', href: '/topic/startups-entrepreneurship' },
      { label: 'Retail & E-commerce', href: '/topic/retail-ecommerce' },
      { label: 'Marketing & Branding', href: '/topic/marketing-branding' },
      { label: 'Research & Insights', href: '/topic/research-insights' },
      { label: 'Start an LLC', href: '/start-llc' },
    ],
  },
  {
    title: 'Finance & Markets',
    links: [
      { label: 'Markets & Investing', href: '/topic/markets-investing' },
      { label: 'Banking & Finance', href: '/topic/banking-finance' },
      { label: 'Real Estate & Property', href: '/topic/real-estate-property' },
      { label: 'Energy & Commodities', href: '/topic/energy-commodities' },
    ],
  },
  {
    title: 'Tech & Leadership',
    links: [
      { label: 'Technology & Super Intelligence', href: '/topic/technology-ai' },
      { label: 'Leadership', href: '/leadership' },
      { label: 'Interviews & Opinions', href: '/topic/interviews-opinions' },
      { label: 'Sustainability & ESG', href: '/topic/sustainability-esg' },
      { label: 'Luxury & Lifestyle', href: '/topic/luxury-lifestyle' },
    ],
  },
  {
    title: 'Popular Topics',
    links: [
      { label: 'Artificial Intelligence', href: '/topic/technology-ai' },
      { label: 'Stock Market', href: '/topic/markets-investing' },
      { label: 'Corporate Earnings', href: '/topic/corporate-news' },
      { label: 'Clean Energy', href: '/topic/sustainability-esg' },
      { label: 'Brand Strategy', href: '/topic/marketing-branding' },
    ],
  },
  {
    title: 'More',
    links: [
      { label: 'About Us', href: '/about' },
      { label: 'Newsletters', href: '/newsletters' },
      { label: 'Subscribe', href: '/subscribe' },
      { label: 'Advertise', href: '/advertise' },
      { label: 'Contact Us', href: '/contact-us' },
      { label: 'Terms of Use', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Cookie Policy', href: '/cookies' },
      { label: 'Accessibility', href: '/accessibility' },
    ],
  },
  {
    title: 'My Account',
    links: [
      { label: 'Reader Dashboard', href: '/dashboard/reader' },
      { label: 'Saved Stories', href: '/dashboard/reader?tab=saved' },
      { label: 'Writer Dashboard', href: '/writer/dashboard' },
      { label: 'Search', href: '/search' },
    ],
  },
  {
    title: 'Feeds & Indexing',
    links: [
      { label: 'XML Sitemap', href: '/sitemap.xml' },
      { label: 'Google News Sitemap', href: '/news-sitemap.xml' },
      { label: 'RSS 2.0 Feed', href: '/rss.xml' },
    ],
  },
];

export default function HtmlSitemapPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 font-sans antialiased">
      <Header />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Page Heading */}
        <div className="border-b-2 border-[#020618] pb-4 mb-10">
          <h1 className="font-serif font-bold text-3xl sm:text-4xl text-[#020618] tracking-tight m-0">
            Site map
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 mt-1.5 m-0">
            A complete guide to sections, coverage, and services across {SITE_NAME}.
          </p>
        </div>

        {/* 4-Column Sitemap Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-10 gap-y-12">
          {SITEMAP_SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="font-serif font-bold text-base sm:text-lg text-[#020618] pb-2 mb-3 border-b border-slate-200 m-0">
                {section.title}
              </h2>
              <ul className="space-y-2 m-0 p-0 list-none">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-xs text-slate-600 hover:text-[#c61830] hover:underline transition-colors no-underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
