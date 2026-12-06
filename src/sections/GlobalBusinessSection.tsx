'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { GLOBAL_BUSINESS_SECTION, getArticleUrl, Article } from '@/data/newsData';

const BASELINE_GLOBAL_BUSINESS_6: Article[] = [
  GLOBAL_BUSINESS_SECTION.featured,
  GLOBAL_BUSINESS_SECTION.topCards[0],
  GLOBAL_BUSINESS_SECTION.topCards[1],
  GLOBAL_BUSINESS_SECTION.numberedItems[0],
  GLOBAL_BUSINESS_SECTION.numberedItems[1],
  GLOBAL_BUSINESS_SECTION.numberedItems[2],
];

export interface GlobalBusinessSectionProps {
  initialFeatured?: Article;
  initialTopCards?: Article[];
  initialNumberedItems?: Article[];
}

export const GlobalBusinessSection: React.FC<GlobalBusinessSectionProps> = ({
  initialFeatured,
  initialTopCards,
  initialNumberedItems,
}) => {
  const [featured, setFeatured] = useState<Article>(() => initialFeatured || BASELINE_GLOBAL_BUSINESS_6[0]);
  const [topCards, setTopCards] = useState<Article[]>(() =>
    initialTopCards && initialTopCards.length > 0
      ? initialTopCards
      : [BASELINE_GLOBAL_BUSINESS_6[1], BASELINE_GLOBAL_BUSINESS_6[2]]
  );
  const [numberedItems, setNumberedItems] = useState<Article[]>(() =>
    initialNumberedItems && initialNumberedItems.length > 0
      ? initialNumberedItems
      : [
          { ...BASELINE_GLOBAL_BUSINESS_6[3], rank: 1 },
          { ...BASELINE_GLOBAL_BUSINESS_6[4], rank: 2 },
          { ...BASELINE_GLOBAL_BUSINESS_6[5], rank: 3 },
        ]
  );

  useEffect(() => {
    fetch('/api/articles?status=published&limit=100')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) {
          // 1. Filter articles where Main category is Global Business
          // AND placement is none (no homepage placement)
          const dbArticles: Article[] = data.data
            .filter((a: any) => {
              const cat = (a.category || a.category_name || '').toLowerCase().trim();
              const isGlobalBusinessCat =
                cat === 'global business' ||
                cat === 'global-business' ||
                cat === 'global_business' ||
                cat === 'international business' ||
                cat === 'international-business';
              if (!isGlobalBusinessCat) return false;

              // Rule: If article is assigned to an active homepage placement (e.g. latest_news, hero_section, trending_news),
              // it cannot be shown in this section on the homepage!
              const placement = (a.placement || 'none').toLowerCase().trim();
              if (placement !== 'none' && placement !== '') {
                return false;
              }

              return true;
            })
            .map((a: any) => ({
              id: a.slug || String(a.dbId || a.id),
              slug: a.slug,
              title: a.title,
              category: a.category || 'GLOBAL BUSINESS',
              excerpt: a.excerpt || a.cardSummary || '',
              author: {
                name: (typeof a.author === 'object' ? a.author?.name : a.author) || a.authorName || 'Staff Contributor',
                avatar: (typeof a.author === 'object' ? a.author?.avatar : null) || a.authorAvatar || '/images/authors/james-carter.png',
                title: (typeof a.author === 'object' ? a.author?.title : null) || a.authorTitle || 'Correspondent',
              },
              date: a.date || 'Oct 21, 2026',
              readTime: a.readTime || '5 min read',
              imageUrl: a.imageUrl || '/images/global-business/global-markets-momentum.png',
            }));

          // 2. Prepend DB articles (newest published first), then fill remaining slots with baseline articles
          const combined: Article[] = [...dbArticles];
          BASELINE_GLOBAL_BUSINESS_6.forEach((baseItem) => {
            const alreadyIn = combined.some(
              (c) => (c.slug && baseItem.slug && c.slug === baseItem.slug) || (c.id && baseItem.id && c.id === baseItem.id)
            );
            if (!alreadyIn) {
              combined.push(baseItem);
            }
          });

          // 3. Exactly 6 slots: 1st is featured lead story, 2nd-3rd are topCards, 4th-6th are numberedItems
          // When a new article comes in, slot 6 drops off from the homepage section and remains inside category pages
          const active6 = combined.slice(0, 6);
          if (active6.length >= 1) {
            setFeatured(active6[0]);
            if (active6.length >= 3) {
              setTopCards(active6.slice(1, 3));
            }
            if (active6.length >= 4) {
              setNumberedItems(
                active6.slice(3, 6).map((item, idx) => ({
                  ...item,
                  rank: idx + 1,
                }))
              );
            }
          }
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section className="bg-white pt-3 sm:pt-4 pb-3 sm:pb-4 w-full">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-2.5 sm:mb-3">
        <h2 className="text-[19px] md:text-3xl font-serif font-bold text-slate-900 tracking-tight flex items-center">
          <span className="inline-block w-[15px] h-[15px] md:w-[22px] md:h-[22px] border-[2px] border-[#c61830] bg-transparent rounded-none mr-2 md:mr-2.5 shrink-0 self-center" aria-hidden="true" />
          <Link href="/topic/global-business" className="hover:text-[#c61830] transition-colors no-underline hover:no-underline active:no-underline focus:no-underline">
            Global Business
          </Link>
        </h2>
        <Link
          href="/topic/global-business"
          className="inline-flex items-center gap-2 group text-xs sm:text-sm font-sans font-bold tracking-wider uppercase text-slate-800 hover:text-[#c61830] transition-colors"
        >
          <span>SEE ALL</span>
          <span className="w-5 h-5 sm:w-6 sm:h-6 bg-[#c61830] group-hover:bg-[#a51226] text-white flex items-center justify-center rounded transition-colors shadow-sm">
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

      {/* Main Grid: Left Featured (6 cols) + Right Complex (6 cols) aligned at top and bottom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
        
        {/* Left Column: Big Lead Story with Pure Photograph Background & HTML Text Overlay matching Image 4 */}
        <div className="lg:col-span-6 flex flex-col justify-between h-full lg:pr-5 xl:pr-6 lg:border-r lg:border-slate-200">
          <article className="group flex flex-col justify-between w-full h-full">
            <div className="relative h-full flex-1 w-full rounded-none overflow-hidden bg-[#070b19] text-white flex flex-col justify-end min-h-[460px] sm:min-h-[500px] lg:min-h-[520px] shadow-none">
              {/* Clean Photo Background - strictly no embedded text */}
              <img
                src={featured.imageUrl}
                alt={featured.title}
                className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-102 transition-transform duration-500"
              />

              {/* Gradient Dark Overlay for contrast */}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/85 to-transparent" />

              {/* Text Overlay: 100% Real Selectable Vector Typography */}
              <div className="relative z-10 p-5 sm:p-7 flex flex-col justify-end">
                {/* Category Badge */}
                <span className="inline-block bg-transparent border-[1.5px] border-[#c61830] rounded-none md:bg-[#c61830] md:border-0 md:rounded-xs text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 mb-2.5 w-fit font-sans">
                  {featured.category}
                </span>

                {/* Lead Headline as Real HTML Text - Line clamp 3 */}
                <h3
                  className="font-serif font-bold text-2xl sm:text-3xl lg:text-[28px] xl:text-[32px] leading-[1.2] tracking-tight text-white my-1.5 line-clamp-3"
                  style={{
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  <Link
                    href={getArticleUrl(featured)}
                    className="hover:underline text-white no-underline"
                  >
                    {featured.title}
                  </Link>
                </h3>

                {/* Excerpt - Line clamp 3 */}
                <p
                  className="font-sans text-xs sm:text-[14px] text-slate-200 leading-relaxed mt-1.5 max-w-xl my-0 line-clamp-3"
                  style={{
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {featured.excerpt || 'Exploring global trade, market dynamics, and international business leadership across worldwide economies.'}
                </p>

                {/* Author Info */}
                <div className="flex items-center gap-2 mt-1.5 pt-0.5 text-xs font-sans">
                  {featured.author?.avatar && (
                    <img
                      src={featured.author.avatar}
                      alt={featured.author.name}
                      className="w-5 h-5 rounded-full object-cover border border-slate-500 flex-shrink-0 mr-1"
                    />
                  )}
                  <span className="font-bold text-white uppercase tracking-wider block">
                    BY {featured.author?.name}
                  </span>
                  <span className="text-slate-400 text-xs">•</span>
                  <span className="text-slate-300 text-[11px]">
                    {featured.date} • {featured.readTime}
                  </span>
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* Right Column: 2 Top Cards + 3 Numbered Rows (01, 02, 03) */}
        <div className="lg:col-span-6 flex flex-col justify-between h-full gap-3 sm:gap-3.5">
          {/* Top 2 Cards Side-by-Side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pb-2 border-b border-slate-100">
            {topCards.map((card) => (
              <article key={card.id} className="group flex flex-col justify-between">
                <Link
                  href={getArticleUrl(card)}
                  className="flex flex-col justify-between h-full no-underline text-inherit cursor-pointer"
                  aria-label={card.title}
                >
                  <div>
                    <figure className="relative w-full aspect-[16/9] overflow-hidden rounded-none mb-1.5 border-0 bg-transparent flex-shrink-0">
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-300 rounded-none"
                      />
                    </figure>
                    <span className="text-[10px] sm:text-[10.5px] font-sans font-bold uppercase tracking-wider text-[#c61830] no-underline hover:no-underline active:no-underline focus:no-underline mb-0.5 block">
                      {card.category}
                    </span>
                    <h4
                      className="text-[14px] sm:text-[15px] xl:text-[15.5px] font-serif font-bold text-slate-900 leading-snug tracking-tight mb-1 group-hover:underline decoration-slate-900 decoration-1 underline-offset-2 line-clamp-2"
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {card.title}
                    </h4>
                  </div>
                  <div className="text-[10px] sm:text-[10.5px] font-sans text-slate-500 mt-auto pt-0.5">
                    <span>{card.date}</span>
                    <span className="mx-1 text-slate-300">•</span>
                    <span>{card.readTime}</span>
                  </div>
                </Link>
              </article>
            ))}
          </div>

          {/* Bottom 3 Numbered Rows (01, 02, 03) */}
          <div className="flex flex-col justify-between flex-1 divide-y divide-slate-100">
            {numberedItems.map((item) => (
              <article key={item.id} className="group flex-1 flex items-center py-1 sm:py-1.5 first:pt-0 last:pb-0">
                <Link
                  href={getArticleUrl(item)}
                  className="flex items-center justify-between gap-2.5 sm:gap-3.5 w-full no-underline text-inherit cursor-pointer"
                  aria-label={item.title}
                >
                  {/* Thumbnail */}
                  <figure className="relative w-28 sm:w-32 md:w-36 lg:w-32 xl:w-36 aspect-[16/9.5] rounded-none overflow-hidden flex-shrink-0 border-0 bg-transparent">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 rounded-none"
                    />
                  </figure>

                  {/* Text Details */}
                  <div className="flex-1 min-w-0 pr-2">
                    <span className="text-[10px] sm:text-[10.5px] font-sans font-bold uppercase tracking-wider text-[#c61830] no-underline hover:no-underline active:no-underline focus:no-underline mb-0.5 block">
                      {item.category}
                    </span>
                    <h5
                      className="text-[13.5px] sm:text-[14.5px] lg:text-[15px] font-serif font-bold text-slate-900 leading-snug tracking-tight line-clamp-2 mb-0.5 group-hover:underline decoration-slate-900 decoration-1 underline-offset-2"
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {item.title}
                    </h5>
                    <div className="text-[10px] sm:text-[10.5px] font-sans text-slate-500">
                      <span>{item.date}</span>
                      <span className="mx-1 text-slate-300">•</span>
                      <span>{item.readTime}</span>
                    </div>
                  </div>

                  {/* Big Number (01, 02, 03) on the Far Right */}
                  <span className="text-2xl sm:text-3xl font-serif text-slate-300 font-light select-none flex-shrink-0">
                    {`0${item.rank}`}
                  </span>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
