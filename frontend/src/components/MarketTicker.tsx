'use client';

import React, { useEffect, useRef, useState } from 'react';
import { TrendingUp, TrendingDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { MARKET_TICKERS } from '@/data/newsData';

const INITIAL_HEADER_LIVE_TICKERS = [
  { symbol: 'NIKKEI', name: 'Nikkei', price: '61,060.46', changePercent: '+0.50%', isPositive: true },
  { symbol: 'HSI', name: 'Hang Seng', price: '22,773.48', changePercent: '+1.23%', isPositive: true },
  { symbol: 'SSE', name: 'Shanghai', price: '3,610.97', changePercent: '+1.36%', isPositive: true },
  { symbol: 'SPX', name: 'S&P 500', price: '7,299.07', changePercent: '-0.44%', isPositive: false },
  { symbol: 'IXIC', name: 'NASDAQ', price: '24,586.24', changePercent: '-0.58%', isPositive: false },
  { symbol: 'SENSEX', name: 'BSE Sensex', price: '82,115.24', changePercent: '-0.08%', isPositive: false },
  { symbol: 'GOLD', name: 'Gold', price: '3,583.60', changePercent: '+1.41%', isPositive: true },
  { symbol: 'OIL', name: 'Crude Oil', price: '80.39', changePercent: '+5.28%', isPositive: true },
  { symbol: 'DOW', name: 'Dow Jones', price: '49,710.79', changePercent: '-0.50%', isPositive: false },
];

interface MarketTickerProps {
  variant?: 'dark' | 'light';
}

export const MarketTicker: React.FC<MarketTickerProps> = ({ variant = 'dark' }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [headerTickers, setHeaderTickers] = useState(INITIAL_HEADER_LIVE_TICKERS);
  const [darkTickers, setDarkTickers] = useState(MARKET_TICKERS);

  useEffect(() => {
    let active = true;

    const fetchLiveMarkets = async () => {
      try {
        const res = await fetch('/api/markets', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.success) return;
        if (Array.isArray(data.headerTickers) && data.headerTickers.length > 0) {
          setHeaderTickers(data.headerTickers);
        }
        if (Array.isArray(data.darkTickers) && data.darkTickers.length > 0) {
          setDarkTickers(data.darkTickers);
        }
      } catch {
        // Keep current/initial tickers if offline
      }
    };

    fetchLiveMarkets();

    const interval = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchLiveMarkets();
      }
    }, 15 * 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchLiveMarkets();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const scrollByAmount = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (variant === 'light') {
    return (
      <div className="w-full bg-white border-b border-slate-100 text-slate-900 select-none">
        <div className="w-full max-w-[1840px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-1.5 flex items-center gap-3 sm:gap-4">
          {/* LIVE badge */}
          <div className="flex items-center gap-1.5 pr-3 border-r border-slate-200 shrink-0">
            <span className="w-2 h-2 bg-emerald-600 inline-block" />
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-emerald-700">
              LIVE
            </span>
          </div>

          {/* Scrollable tickers */}
          <div
            ref={scrollRef}
            className="flex-1 min-w-0 flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar"
          >
            {headerTickers.map((item) => (
              <div
                key={item.symbol}
                className="flex items-center gap-1.5 whitespace-nowrap text-[11px] font-sans shrink-0"
              >
                <span className="font-semibold text-slate-900">{item.name}</span>
                <span
                  className={`font-medium tabular-nums ${
                    item.isPositive ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {item.price} {item.changePercent} {item.isPositive ? '↑' : '↓'}
                </span>
              </div>
            ))}
          </div>

          {/* Left/Right scroll arrows */}
          <div className="flex items-center gap-1 shrink-0 pl-1">
            <button
              type="button"
              onClick={() => scrollByAmount(-220)}
              aria-label="Scroll market ticker left"
              className="p-0.5 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(220)}
              aria-label="Scroll market ticker right"
              className="p-0.5 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-slate-900 text-slate-100 text-xs py-2.5 px-5 lg:px-10 border-b border-slate-800 overflow-x-auto no-scrollbar">
      <div className="w-full flex items-center justify-between min-w-max gap-6 sm:gap-8">
        
        <div className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-wider text-[11px] flex-shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Markets Ticker
        </div>

        <div className="flex items-center gap-6 sm:gap-10 overflow-x-auto no-scrollbar">
          {darkTickers.map((item) => (
            <div key={item.symbol} className="flex items-center gap-2.5 whitespace-nowrap">
              <span className="font-semibold text-slate-300">{item.name}</span>
              <span className="font-mono text-slate-100">{item.price}</span>
              
              <div
                className={`flex items-center font-mono text-[11px] font-bold ${
                  item.isPositive ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {item.isPositive ? (
                  <TrendingUp className="w-3 h-3 mr-0.5 inline" />
                ) : (
                  <TrendingDown className="w-3 h-3 mr-0.5 inline" />
                )}
                <span>{item.changePercent}</span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
};
