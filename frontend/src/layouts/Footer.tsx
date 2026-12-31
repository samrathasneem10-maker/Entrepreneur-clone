'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Globe, Rss } from 'lucide-react';
import { MAIN_CATEGORIES } from '@/data/categoriesData';

const FooterDivider: React.FC = () => (
  <div className="w-full h-px bg-white/10" aria-hidden="true" />
);

export const Footer: React.FC = () => {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [subscribeFeedback, setSubscribeFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setSubscribeFeedback(null);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 || data?.alreadySubscribed) {
        setSubscribeFeedback({ text: data?.error || 'You already signed up!', isError: true });
        setTimeout(() => setSubscribeFeedback(null), 4000);
        return;
      }
      if (res.ok && data?.success) {
        setSubscribed(true);
        setSubscribeFeedback({ text: 'Subscribed successfully!' });
        setTimeout(() => {
          setSubscribed(false);
          setSubscribeFeedback(null);
        }, 4000);
        setEmail('');
      } else {
        setSubscribeFeedback({ text: data?.error || 'Failed to subscribe.', isError: true });
      }
    } catch {
      setSubscribeFeedback({ text: 'Network error. Please try again.', isError: true });
    }
  };

  const directoryColumns = [
    {
      title: 'Coverage & Sections',
      links: [
        { label: 'Latest News', href: '/latest' },
        { label: 'Breaking News', href: '/topic/breaking-news' },
        { label: 'Markets & Investing', href: '/topic/markets-investing' },
        { label: 'Economy & Policy', href: '/topic/economy-policy' },
        { label: 'Technology & Super Intelligence', href: '/topic/technology-ai' },
        { label: 'Research & Insights', href: '/topic/research-insights' },
      ],
    },
    {
      title: 'Business & Leadership',
      links: [
        { label: 'Leadership', href: '/leadership' },
        { label: 'Startups & Entrepreneurship', href: '/topic/startups-entrepreneurship' },
        { label: 'Company Profiles', href: '/topic/company-profiles' },
        { label: 'Interviews & Opinions', href: '/topic/interviews-opinions' },
        { label: 'Industry & Manufacturing', href: '/topic/industry-manufacturing' },
        { label: 'Start Your LLC', href: '/start-llc' },
      ],
    },
    {
      title: 'Company & Services',
      links: [
        { label: 'About Us', href: '/about' },
        { label: 'Newsletters', href: '/newsletters' },
        { label: 'Subscribe', href: '/subscribe' },
        { label: 'Advertise with Us', href: '/advertise' },
        { label: 'Contact Us', href: '/contact-us' },
        { label: 'Authors & Contributors', href: '/author' },
      ],
    },
    {
      title: 'Legal & Feeds',
      links: [
        { label: 'Terms of Use', href: '/terms' },
        { label: 'Privacy Policy', href: '/privacy' },
        { label: 'Cookie Policy', href: '/cookies' },
        { label: 'Accessibility', href: '/accessibility' },
        { label: 'Site Map', href: '/sitemap' },
        { label: 'RSS Feed', href: '/rss.xml' },
      ],
    },
  ];

  const editions = [
    { label: 'United States', href: '/edition/united-states' },
    { label: 'Spanish', href: '/edition/spanish' },
    { label: 'Georgia', href: '/edition/georgia' },
    { label: 'India', href: '/edition/india' },
    { label: 'Asia Pacific', href: '/edition/asia-pacific' },
    { label: 'Middle East', href: '/edition/middle-east' },
    { label: 'United Kingdom', href: '/edition/united-kingdom' },
    { label: 'Europe', href: '/edition/europe' },
  ];

  const socialIconClass =
    'w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 text-slate-300 hover:bg-[#c61830] hover:border-[#c61830] hover:text-white flex items-center justify-center transition-colors';

  return (
    <footer className="bg-[#07090e] text-white font-sans w-full border-t-2 border-[#c61830]">
      <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">

        {/* TOP SECTION: Brand Identity + Newsletter Subscription */}
        <div className="py-7 sm:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-12">
          <div className="space-y-3 max-w-[540px]">
            <Link href="/" className="inline-flex items-center gap-3 group no-underline select-none" aria-label="United States Today">
              <span className="w-8 h-8 border-[3px] border-[#c61830] inline-block shrink-0" />
              <span className="text-[19px] sm:text-[21px] font-bold tracking-tight text-white leading-none">
                United States Today
              </span>
            </Link>
            <p className="text-slate-300 font-normal text-[13px] sm:text-sm leading-relaxed m-0">
              Get our morning briefing Monday through Saturday with the day&apos;s top market intelligence, enterprise reporting, and executive leadership analysis.
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 w-full lg:w-auto shrink-0">
            <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (subscribeFeedback) setSubscribeFeedback(null);
                }}
                placeholder="Enter your email address"
                aria-label="Email address for morning briefing"
                required
                className="bg-[#111622] text-white placeholder:text-slate-400 border border-white/15 px-4 h-10 rounded-none text-[13px] font-normal w-full sm:w-[270px] md:w-[300px] focus:outline-none focus:border-[#c61830] focus:ring-1 focus:ring-[#c61830] transition-colors"
              />
              <button
                type="submit"
                className="bg-[#c61830] hover:bg-[#a31326] text-white font-semibold text-[13px] px-6 h-10 rounded-none transition-colors cursor-pointer whitespace-nowrap"
              >
                {subscribed ? 'Subscribed!' : 'Subscribe'}
              </button>
            </form>
            {subscribeFeedback && (
              <p className={`text-xs font-normal m-0 ${subscribeFeedback.isError ? 'text-amber-400' : 'text-emerald-400'}`}>
                {subscribeFeedback.text}
              </p>
            )}
          </div>
        </div>

        <FooterDivider />

        {/* BROWSE CATEGORIES BAR */}
        <div className="py-5 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Explore Coverage
            </span>
            <span className="text-[11px] font-normal text-slate-500">
              20 Sections · 153 Topics
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {MAIN_CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                href={`/topic/${cat.slug}`}
                className="text-xs font-normal text-slate-300 hover:text-white bg-white/[0.04] hover:bg-[#c61830] px-3 py-1.5 rounded-none border border-white/10 hover:border-[#c61830] transition-colors no-underline"
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>

        <FooterDivider />

        {/* DIRECTORY COLUMNS */}
        <div className="py-7 sm:py-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 text-left">
          {directoryColumns.map((col) => (
            <div key={col.title} className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 pb-2 border-b border-white/10 m-0">
                {col.title}
              </h3>
              <ul className="space-y-2.5 m-0 p-0 list-none">
                {col.links.map((item) => (
                  <li key={item.href + item.label} className="m-0 p-0">
                    <Link
                      href={item.href}
                      className="text-[13px] font-normal text-slate-300 hover:text-white hover:underline underline-offset-4 decoration-[#c61830] leading-normal transition-colors no-underline inline-block"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <FooterDivider />

        {/* SOCIAL, COPYRIGHT & MISSION ROW */}
        <div className="py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          {/* Social Icons */}
          <div className="flex items-center gap-2.5">
            <a href="https://facebook.com/unitedstatestoday" target="_blank" rel="noopener noreferrer" className={socialIconClass} aria-label="Facebook">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.625c-.204.347-.282.808-.282 1.626v1.425h3.692l-.571 3.667h-3.121v7.98H9.101z"/></svg>
            </a>
            <a href="https://x.com/unitedstatestoday" target="_blank" rel="noopener noreferrer" className={socialIconClass} aria-label="X (Twitter)">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            </a>
            <a href="https://linkedin.com/company/united-states-today" target="_blank" rel="noopener noreferrer" className={socialIconClass} aria-label="LinkedIn">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9h2.79v8.37H6.46v-8.37M7.86 6.55a1.62 1.62 0 1 0 0 3.24 1.62 1.62 0 0 0 0-3.24z"/></svg>
            </a>
            <a href="https://youtube.com/@unitedstatestoday" target="_blank" rel="noopener noreferrer" className={socialIconClass} aria-label="YouTube">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
            </a>
            <a href="https://instagram.com/unitedstatestoday" target="_blank" rel="noopener noreferrer" className={socialIconClass} aria-label="Instagram">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
            </a>
            <a href="https://tiktok.com/@unitedstatestoday" target="_blank" rel="noopener noreferrer" className={socialIconClass} aria-label="TikTok">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.29-2.61.74-5.23 2.74-6.89 1.42-1.18 3.26-1.78 5.1-1.68v4.03c-1.13-.07-2.27.32-3.08 1.09-.94.88-1.33 2.23-1.04 3.49.27 1.18 1.19 2.14 2.37 2.45 1.34.36 2.82.02 3.84-.87 1.02-.88 1.48-2.24 1.44-3.57.02-3.64.01-7.28.01-10.92z"/></svg>
            </a>
            <Link href="/rss.xml" className={socialIconClass} aria-label="RSS Feed">
              <Rss className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="text-left md:text-right space-y-1">
            <p className="text-slate-300 text-xs font-normal m-0">
              Independent American business journalism — trusted reporting across markets, leadership, and enterprise.
            </p>
            <p className="text-slate-500 text-[11px] font-normal m-0">
              Copyright © 2026 United States Today Media, LLC. All rights reserved. United States Today® is a registered trademark of United States Today Media, LLC.
            </p>
          </div>
        </div>

        <FooterDivider />

        {/* BOTTOM SECTION: International Editions */}
        <div className="py-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs font-normal text-slate-300">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mr-1">
            <Globe className="w-3.5 h-3.5" />
            <span>Editions</span>
          </span>
          {editions.map((edition, idx) => (
            <React.Fragment key={edition.label}>
              <Link
                href={edition.href}
                className="text-slate-300 hover:text-white transition-colors whitespace-nowrap no-underline"
              >
                {edition.label}
              </Link>
              {idx < editions.length - 1 && (
                <span className="text-white/15 select-none" aria-hidden="true">·</span>
              )}
            </React.Fragment>
          ))}
        </div>

      </div>
    </footer>
  );
};
