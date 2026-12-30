'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MAIN_CATEGORIES, MainCategory } from '@/data/categoriesData';
import { ALL_ARTICLES, Article, getArticleUrl } from '@/data/newsData';

interface ArticleCategoryShowcaseSectionProps {
  currentCategory?: string;
  currentArticleId?: string | number;
  currentArticleSlug?: string;
}

function normalizeText(val: string): string {
  return String(val || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function resolveCategoryContext(rawCategory?: string): {
  mode: 'subcategories' | 'main';
  mainCategory: MainCategory;
  sectionTitle: string;
  seeAllHref: string;
} {
  const norm = normalizeText(rawCategory || '');
  const slugified = String(rawCategory || '').toLowerCase().trim().replace(/\s+/g, '-');

  // 1. Check if current article belongs to a Main Category -> show Subcategory Latest News
  const matchedMain = MAIN_CATEGORIES.find((m) => {
    if (normalizeText(m.name) === norm || m.slug.toLowerCase() === slugified) return true;
    if (m.aliases?.some((a) => normalizeText(a) === norm || a.toLowerCase() === slugified)) return true;
    return false;
  });

  if (matchedMain) {
    return {
      mode: 'subcategories',
      mainCategory: matchedMain,
      sectionTitle: `${matchedMain.name} Subcategories`,
      seeAllHref: `/topic/${matchedMain.slug}`,
    };
  }

  // 2. Check if current article belongs to a Subcategory -> show Parent Main Category Latest News
  for (const m of MAIN_CATEGORIES) {
    const matchedSub = m.subcategories.find(
      (s) => normalizeText(s.name) === norm || s.slug.toLowerCase() === slugified
    );
    if (matchedSub) {
      return {
        mode: 'main',
        mainCategory: m,
        sectionTitle: m.name,
        seeAllHref: `/topic/${m.slug}`,
      };
    }
  }

  // 3. Fallback
  const fallbackMain = MAIN_CATEGORIES[0];
  return {
    mode: 'subcategories',
    mainCategory: fallbackMain,
    sectionTitle: `${fallbackMain.name} Subcategories`,
    seeAllHref: `/topic/${fallbackMain.slug}`,
  };
}

function formatShortDate(raw: string): string {
  if (!raw) return 'Recent';
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime()) && raw.includes('T')) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return raw;
}

export const ArticleCategoryShowcaseSection: React.FC<ArticleCategoryShowcaseSectionProps> = ({
  currentCategory,
  currentArticleId,
  currentArticleSlug,
}) => {
  const context = useMemo(() => resolveCategoryContext(currentCategory), [currentCategory]);
  const [items, setItems] = useState<Article[]>(() => ALL_ARTICLES.slice(0, 7));

  useEffect(() => {
    let cancelled = false;
    fetch('/api/articles?status=published&limit=200')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.success || !Array.isArray(data.data)) return;

        const subSet = new Set(
          context.mainCategory.subcategories.flatMap((s) => [
            normalizeText(s.name),
            s.slug.toLowerCase(),
          ])
        );
        const mainSet = new Set([
          normalizeText(context.mainCategory.name),
          context.mainCategory.slug.toLowerCase(),
          ...(context.mainCategory.aliases || []).map((a) => normalizeText(a)),
        ]);

        const publishedDb: any[] = data.data.filter((a: any) => {
          if (a.status && a.status !== 'published') return false;
          if (currentArticleSlug && a.slug && a.slug === currentArticleSlug) return false;
          if (currentArticleId && (String(a.id) === String(currentArticleId) || String(a.dbId) === String(currentArticleId))) {
            return false;
          }
          return true;
        });

        const toArticle = (a: any): Article => ({
          id: a.slug || String(a.dbId || a.id),
          slug: a.slug,
          title: a.title || '',
          category: a.category || a.category_name || context.mainCategory.name,
          excerpt: a.excerpt || a.cardSummary || '',
          author: {
            name: (typeof a.author === 'object' ? a.author?.name : a.author) || a.authorName || 'Editorial Desk',
            avatar: (typeof a.author === 'object' ? a.author?.avatar : null) || a.authorAvatar || '',
            title: (typeof a.author === 'object' ? a.author?.title : null) || 'Correspondent',
          },
          date: formatShortDate(a.publishedAt || a.date || ''),
          readTime: a.readTime || '5 min read',
          imageUrl: a.imageUrl || a.image || '/images/topic-hero-leaders.jpg',
        });

        const primaryMatches: Article[] = [];
        const secondaryMatches: Article[] = [];

        for (const raw of publishedDb) {
          const catNorm = normalizeText(raw.category || raw.category_name || '');
          const rawSubs: string[] = Array.isArray(raw.subCategories)
            ? raw.subCategories
            : Array.isArray(raw.sub_categories)
            ? raw.sub_categories
            : [];
          const subNorms = rawSubs.map((s) => normalizeText(s));

          const matchesSub = subSet.has(catNorm) || subNorms.some((s) => subSet.has(s));
          const matchesMain = mainSet.has(catNorm);

          if (context.mode === 'subcategories') {
            if (matchesSub) primaryMatches.push(toArticle(raw));
            else if (matchesMain) secondaryMatches.push(toArticle(raw));
          } else {
            if (matchesMain) primaryMatches.push(toArticle(raw));
            else if (matchesSub) secondaryMatches.push(toArticle(raw));
          }
        }

        const combined: Article[] = [];
        const seen = new Set<string>();
        for (const art of [...primaryMatches, ...secondaryMatches, ...publishedDb.map(toArticle), ...ALL_ARTICLES]) {
          const key = String(art.slug || art.id);
          if (!seen.has(key) && key !== String(currentArticleSlug || '') && key !== String(currentArticleId || '')) {
            seen.add(key);
            combined.push(art);
          }
          if (combined.length >= 7) break;
        }

        if (combined.length > 0) {
          setItems(combined.slice(0, 7));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [context, currentArticleId, currentArticleSlug]);

  if (items.length === 0) return null;

  const lead = items[0];
  const middle = items.slice(1, 3);
  const right = items.slice(3, 7);

  return (
    <section className="mt-14 pt-8 border-t border-slate-200 bg-white w-full">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-4 sm:mb-5">
        <h2 className="text-[19px] md:text-3xl font-bold text-slate-900 tracking-tight m-0 flex items-center">
          <Link
            href={context.seeAllHref}
            className="hover:text-[#c61830] transition-colors no-underline"
          >
            {context.sectionTitle}
          </Link>
        </h2>
        <Link
          href={context.seeAllHref}
          className="inline-flex items-center gap-2 group text-xs sm:text-sm font-bold tracking-wider uppercase text-slate-800 hover:text-[#c61830] transition-colors no-underline"
        >
          <span>SEE ALL</span>
          <span className="w-5 h-5 sm:w-6 sm:h-6 bg-[#c61830] group-hover:bg-[#a51226] text-white flex items-center justify-center rounded-none transition-colors shadow-sm">
            <svg
              className="w-3 h-3 sm:w-3.5 sm:h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </span>
        </Link>
      </div>

      {/* 3-Column Composite Grid matching Energy & Commodities Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.38fr_1.34fr_1.08fr] gap-4 sm:gap-5 xl:gap-6 items-stretch w-full">
        {/* Left Column: Big Lead Story */}
        <div className="flex flex-col justify-between h-full">
          <article className="group flex flex-col justify-between h-full">
            <Link
              href={getArticleUrl(lead)}
              className="flex flex-col justify-between h-full no-underline text-inherit cursor-pointer"
            >
              <div className="flex flex-col">
                <figure className="relative w-full aspect-[16/10] overflow-hidden rounded-none mb-3.5 border-0 bg-slate-100 flex-shrink-0 m-0">
                  <img
                    src={lead.imageUrl}
                    alt={lead.title}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-103 transition-transform duration-500 rounded-none"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/images/topic-hero-leaders.jpg';
                    }}
                  />
                </figure>

                <span className="text-[11px] font-bold uppercase tracking-wider text-[#c61830] mb-1.5 block">
                  {lead.category}
                </span>

                <h3 className="text-[17px] sm:text-[18px] lg:text-[18.5px] xl:text-[19.5px] font-bold text-slate-900 leading-[1.24] tracking-tight mb-2 group-hover:underline decoration-slate-900 decoration-1 underline-offset-2 transition-all">
                  {lead.title}
                </h3>

                {lead.excerpt && (
                  <p className="text-[11.5px] sm:text-[12px] lg:text-[12.5px] text-slate-600 leading-[1.42] mb-3 line-clamp-3">
                    {lead.excerpt}
                  </p>
                )}
              </div>

              <div className="mt-auto pt-2 text-xs text-slate-500 flex items-center gap-2">
                <span>{lead.date}</span>
                <span className="text-slate-300">•</span>
                <span>{lead.readTime}</span>
              </div>
            </Link>
          </article>
        </div>

        {/* Middle Column: Two Stacked Stories with Large Images on Right */}
        <div className="flex flex-col justify-between h-full gap-4 sm:gap-5">
          {middle.map((item) => (
            <article key={item.id} className="group flex-1 flex flex-col justify-between">
              <Link
                href={getArticleUrl(item)}
                className="flex flex-row-reverse gap-3.5 sm:gap-4 items-stretch h-full no-underline text-inherit cursor-pointer"
              >
                <figure className="relative w-[48%] sm:w-[50%] min-h-[140px] h-full rounded-none overflow-hidden flex-shrink-0 border-0 bg-slate-100 m-0">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-104 transition-transform duration-300 rounded-none"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/images/topic-hero-leaders.jpg';
                    }}
                  />
                </figure>

                <div className="flex-1 min-w-0 flex flex-col justify-between py-0">
                  <div>
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#c61830] mb-1 block truncate">
                      {item.category}
                    </span>
                    <h3 className="text-[13.5px] sm:text-[14.5px] xl:text-[15.5px] font-bold text-slate-900 leading-[1.26] tracking-tight mb-1.5 group-hover:underline underline-offset-2 transition-all line-clamp-3">
                      {item.title}
                    </h3>
                    {item.excerpt && (
                      <p className="text-[11px] sm:text-[11.5px] text-slate-600 leading-[1.4] mb-1.5 line-clamp-3">
                        {item.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto text-[10.5px] sm:text-[11px] text-slate-500 pt-1">
                    <span>{item.date}</span>
                    <span className="mx-1 text-slate-300">•</span>
                    <span>{item.readTime}</span>
                  </div>
                </div>
              </Link>
            </article>
          ))}
        </div>

        {/* Right Column: 4 Compact News Items */}
        <div className="flex flex-col justify-between h-full gap-3 sm:gap-3.5 xl:gap-4">
          {right.map((item) => (
            <article key={item.id} className="group flex items-stretch">
              <Link
                href={getArticleUrl(item)}
                className="flex items-stretch gap-3 sm:gap-3.5 w-full no-underline text-inherit cursor-pointer"
              >
                <figure className="relative w-[34%] sm:w-[36%] max-w-[125px] self-stretch min-h-[76px] flex-shrink-0 overflow-hidden rounded-none bg-slate-100 border-0 m-0">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 rounded-none"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/images/topic-hero-leaders.jpg';
                    }}
                  />
                </figure>

                <div className="flex-1 min-w-0 flex flex-col justify-between py-0">
                  <div>
                    <span className="text-[10px] sm:text-[10.5px] font-bold uppercase tracking-wider text-[#c61830] mb-0.5 block truncate">
                      {item.category}
                    </span>
                    <h4 className="text-[12px] sm:text-[12.5px] xl:text-[13px] font-bold text-slate-900 leading-[1.24] group-hover:underline underline-offset-2 transition-all line-clamp-2 m-0">
                      {item.title}
                    </h4>
                  </div>
                  <div className="text-[10px] sm:text-[10.5px] text-slate-500 mt-auto pt-1">
                    <span>{item.date}</span>
                    <span className="mx-1 text-slate-300">•</span>
                    <span>{item.readTime}</span>
                  </div>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
