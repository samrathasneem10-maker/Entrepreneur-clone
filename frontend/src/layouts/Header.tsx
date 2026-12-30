'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, User, Mail, LogOut, LayoutDashboard, Settings } from 'lucide-react';
import { SearchBar } from '@/components/SearchBar';
import { NavDrawer } from '@/components/NavDrawer';
import { MarketTicker } from '@/components/MarketTicker';
import { NAVIGATION_STRUCTURE } from '@/data/newsData';
import { useAuth } from '@/components/auth/AuthContext';
import ProfileSettingsModal from '@/components/writer/ProfileSettingsModal';

interface HeaderProps {
  showProgressBar?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ showProgressBar = false }) => {
  const pathname = usePathname();
  const { user, openLogin, logout } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [readingProgress, setReadingProgress] = useState(0);
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [showWriterProfileModal, setShowWriterProfileModal] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [megaArticles, setMegaArticles] = useState<Record<string, any[]>>({});
  const [megaLoading, setMegaLoading] = useState<Record<string, boolean>>({});
  const allPublishedCacheRef = useRef<any[] | null>(null);
  const megaCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accountDropdownRef = useRef<HTMLDivElement>(null);

  const pickCategoryArticles = (all: any[], label: string) => {
    const navItem = NAVIGATION_STRUCTURE.primary.find((i) => i.label === label);
    const terms = new Set<string>([
      label.toLowerCase().trim(),
      ...((navItem?.subcategories || []).map((s) => s.label.toLowerCase().trim())),
    ]);

    const matched = all.filter((a: any) => {
      const cat = String(a.category || a.category_name || '').toLowerCase().trim();
      if (terms.has(cat)) return true;
      const rawSubs = a.subCategories || a.sub_categories || [];
      const subsArr = Array.isArray(rawSubs)
        ? rawSubs
        : typeof rawSubs === 'string'
        ? rawSubs.split(',').map((s: string) => s.trim())
        : [];
      return subsArr.some((s: string) => terms.has(String(s).toLowerCase().trim()));
    });

    if (matched.length >= 4) return matched.slice(0, 4);
    const seen = new Set(matched.map((a: any) => a.id || a.slug));
    const filled = [...matched];
    for (const a of all) {
      if (filled.length >= 4) break;
      const key = a.id || a.slug;
      if (!seen.has(key)) {
        seen.add(key);
        filled.push(a);
      }
    }
    return filled.slice(0, 4);
  };

  const handleCategoryEnter = (label: string) => {
    if (megaCloseTimerRef.current) {
      clearTimeout(megaCloseTimerRef.current);
      megaCloseTimerRef.current = null;
    }
    setHoveredCategory(label);
    if (megaArticles[label]) return;

    if (allPublishedCacheRef.current) {
      setMegaArticles((prev) => ({
        ...prev,
        [label]: pickCategoryArticles(allPublishedCacheRef.current!, label),
      }));
      return;
    }

    if (!megaLoading[label]) {
      setMegaLoading((prev) => ({ ...prev, [label]: true }));
      fetch('/api/articles?status=published&limit=100')
        .then((r) => r.json())
        .then((res) => {
          const all = Array.isArray(res?.data) ? res.data : [];
          allPublishedCacheRef.current = all;
          setMegaArticles((prev) => ({
            ...prev,
            [label]: pickCategoryArticles(all, label),
          }));
        })
        .catch(() => {
          setMegaArticles((prev) => ({ ...prev, [label]: [] }));
        })
        .finally(() => {
          setMegaLoading((prev) => ({ ...prev, [label]: false }));
        });
    }
  };

  const handleCategoryLeave = () => {
    megaCloseTimerRef.current = setTimeout(() => {
      setHoveredCategory(null);
    }, 120);
  };

  const hoveredItem = hoveredCategory
    ? NAVIGATION_STRUCTURE.primary.find((i) => i.label === hoveredCategory) || null
    : null;

  useEffect(() => {
    if (!pathname) return;
    if (pathname === '/') {
      try {
        sessionStorage.removeItem('activeNavCategory');
        sessionStorage.removeItem('lastTopicContext');
      } catch (_) {}
      setActiveCategory('');
      return;
    }
    const match = NAVIGATION_STRUCTURE.primary.find((item) => {
      if (pathname === item.href) return true;
      if (item.href !== '/' && pathname.startsWith(item.href)) return true;
      if (item.subcategories?.some((sub) => pathname === sub.href || pathname.startsWith(sub.href))) return true;
      return false;
    });
    if (match) {
      setActiveCategory(match.label);
      try {
        sessionStorage.setItem('activeNavCategory', match.label);
      } catch (_) {}
    }
  }, [pathname]);

  useEffect(() => {
    setMounted(true);
    const handleScroll = () => {
      if (window.scrollY > 0) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (accountDropdownRef.current && !accountDropdownRef.current.contains(event.target as Node)) {
        setShowAccountDropdown(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Reading progress calculation for article pages
  useEffect(() => {
    if (!showProgressBar) return;

    let rAFId: number;

    const updateProgress = () => {
      const articleEl = document.querySelector('article');
      if (!articleEl) return;

      const rect = articleEl.getBoundingClientRect();
      const articleHeight = rect.height;
      const windowHeight = window.innerHeight;
      const headerOffset = 120;

      const startPoint = rect.top - headerOffset;
      const totalScrollable = articleHeight - (windowHeight - headerOffset);

      if (totalScrollable <= 0) {
        setReadingProgress(100);
        return;
      }

      const currentScroll = -startPoint;
      const pct = Math.min(100, Math.max(0, (currentScroll / totalScrollable) * 100));

      setReadingProgress(pct);
    };

    const onScroll = () => {
      cancelAnimationFrame(rAFId);
      rAFId = requestAnimationFrame(updateProgress);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    updateProgress();

    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rAFId);
    };
  }, [showProgressBar]);

  return (
    <>
      {/* Sticky Main Navigation Container matching Reference Image 1 & 2 */}
      <header className={`sticky top-0 z-40 bg-white border-b border-slate-200 transition-shadow relative ${isScrolled ? 'shadow-md' : 'shadow-xs'}`}>

        {/* Live Market Ticker Bar at very top (glides away smoothly on scroll) */}
        <div
          className={`overflow-hidden transition-all duration-500 ease-in-out ${
            isScrolled ? 'max-h-0 opacity-0 -translate-y-1' : 'max-h-12 opacity-100 translate-y-0'
          }`}
        >
          <MarketTicker variant="light" />
        </div>

        {/* Upper Header Bar: Logo (Left) and SEARCH, PROFILE/SIGN IN, NEWSLETTERS (Right) */}
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-3 sm:py-3.5">
          <div className="w-full flex items-center justify-between">
            
            {/* Left: Logo */}
            <div className="flex items-center gap-3 sm:gap-4">
              {/* Logo - United States Today */}
              <Link href="/" className="flex items-center group py-0.5 select-none" aria-label="United States Today">
                <img
                  src="/logo.png"
                  alt="United States Today"
                  className="h-10 sm:h-11 md:h-12 lg:h-[52px] w-auto object-contain shrink-0"
                />
              </Link>
            </div>

            {/* Right: 1. NEWSLETTERS, 2. SEARCH, 3. USER PROFILE / SIGN IN */}
            <div className="flex items-center gap-4 sm:gap-6 font-sans">
              
              {/* 1. NEWSLETTERS Link */}
              <Link
                href="/newsletters"
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 hover:text-[#c61830] transition-colors whitespace-nowrap py-1"
              >
                <Mail className="w-4 h-4 stroke-[2.2]" />
                <span className="hidden sm:inline">Newsletters</span>
              </Link>

              {/* 2. SEARCH Icon & Label (Opens Search Modal Overlay) */}
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 hover:text-[#c61830] transition-colors cursor-pointer py-1 bg-transparent border-0"
                aria-label="Search"
              >
                <Search className="w-4 h-4 stroke-[2.2]" />
                <span className="hidden sm:inline">Search</span>
              </button>

              {/* 3. USER PROFILE CARD (when signed in) OR SIGN IN (when guest) */}
              {mounted && user ? (
                /* Authenticated User Profile Card */
                <div className="relative" ref={accountDropdownRef}>
                  <button
                    onClick={() => setShowAccountDropdown((prev) => !prev)}
                    className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 border border-slate-300 hover:ring-2 hover:ring-[#c61830]/40 transition-all cursor-pointer select-none flex items-center justify-center shrink-0"
                    aria-label="User Account Menu"
                    title={user.name || user.writerName || 'User Account'}
                  >
                    {/* Circular Profile Avatar */}
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name || user.writerName || 'User'}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          // Professional neutral avatar fallback
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full bg-[#c61830] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center uppercase">
                        {(user.name || user.writerName || 'U').charAt(0)}
                      </div>
                    )}
                  </button>

                  {/* Dropdown Menu */}
                  {showAccountDropdown && (
                    <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-left animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/80">
                        <p className="text-xs font-bold text-slate-900 truncate">{user.name || user.writerName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email || 'user@unitedstatestoday.com'}</p>
                        {user.role !== 'writer' && (
                          <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-50 text-[#c61830] border border-red-100">
                            {user.role === 'admin' ? 'Administrator' : 'Reader Member'}
                          </span>
                        )}
                      </div>

                      <div className="py-1">
                        {user.role === 'writer' ? (
                          <>
                            {/* 1. Writer Dashboard */}
                            <Link
                              href="/dashboard/writer"
                              onClick={() => setShowAccountDropdown(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors"
                            >
                              <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                              <span>Writer Dashboard</span>
                            </Link>

                            {/* 2. Writer Page */}
                            <Link
                              href={`/author/${encodeURIComponent((user.writerName || user.name || 'fathima').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-'))}`}
                              onClick={() => setShowAccountDropdown(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors"
                            >
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              <span>Writer Page</span>
                            </Link>

                            {/* 3. Profile Settings (Opens Writer Profile Settings Modal Directly) */}
                            <button
                              type="button"
                              onClick={() => {
                                setShowAccountDropdown(false);
                                setShowWriterProfileModal(true);
                              }}
                              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors text-left cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5 text-slate-400" />
                              <span>Profile Settings</span>
                            </button>
                          </>
                        ) : user.role === 'admin' ? (
                          <>
                            {/* 1. Admin Dashboard */}
                            <Link
                              href="/admin"
                              onClick={() => setShowAccountDropdown(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors"
                            >
                              <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                              <span>Admin Dashboard</span>
                            </Link>

                            {/* 2. Profile Settings (Opens Profile Settings Modal) */}
                            <button
                              type="button"
                              onClick={() => {
                                setShowAccountDropdown(false);
                                setShowWriterProfileModal(true);
                              }}
                              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors text-left cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5 text-slate-400" />
                              <span>Profile Settings</span>
                            </button>
                          </>
                        ) : (
                          <>
                            {/* 1. Reader Dashboard */}
                            <Link
                              href="/dashboard/reader?tab=saved"
                              onClick={() => setShowAccountDropdown(false)}
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors"
                            >
                              <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                              <span>Reader Dashboard</span>
                            </Link>

                            {/* 2. Profile Settings (Opens Profile Settings Modal) */}
                            <button
                              type="button"
                              onClick={() => {
                                setShowAccountDropdown(false);
                                setShowWriterProfileModal(true);
                              }}
                              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-[#c61830] transition-colors text-left cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5 text-slate-400" />
                              <span>Profile Settings</span>
                            </button>
                          </>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-1">
                        <button
                          onClick={async () => {
                            setShowAccountDropdown(false);
                            await logout();
                            window.location.href = '/';
                          }}
                          className="w-full text-left px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>Sign Out</span>
                          <LogOut className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Guest Sign In Button matching Reference Image 1 */
                <button
                  onClick={openLogin}
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 hover:text-[#c61830] transition-colors cursor-pointer py-1"
                >
                  <User className="w-4 h-4 stroke-[2.2]" />
                  <span>Sign In</span>
                </button>
              )}

              <button
                onClick={() => setIsDrawerOpen(true)}
                className="p-1 text-[#020618] hover:bg-slate-100/80 rounded-md transition-colors cursor-pointer group flex items-center justify-center"
                aria-label="Open main menu"
              >
                {/* 3 Horizontal Lines */}
                <svg className="w-7 h-7 sm:w-8 sm:h-8 stroke-[#020618] group-hover:scale-105 transition-transform" viewBox="0 0 24 24" fill="none" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

            </div>

          </div>
        </div>

        {/* Lower Header Bar: Category Navigation matching Reference Image */}
        <div
          className="hidden md:block border-t border-slate-200 bg-white relative"
          onMouseLeave={handleCategoryLeave}
        >
          <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <nav className="overflow-x-auto no-scrollbar font-sans py-1.5 sm:py-2 flex items-center">
              <ul className="flex items-center justify-between gap-1 lg:gap-1.5 xl:gap-2 2xl:gap-3 whitespace-nowrap min-w-max md:min-w-0 w-full m-0">
                {NAVIGATION_STRUCTURE.primary.map((item) => {
                  const isActive = activeCategory.toLowerCase() === item.label.toLowerCase();
                  const isHovered = hoveredCategory === item.label;
                  return (
                    <li
                      key={item.label}
                      className="relative shrink-0"
                      onMouseEnter={() => handleCategoryEnter(item.label)}
                    >
                      <Link
                        href={item.href}
                        onClick={() => {
                          setActiveCategory(item.label);
                          setHoveredCategory(null);
                          try {
                            sessionStorage.setItem('activeNavCategory', item.label);
                          } catch (_) {}
                        }}
                        className={`relative py-2 text-[8px] lg:text-[8.5px] xl:text-[9.5px] 2xl:text-[10.5px] font-bold uppercase tracking-tighter xl:tracking-tight 2xl:tracking-normal transition-colors flex items-center gap-1 whitespace-nowrap no-underline hover:no-underline active:no-underline focus:no-underline ${
                          isActive || isHovered ? 'text-[#c61830]' : 'text-[#020618] hover:text-[#c61830]'
                        }`}
                      >
                        <span>{item.label}</span>
                        {isActive && (
                          <span className="block absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#c61830]" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          {/* Mega Menu Dropdown */}
          {hoveredItem && (
            <div
              className="absolute left-0 right-0 top-full bg-white border-t border-b border-slate-200 shadow-lg z-50"
              onMouseEnter={() => {
                if (megaCloseTimerRef.current) {
                  clearTimeout(megaCloseTimerRef.current);
                  megaCloseTimerRef.current = null;
                }
              }}
            >
              <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-4 flex gap-8 items-start">
                {/* Left Column: SECTIONS */}
                <div
                  className={`${
                    (hoveredItem.subcategories || []).length > 5 ? 'w-max min-w-[360px] max-w-[460px]' : 'w-56'
                  } shrink-0 pr-6 border-r border-slate-200`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    SECTIONS
                  </div>
                  <ul
                    className={
                      (hoveredItem.subcategories || []).length > 5
                        ? 'grid grid-cols-2 gap-x-6 gap-y-1 m-0 p-0 list-none'
                        : 'space-y-1 m-0 p-0 list-none'
                    }
                  >
                    {(hoveredItem.subcategories || []).map((sub) => (
                      <li key={sub.label} className="m-0 p-0">
                        <Link
                          href={sub.href}
                          onClick={() => setHoveredCategory(null)}
                          className="text-[12.5px] font-semibold text-slate-800 hover:text-[#c61830] transition-colors block no-underline leading-snug whitespace-nowrap py-0.5"
                        >
                          {sub.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right Area: MOST READ IN <CATEGORY> */}
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                    MOST READ IN {hoveredItem.label.toUpperCase()}
                  </div>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                    {megaLoading[hoveredItem.label] || !megaArticles[hoveredItem.label] ? (
                      [1, 2, 3, 4].map((n) => (
                        <div key={n} className="flex items-start gap-3.5 animate-pulse">
                          <div className="w-20 h-14 bg-slate-200 rounded-none shrink-0" />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="h-3.5 bg-slate-200 rounded w-11/12" />
                            <div className="h-3.5 bg-slate-200 rounded w-3/4" />
                            <div className="h-2.5 bg-slate-200 rounded w-full mt-1" />
                            <div className="h-2.5 bg-slate-200 rounded w-4/5" />
                          </div>
                        </div>
                      ))
                    ) : (
                      (megaArticles[hoveredItem.label] || []).slice(0, 4).map((art: any) => {
                        const imgSrc = art.imageUrl || art.image_url || art.image || art.thumbnail || '';
                        const desc = art.excerpt || art.summary || art.cardSummary || '';
                        return (
                          <Link
                            key={art.id || art.slug}
                            href={`/article/${art.slug || art.id}`}
                            onClick={() => {
                              setHoveredCategory(null);
                              try {
                                sessionStorage.removeItem('lastTopicContext');
                              } catch (_) {}
                            }}
                            className="flex items-start gap-3.5 group no-underline"
                          >
                            <div className="w-20 h-14 bg-slate-100 rounded-none overflow-hidden shrink-0">
                              {imgSrc ? (
                                <img
                                  src={imgSrc}
                                  alt={art.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#c61830] transition-colors line-clamp-2 leading-snug m-0">
                                {art.title}
                              </h4>
                              {desc && (
                                <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed mb-0">
                                  {desc}
                                </p>
                              )}
                            </div>
                          </Link>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Red Growth Tool Newsletter Bar: Visible on homepage top section (all views), glides smoothly when scrolling */}
        {pathname === '/' && (
          <div
            className={`overflow-hidden transition-all duration-500 ease-in-out ${
              isScrolled ? 'max-h-0 opacity-0' : 'max-h-10 opacity-100'
            }`}
          >
            <div className="w-full bg-[#c61830] text-white py-1 select-none shadow-2xs flex items-center justify-center">
              <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center justify-center text-center">
                <Link
                  href="/newsletters"
                  className="inline-flex items-center justify-center text-[10.5px] sm:text-[11.5px] leading-tight font-sans font-bold text-white hover:text-white/90 underline decoration-white/60 hover:decoration-white underline-offset-2 transition-all tracking-wide"
                >
                  Turn Your Inbox Into a Growth Tool
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Reading Progress Bar (Article Detail Pages Only) */}
        {showProgressBar && (
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-slate-200/50 overflow-hidden pointer-events-none z-50">
            <div
              className="h-full bg-[#c61830] transition-[width] duration-150 ease-out"
              style={{ width: `${readingProgress}%` }}
            />
          </div>
        )}
      </header>



      {/* Slide-out Navigation Drawer */}
      <NavDrawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />

      {/* Search Overlay */}
      <SearchBar isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* Writer Profile Settings Modal */}
      {showWriterProfileModal && (
        <ProfileSettingsModal
          isOpen={showWriterProfileModal}
          onClose={() => setShowWriterProfileModal(false)}
        />
      )}
    </>
  );
};
