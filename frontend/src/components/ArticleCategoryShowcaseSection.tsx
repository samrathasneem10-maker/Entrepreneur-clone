'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MAIN_CATEGORIES, MainCategory } from '@/data/categoriesData';
import { ALL_ARTICLES, Article, getArticleUrl, getTopicDataBySlug } from '@/data/newsData';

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

function findMainByTextOrSlug(val: string): MainCategory | undefined {
  const norm = normalizeText(val);
  const slugified = String(val || '').toLowerCase().trim().replace(/\s+/g, '-');
  return MAIN_CATEGORIES.find((m) => {
    if (normalizeText(m.name) === norm || m.slug.toLowerCase() === slugified) return true;
    if (m.aliases?.some((a) => normalizeText(a) === norm || a.toLowerCase() === slugified)) return true;
    return false;
  });
}

function findSubParentByTextOrSlug(val: string): MainCategory | undefined {
  const norm = normalizeText(val);
  const slugified = String(val || '').toLowerCase().trim().replace(/\s+/g, '-');
  for (const m of MAIN_CATEGORIES) {
    if (m.subcategories.some((s) => normalizeText(s.name) === norm || s.slug.toLowerCase() === slugified)) {
      return m;
    }
  }
  return undefined;
}

function resolveCategoryContext(
  rawCategory?: string,
  topicSlug?: string | null
): {
  mode: 'subcategories' | 'main';
  mainCategory: MainCategory;
  sectionTitle: string;
  seeAllHref: string;
} {
  // 1. If the user navigated here from a /topic/[slug] page, follow that exact category/subcategory context:
  //    - Subcategory page -> show its Parent Main Category's latest articles
  //    - Main Category page -> show its Subcategories' latest articles
  if (topicSlug) {
    const topicSubParent = findSubParentByTextOrSlug(topicSlug);
    if (topicSubParent) {
      return {
        mode: 'main',
        mainCategory: topicSubParent,
        sectionTitle: topicSubParent.name,
        seeAllHref: `/topic/${topicSubParent.slug}`,
      };
    }

    const topicAsMain = findMainByTextOrSlug(topicSlug);
    if (topicAsMain) {
      return {
        mode: 'subcategories',
        mainCategory: topicAsMain,
        sectionTitle: `${topicAsMain.name} Subcategories`,
        seeAllHref: `/topic/${topicAsMain.slug}`,
      };
    }
  }

  // 2. Fallback when opened directly (not from a /topic/[slug] page): resolve from article's own category
  if (rawCategory) {
    const directSubParent = findSubParentByTextOrSlug(rawCategory);
    if (directSubParent) {
      return {
        mode: 'main',
        mainCategory: directSubParent,
        sectionTitle: directSubParent.name,
        seeAllHref: `/topic/${directSubParent.slug}`,
      };
    }

    const articleMain = findMainByTextOrSlug(rawCategory);
    if (articleMain) {
      return {
        mode: 'subcategories',
        mainCategory: articleMain,
        sectionTitle: `${articleMain.name} Subcategories`,
        seeAllHref: `/topic/${articleMain.slug}`,
      };
    }
  }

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
  const [recentTopicSlug, setRecentTopicSlug] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('lastTopicContext');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.slug && Date.now() - Number(parsed.ts || 0) < 30 * 60 * 1000) {
          setRecentTopicSlug(String(parsed.slug));
        }
      }
    } catch {}
  }, [currentArticleSlug, currentArticleId]);

  const context = useMemo(
    () => resolveCategoryContext(currentCategory, recentTopicSlug),
    [currentCategory, recentTopicSlug]
  );

  const [items, setItems] = useState<Article[]>([]);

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

        const publishedDb: any[] = data.data
          .filter((a: any) => {
            if (a.status && a.status !== 'published') return false;
            if (currentArticleSlug && a.slug && a.slug === currentArticleSlug) return false;
            if (
              currentArticleId &&
              (String(a.id) === String(currentArticleId) || String(a.dbId) === String(currentArticleId))
            ) {
              return false;
            }
            return true;
          })
          .sort((a: any, b: any) => {
            const ta = new Date(a.publishedAt || a.createdAt || a.date || 0).getTime() || 0;
            const tb = new Date(b.publishedAt || b.createdAt || b.date || 0).getTime() || 0;
            return tb - ta;
          });

        const toArticle = (a: any, overrideSubLabel?: string): Article => ({
          id: a.slug || String(a.dbId || a.id),
          slug: a.slug,
          title: a.title || '',
          category: overrideSubLabel || a.category || a.category_name || context.mainCategory.name,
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
          const rawSubField = raw.subCategories ?? raw.sub_categories;
          let rawSubs: string[] = [];
          if (Array.isArray(rawSubField)) {
            rawSubs = rawSubField.map(String);
          } else if (typeof rawSubField === 'string' && rawSubField.trim()) {
            try {
              const parsed = JSON.parse(rawSubField);
              rawSubs = Array.isArray(parsed) ? parsed.map(String) : rawSubField.split(',');
            } catch {
              rawSubs = rawSubField.split(',');
            }
          }

          const matchedSubObj = context.mainCategory.subcategories.find(
            (s) =>
              normalizeText(s.name) === catNorm ||
              s.slug.toLowerCase() === String(raw.category || '').toLowerCase().trim() ||
              rawSubs.some(
                (rs) =>
                  normalizeText(rs) === normalizeText(s.name) ||
                  rs.toLowerCase().trim() === s.slug.toLowerCase()
              )
          );
          const matchesSub = Boolean(matchedSubObj);
          const matchesMain = mainSet.has(catNorm);

          if (context.mode === 'subcategories') {
            if (matchesSub && matchedSubObj) {
              primaryMatches.push(toArticle(raw, matchedSubObj.name));
            } else if (matchesMain) {
              secondaryMatches.push(toArticle(raw));
            }
          } else {
            if (matchesMain) {
              primaryMatches.push(toArticle(raw, context.mainCategory.name));
            } else if (matchesSub) {
              secondaryMatches.push(toArticle(raw));
            }
          }
        }

        // Also include matching baseline articles from the SAME category family (never unrelated categories)
        const matchingBaseline: Article[] = [];
        for (const a of ALL_ARTICLES) {
          const cNorm = normalizeText(a.category || '');
          if (context.mode === 'subcategories') {
            const subObj = context.mainCategory.subcategories.find((s) => normalizeText(s.name) === cNorm);
            if (subObj) {
              matchingBaseline.push({ ...a, category: subObj.name });
            }
          } else if (mainSet.has(cNorm)) {
            matchingBaseline.push({ ...a, category: context.mainCategory.name });
          }
        }

        // Fallback from topic data for this exact Main Category / Subcategories (never unrelated categories)
        const topicFallback: Article[] = [];
        const targetSlugs =
          context.mode === 'subcategories'
            ? context.mainCategory.subcategories.map((s) => ({ slug: s.slug, label: s.name }))
            : [{ slug: context.mainCategory.slug, label: context.mainCategory.name }];

        for (const target of targetSlugs) {
          const td = getTopicDataBySlug(target.slug);
          if (td?.articles?.length) {
            for (const ta of td.articles) {
              topicFallback.push({
                id: ta.id,
                slug: ta.slug || ta.id,
                title: ta.title,
                category: target.label,
                excerpt: ta.excerpt || '',
                author: ta.author || { name: 'Editorial Desk', avatar: '', title: 'Correspondent' },
                date: ta.date || 'Recent',
                readTime: ta.readTime || '5 min read',
                imageUrl: ta.imageUrl || '/images/topic-hero-leaders.jpg',
              });
            }
          }
        }

        // In 'subcategories' mode: ONLY show exact subcategory items (never main category labels).
        // In 'main' mode: ONLY show main category items (never subcategory items).
        const sourcePool =
          context.mode === 'subcategories'
            ? [...primaryMatches, ...matchingBaseline, ...topicFallback]
            : [...primaryMatches, ...matchingBaseline, ...topicFallback];

        const combined: Article[] = [];
        const seen = new Set<string>();
        const seenTitles = new Set<string>();
        for (const art of sourcePool) {
          const key = String(art.slug || art.id);
          const titleKey = normalizeText(art.title || '');
          if (
            !seen.has(key) &&
            (!titleKey || !seenTitles.has(titleKey)) &&
            key !== String(currentArticleSlug || '') &&
            key !== String(currentArticleId || '')
          ) {
            seen.add(key);
            if (titleKey) seenTitles.add(titleKey);
            combined.push(art);
          }
          if (combined.length >= 7) break;
        }

        setItems(combined.slice(0, 7));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [context, currentArticleId, currentArticleSlug]);

  const clearTopicContext = () => {
    try {
      sessionStorage.removeItem('lastTopicContext');
    } catch {}
  };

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
              onClick={clearTopicContext}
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

                <span className="text-[11px] font-normal uppercase tracking-wider text-[#c61830] mb-1.5 block truncate">
                  {lead.category}
                </span>

                <h3 className="text-[17px] sm:text-[18px] lg:text-[18.5px] xl:text-[19.5px] font-normal text-slate-900 leading-[1.24] tracking-tight mb-2 group-hover:underline decoration-slate-900 decoration-1 underline-offset-2 transition-all">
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
        {middle.length > 0 && (
          <div className="flex flex-col justify-between h-full gap-4 sm:gap-5">
            {middle.map((item) => (
              <article key={item.id} className="group flex-1 flex flex-col justify-between">
                <Link
                  href={getArticleUrl(item)}
                  onClick={clearTopicContext}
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
                      <span className="text-[10px] sm:text-[11px] font-normal uppercase tracking-wider text-[#c61830] mb-1 block truncate">
                        {item.category}
                      </span>
                      <h3 className="text-[13.5px] sm:text-[14.5px] xl:text-[15.5px] font-normal text-slate-900 leading-[1.26] tracking-tight mb-1.5 group-hover:underline underline-offset-2 transition-all line-clamp-3">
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
        )}

        {/* Right Column: 4 Compact News Items */}
        {right.length > 0 && (
          <div className="flex flex-col justify-between h-full gap-3 sm:gap-3.5 xl:gap-4">
            {right.map((item) => (
              <article key={item.id} className="group flex items-stretch">
                <Link
                  href={getArticleUrl(item)}
                  onClick={clearTopicContext}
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
                      <span className="text-[10px] sm:text-[10.5px] font-normal uppercase tracking-wider text-[#c61830] mb-0.5 block truncate">
                        {item.category}
                      </span>
                      <h4 className="text-[12px] sm:text-[12.5px] xl:text-[13px] font-normal text-slate-900 leading-[1.24] group-hover:underline underline-offset-2 transition-all line-clamp-2 m-0">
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
        )}
      </div>
    </section>
  );
};
