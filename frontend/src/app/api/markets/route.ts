import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export interface LiveTickerQuote {
  symbol: string;
  yahooSymbol: string;
  name: string;
  price: string;
  change: string;
  changePercent: string;
  isPositive: boolean;
  isLive: boolean;
}

interface TickerSpec {
  symbol: string;
  yahooSymbol: string;
  name: string;
  prefix?: string;
  fallbackPrice: string;
  fallbackChange: string;
  fallbackChangePercent: string;
  fallbackIsPositive: boolean;
}

const HEADER_SPECS: TickerSpec[] = [
  { symbol: 'NIKKEI', yahooSymbol: '^N225', name: 'Nikkei', fallbackPrice: '61,060.46', fallbackChange: '+304.65', fallbackChangePercent: '+0.50%', fallbackIsPositive: true },
  { symbol: 'HSI', yahooSymbol: '^HSI', name: 'Hang Seng', fallbackPrice: '22,773.48', fallbackChange: '+277.38', fallbackChangePercent: '+1.23%', fallbackIsPositive: true },
  { symbol: 'SSE', yahooSymbol: '000001.SS', name: 'Shanghai', fallbackPrice: '3,610.97', fallbackChange: '+48.47', fallbackChangePercent: '+1.36%', fallbackIsPositive: true },
  { symbol: 'SPX', yahooSymbol: '^GSPC', name: 'S&P 500', fallbackPrice: '7,299.07', fallbackChange: '-32.37', fallbackChangePercent: '-0.44%', fallbackIsPositive: false },
  { symbol: 'IXIC', yahooSymbol: '^IXIC', name: 'NASDAQ', fallbackPrice: '24,586.24', fallbackChange: '-143.58', fallbackChangePercent: '-0.58%', fallbackIsPositive: false },
  { symbol: 'SENSEX', yahooSymbol: '^BSESN', name: 'BSE Sensex', fallbackPrice: '82,115.24', fallbackChange: '-66.76', fallbackChangePercent: '-0.08%', fallbackIsPositive: false },
  { symbol: 'GOLD', yahooSymbol: 'GC=F', name: 'Gold', fallbackPrice: '3,583.60', fallbackChange: '+50.00', fallbackChangePercent: '+1.41%', fallbackIsPositive: true },
  { symbol: 'OIL', yahooSymbol: 'CL=F', name: 'Crude Oil', fallbackPrice: '80.39', fallbackChange: '+4.03', fallbackChangePercent: '+5.28%', fallbackIsPositive: true },
  { symbol: 'DOW', yahooSymbol: '^DJI', name: 'Dow Jones', fallbackPrice: '49,710.79', fallbackChange: '-251.72', fallbackChangePercent: '-0.50%', fallbackIsPositive: false },
];

const DARK_EXTRA_SPECS: TickerSpec[] = [
  { symbol: 'BTC/USD', yahooSymbol: 'BTC-USD', name: 'Bitcoin', prefix: '$', fallbackPrice: '$50,524.51', fallbackChange: '+583.35', fallbackChangePercent: '+1.17%', fallbackIsPositive: true },
  { symbol: 'ETH/USD', yahooSymbol: 'ETH-USD', name: 'Ethereum', prefix: '$', fallbackPrice: '$1,625.93', fallbackChange: '+31.39', fallbackChangePercent: '+1.97%', fallbackIsPositive: true },
];

const CACHE_TTL_MS = 15 * 1000;

declare global {
  var _marketTickerCache:
    | {
        expiresAt: number;
        payload: {
          success: boolean;
          liveCount: number;
          updatedAt: string;
          headerTickers: LiveTickerQuote[];
          darkTickers: LiveTickerQuote[];
        };
      }
    | undefined;
}

function formatNumber(val: number, decimals: number = 2): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

async function fetchYahooQuote(spec: TickerSpec): Promise<LiveTickerQuote> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(spec.yahooSymbol)}?interval=1d&range=1d`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const rawPrice = Number(meta?.regularMarketPrice);
    const rawPrev = Number(meta?.regularMarketPreviousClose ?? meta?.previousClose ?? meta?.chartPreviousClose);

    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      throw new Error('Invalid price');
    }

    const prev = Number.isFinite(rawPrev) && rawPrev > 0 ? rawPrev : rawPrice;
    const diff = rawPrice - prev;
    const pct = prev > 0 ? (diff / prev) * 100 : 0;
    const isPositive = diff >= 0;
    const sign = isPositive ? '+' : '-';
    const prefix = spec.prefix || '';

    return {
      symbol: spec.symbol,
      yahooSymbol: spec.yahooSymbol,
      name: spec.name,
      price: `${prefix}${formatNumber(rawPrice)}`,
      change: `${sign}${formatNumber(Math.abs(diff))}`,
      changePercent: `${sign}${Math.abs(pct).toFixed(2)}%`,
      isPositive,
      isLive: true,
    };
  } catch {
    return {
      symbol: spec.symbol,
      yahooSymbol: spec.yahooSymbol,
      name: spec.name,
      price: spec.fallbackPrice,
      change: spec.fallbackChange,
      changePercent: spec.fallbackChangePercent,
      isPositive: spec.fallbackIsPositive,
      isLive: false,
    };
  }
}

export async function GET() {
  const now = Date.now();
  if (globalThis._marketTickerCache && globalThis._marketTickerCache.expiresAt > now) {
    return NextResponse.json(globalThis._marketTickerCache.payload, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  }

  const allSpecs = [...HEADER_SPECS, ...DARK_EXTRA_SPECS];
  const quotes = await Promise.all(allSpecs.map(fetchYahooQuote));
  const quoteMap = new Map(quotes.map((q) => [q.symbol, q]));

  const headerTickers = HEADER_SPECS.map((s) => quoteMap.get(s.symbol)!);
  const darkOrder = ['SPX', 'IXIC', 'DOW', 'BTC/USD', 'ETH/USD', 'OIL', 'GOLD'];
  const darkTickers = darkOrder.map((sym) => {
    const q = quoteMap.get(sym)!;
    if (sym === 'SPX') return { ...q, symbol: 'S&P 500' };
    if (sym === 'IXIC') return { ...q, symbol: 'NASDAQ', name: 'Nasdaq Comp' };
    if (sym === 'OIL' || sym === 'GOLD') {
      return { ...q, price: q.price.startsWith('$') ? q.price : `$${q.price}` };
    }
    return q;
  });

  const liveCount = quotes.filter((q) => q.isLive).length;
  const payload = {
    success: true,
    liveCount,
    updatedAt: new Date(now).toISOString(),
    headerTickers,
    darkTickers,
  };

  // Only cache for full TTL when at least half of feeds succeeded; otherwise short 10s cache
  globalThis._marketTickerCache = {
    expiresAt: now + (liveCount >= 5 ? CACHE_TTL_MS : 10 * 1000),
    payload,
  };

  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
