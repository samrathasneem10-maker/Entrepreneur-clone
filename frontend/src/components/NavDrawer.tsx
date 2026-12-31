'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { X, Search, ChevronDown, ChevronRight } from 'lucide-react';
import { MAIN_CATEGORIES } from '@/data/categoriesData';

interface NavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSearch?: () => void;
}

export const NavDrawer: React.FC<NavDrawerProps> = ({ isOpen, onClose }) => {
  const [mounted, setMounted] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<number, boolean>>({});
  const [filterQuery, setFilterQuery] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (isOpen) {
      setIsRendered(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    const timer = setTimeout(() => {
      setIsRendered(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [isOpen, mounted]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  const toggleCategory = (id: number) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Filter categories and subcategories based on search input
  const filteredCategories = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return MAIN_CATEGORIES;

    return MAIN_CATEGORIES.map((main) => {
      const mainMatches = main.name.toLowerCase().includes(q) || main.description.toLowerCase().includes(q);
      const matchingSubs = main.subcategories.filter((sub) =>
        sub.name.toLowerCase().includes(q) || (sub.description && sub.description.toLowerCase().includes(q))
      );

      if (mainMatches || matchingSubs.length > 0) {
        return {
          ...main,
          subcategories: matchingSubs.length > 0 ? matchingSubs : main.subcategories,
          isMatched: true,
        };
      }
      return null;
    }).filter(Boolean) as typeof MAIN_CATEGORIES;
  }, [filterQuery]);

  if (!isRendered || !mounted) return null;

  const drawerContent = (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-slate-900/70 backdrop-blur-xs transition-opacity duration-500 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Click backdrop to close */}
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      {/* Drawer Container: pinned to right side, compact width, full viewport height */}
      <div
        className={`relative bg-white w-full max-w-[290px] sm:max-w-[310px] h-full max-h-screen flex flex-col shadow-2xl border-l border-slate-200 z-10 transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        
        {/* Header inside Drawer: Close button only (no logo) */}
        <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-end shrink-0 bg-white">
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        {/* Quick Filter Box */}
        <div className="px-3.5 py-3 border-b border-slate-200/80 bg-slate-50/90 shrink-0">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 stroke-[2.2] pointer-events-none" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter topics & subcategories..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#c61830] focus:ring-1 focus:ring-[#c61830] transition-all shadow-2xs"
            />
          </div>
        </div>

        {/* Drawer Scrollable Content: 20 Categories with Expandable Subcategories */}
        <div className="p-3.5 flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100">
          <nav className="space-y-1">
            {filteredCategories.map((main) => {
              const isExpanded = filterQuery.trim().length > 0 || !!expandedCategories[main.id];
              return (
                <div key={main.slug} className="py-1">
                  <div className="flex items-center justify-between group">
                    <Link
                      href={`/topic/${main.slug}`}
                      onClick={onClose}
                      className="flex-1 text-xs sm:text-[13px] font-bold font-sans text-[#020618] hover:text-[#c61830] transition-colors py-1.5 flex items-center gap-2"
                    >
                      <span>{main.name}</span>
                    </Link>

                    {/* Subcategories toggle & counter badge */}
                    {main.subcategories && main.subcategories.length > 0 && (
                      <button
                        onClick={() => toggleCategory(main.id)}
                        className="flex items-center gap-1.5 px-2 py-1.5 text-xs text-slate-500 hover:text-[#c61830] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                        title={isExpanded ? 'Collapse subcategories' : 'Expand subcategories'}
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-[#c61830]' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {/* Expandable Subcategory List */}
                  {main.subcategories && main.subcategories.length > 0 && (
                    <div
                      className={`grid transition-all duration-300 ease-out ${
                        isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="pl-3.5 pr-1 py-1.5 my-1 bg-slate-50/70 border-l-2 border-[#c61830] rounded-r-md space-y-1">
                          {main.subcategories.map((sub) => (
                            <Link
                              key={sub.slug}
                              href={`/topic/${sub.slug}`}
                              onClick={onClose}
                              className="flex items-center justify-between py-1.5 px-2 text-xs font-semibold text-slate-600 hover:text-[#c61830] hover:bg-white rounded transition-colors"
                            >
                              <span>{sub.name}</span>
                              <ChevronRight className="w-3 h-3 text-slate-300" />
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );

  return createPortal(drawerContent, document.body);
};
