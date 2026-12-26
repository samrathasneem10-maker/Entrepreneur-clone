'use client';

import React, { useRef } from 'react';
import { TrendingUp, TrendingDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { MARKET_TICKERS } from '@/data/newsData';

const HEADER_LIVE_TICKERS = [
  { symbol: 'NIKKEI', name: 'Nikkei', price: '60,245.04', changePercent: '-0.61%', isPositive: false },
  { symbol: 'HSI', name: 'Hang Seng', price: '22,697.41', changePercent: '+0.46%', isPositive: true },
  { symbol: 'SSE', name: 'Shanghai', price: '3,557.74', changePercent: '-0.72%', isPositive: false },
  { symbol: 'SPX', name: 'S&P 500', price: '7,430.93', changePercent: '+0.71%', isPositive: true },
  { symbol: 'IXIC', name: 'NASDAQ', price: '25,187.15', changePercent: '+0.63%', isPositive: true },
  { symbol: 'SENSEX', name: 'BSE Sensex', price: '82,141.19', changePercent: '-0.99%', isPositive: false },
  { symbol: 'GOLD', name: 'Gold', price: '2,321.10', changePercent: '+0.54%', isPositive: true },
  { symbol: 'OIL', name: 'Crude Oil', price: '80.73', changePercent: '-0.69%', isPositive: false },
  { symbol: 'DOW', name: 'Dow Jones', price: '39,150.33', changePercent: '-0.12%', isPositive: false },
];

interface MarketTickerProps {
  variant?: 'dark' | 'light';
}

export const MarketTicker: React.FC<MarketTickerProps> = ({ variant = 'dark' }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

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
            {HEADER_LIVE_TICKERS.map((item) => (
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
          {MARKET_TICKERS.map((item) => (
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
