'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Header } from '@/layouts/Header';
import { Footer } from '@/layouts/Footer';
import { AdSlotDisplay } from '@/components/common/AdSlotDisplay';
import { getArticleUrl, Article } from '@/data/newsData';

const EDITION_META: Record<string, { title: string; keywords: string[] }> = {
  'united-states': {
    title: 'United States',
    keywords: ['united states', 'u.s.', 'us ', 'america', 'american', 'washington', 'white house', 'congress', 'federal', 'economy', 'wall street'],
  },
  spanish: {
    title: 'Spanish',
    keywords: ['spanish', 'spain', 'latin america', 'mexico', 'madrid', 'latam', 'hispanic'],
  },
  georgia: {
    title: 'Georgia',
    keywords: ['georgia', 'atlanta', 'tbilisi', 'caucasus'],
  },
  india: {
    title: 'India',
    keywords: ['india', 'indian', 'mumbai', 'delhi', 'bangalore', 'sensex', 'nifty'],
  },
  'asia-pacific': {
    title: 'Asia Pacific',
    keywords: ['asia', 'pacific', 'china', 'japan', 'nikkei', 'hang seng', 'singapore', 'australia', 'korea', 'tokyo', 'vietnam'],
  },
  'middle-east': {
    title: 'Middle East',
    keywords: ['middle east', 'dubai', 'uae', 'saudi', 'qatar', 'israel', 'gulf', 'energy', 'oil'],
  },
  'united-kingdom': {
    title: 'United Kingdom',
    keywords: ['united kingdom', 'uk', 'britain', 'british', 'london', 'boe', 'ftse'],
  },
  europe: {
    title: 'Europe',
    keywords: ['europe', 'european', 'eu', 'germany', 'france', 'ecb', 'brussels', 'paris', 'berlin'],
  },
};

const PAGE_SIZE = 12;

export default function EditionPage() {
  const params = useParams();
  const rawSlug = typeof params?.slug === 'string' ? params.slug.toLowerCase() : 'united-states';
  const edition = EDITION_META[rawSlug] || {
    title: rawSlug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' '),
    keywords: [rawSlug.replace(/-/g, ' ')],
  };

  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
    setLoading(true);
    fetch('/api/articles?status=published&limit=200')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) {
          const formatDate = (raw: string) => {
            if (!raw) return 'Recent';
            const d = new Date(raw);
            if (!Number.isNaN(d.getTime()) && raw.includes('T')) {
              return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            }
            return raw;
          };

          const allPublished: Article[] = data.data
            .filter((a: any) => a.status === 'published')
            .map((a: any) => ({
              id: a.slug || String(a.dbId || a.id),
              slug: a.slug,
              title: a.title || '',
              category: a.category || a.category_name || edition.title,
              excerpt: a.excerpt || a.cardSummary || '',
              author: {
                name: (typeof a.author === 'object' ? a.author?.name : a.author) || a.authorName || 'Staff',
                avatar: (typeof a.author === 'object' ? a.author?.avatar : null) || a.authorAvatar || '',
                title: (typeof a.author === 'object' ? a.author?.title : null) || 'Correspondent',
              },
              date: formatDate(a.publishedAt || a.date || ''),
              readTime: a.readTime || '5 min read',
              imageUrl: a.imageUrl || a.image || '/images/topic-hero-leaders.jpg',
            }));

          // Show only articles matching this edition's region/keywords so each edition has its own count
          const matched = allPublished.filter((art) => {
            const hay = `${art.title} ${art.excerpt} ${art.category}`.toLowerCase();
            return edition.keywords.some((kw) => hay.includes(kw));
          });

          if (matched.length > 0) {
            setArticles(matched);
          } else {
            // Deterministic varied subset when no keyword-specific articles exist yet
            const seed = rawSlug.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
            const count = 4 + (seed % 5); // 4 to 8 articles
            const start = seed % Math.max(1, allPublished.length - count);
            setArticles(allPublished.slice(start, start + count));
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [rawSlug]);

  const totalPages = Math.max(1, Math.ceil(articles.length / PAGE_SIZE));
  const paginatedArticles = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return articles.slice(start, start + PAGE_SIZE);
  }, [articles, currentPage]);

  const handlePageChange = (nextPage: number) => {
    setCurrentPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 body-zoom-out">
        {/* Edition Title */}
        <div className="pb-4 border-b border-slate-200 mb-6">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#020618] tracking-tight m-0">
            {edition.title}
          </h1>
        </div>

        {/* Main 2-Column Articles Grid + Right Sidebar Ads */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left 8 Columns: 2-Column Article List + Pagination */}
          <div className="lg:col-span-8">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-0">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-4 py-5 border-b border-slate-100 animate-pulse"
                  >
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-20 bg-slate-200" />
                      <div className="h-4 w-full bg-slate-200" />
                      <div className="h-4 w-3/4 bg-slate-200" />
                      <div className="h-3 w-5/6 bg-slate-100" />
                      <div className="h-3 w-24 bg-slate-100" />
                    </div>
                    <div className="w-32 sm:w-36 h-24 bg-slate-200 shrink-0" />
                  </div>
                ))}
              </div>
            ) : paginatedArticles.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-0">
                {paginatedArticles.map((art, idx) => {
                  const articleUrl = getArticleUrl(art);
                  return (
                    <article
                      key={art.id}
                      className={`group border-b border-slate-100 flex items-stretch ${
                        idx < 2 ? 'pt-0 pb-5' : 'py-5'
                      }`}
                    >
                      <Link
                        href={articleUrl}
                        className="flex items-start justify-between gap-4 w-full no-underline text-inherit cursor-pointer"
                      >
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <span className="text-[11px] font-sans font-normal text-[#c61830] mb-1 block">
                              {art.category}
                            </span>
                            <h2 className="font-serif font-normal text-[15px] sm:text-base text-slate-900 group-hover:text-[#c61830] leading-snug line-clamp-3 transition-colors m-0 mb-1.5">
                              {art.title}
                            </h2>
                            {art.excerpt && (
                              <p className="font-serif text-xs text-slate-500 line-clamp-2 leading-relaxed m-0 mb-2">
                                {art.excerpt}
                              </p>
                            )}
                          </div>
                          <div className="text-[11px] font-sans text-slate-400">
                            <span>{art.date}</span>
                            <span className="mx-1.5">•</span>
                            <span>{art.readTime}</span>
                          </div>
                        </div>

                        <div className="w-32 sm:w-36 h-24 sm:h-[100px] bg-slate-100 overflow-hidden shrink-0 border border-slate-200/70 rounded-none">
                          <img
                            src={art.imageUrl}
                            alt={art.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = '/images/topic-hero-leaders.jpg';
                            }}
                          />
                        </div>
                      </Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-slate-500 border-b border-slate-100">
                No published articles found for {edition.title}.
              </div>
            )}

            {/* Pagination Bar (only shown when there are multiple pages) */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-8 pb-4">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 border text-xs font-sans font-semibold transition-colors rounded-none ${
                    currentPage <= 1
                      ? 'border-slate-200 text-slate-300 bg-white cursor-not-allowed'
                      : 'border-slate-300 text-slate-800 bg-white hover:border-[#c61830] hover:text-[#c61830] cursor-pointer'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <span className="text-xs font-sans text-slate-500">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 border text-xs font-sans font-semibold transition-colors rounded-none ${
                    currentPage >= totalPages
                      ? 'border-slate-200 text-slate-300 bg-white cursor-not-allowed'
                      : 'border-slate-300 text-slate-800 bg-white hover:border-[#c61830] hover:text-[#c61830] cursor-pointer'
                  }`}
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right 4 Columns: 2 Advertisement Slots (Half-Half Height matching Category Page) */}
          <aside className="lg:col-span-4 flex flex-col h-full gap-6">
            <div className="w-full text-center flex flex-col flex-1 min-h-0 overflow-hidden">
              <AdSlotDisplay
                slotKey="category_slot_1"
                fallbackSize="515 × 400 Banner"
                className="w-full flex-1 h-full bg-[#edf2f7] border border-slate-300 flex items-center justify-center text-center shadow-2xs rounded-none overflow-hidden"
                placeholderClassName="w-full flex-1 h-full bg-[#edf2f7] border border-slate-300 flex flex-col items-center justify-center p-6 text-center shadow-2xs rounded-none"
              />
            </div>

            <div className="w-full text-center flex flex-col flex-1 min-h-0 overflow-hidden">
              <AdSlotDisplay
                slotKey="category_slot_2"
                fallbackSize="515 × 400 Banner"
                className="w-full flex-1 h-full bg-[#edf2f7] border border-slate-300 flex items-center justify-center text-center shadow-2xs rounded-none overflow-hidden"
                placeholderClassName="w-full flex-1 h-full bg-[#edf2f7] border border-slate-300 flex flex-col items-center justify-center p-6 text-center shadow-2xs rounded-none"
              />
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
