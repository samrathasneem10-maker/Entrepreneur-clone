'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdDimensionBox } from '@/components/common/AdDimensionBox';
import type { AdSlotRecord } from '@/lib/adSlots';

interface AdSlotDisplayProps {
  slotKey: string;
  initialSlot?: AdSlotRecord | null;
  fallbackSize: string;
  className?: string;
  placeholderClassName?: string;
  style?: React.CSSProperties;
}

export const AdSlotDisplay: React.FC<AdSlotDisplayProps> = ({
  slotKey,
  initialSlot,
  fallbackSize,
  className = '',
  placeholderClassName,
  style,
}) => {
  const [slot, setSlot] = useState<AdSlotRecord | null>(initialSlot ?? null);

  useEffect(() => {
    if (initialSlot !== undefined) {
      setSlot(initialSlot);
    }
  }, [initialSlot]);

  useEffect(() => {
    let active = true;
    fetch('/api/ads', { cache: 'no-store' })
      .then((r) => {
        const ct = r.headers.get('content-type') || '';
        return ct.includes('application/json') ? r.json() : null;
      })
      .then((data) => {
        if (!active) return;
        if (data?.success && Array.isArray(data.slots)) {
          const matched = data.slots.find((s: AdSlotRecord) => s.slotKey === slotKey) || null;
          setSlot(matched);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slotKey]);

  const hasActiveBanner = Boolean(slot && slot.isActive && slot.imageUrl && slot.imageUrl.trim() !== '');

  if (!hasActiveBanner || !slot) {
    return (
      <AdDimensionBox
        fallbackSize={fallbackSize}
        className={placeholderClassName || className}
        style={style}
      />
    );
  }

  const imgEl = (
    <img
      src={slot.imageUrl}
      alt={slot.title || 'Advertisement'}
      className="w-full h-full object-cover block"
    />
  );

  let interactiveContent: React.ReactNode = imgEl;
  if (slot.actionType === 'internal_article' && (slot.targetArticleSlug || slot.targetArticleId)) {
    interactiveContent = (
      <Link
        href={`/article/${slot.targetArticleSlug || slot.targetArticleId}`}
        className="block w-full h-full cursor-pointer"
        aria-label={slot.targetArticleTitle || slot.title}
      >
        {imgEl}
      </Link>
    );
  } else if (slot.targetUrl && slot.targetUrl.trim() !== '') {
    interactiveContent = (
      <a
        href={slot.targetUrl.trim()}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-full h-full cursor-pointer"
        aria-label={slot.title || 'Advertisement link'}
      >
        {imgEl}
      </a>
    );
  }

  return (
    <div style={style} className={`${className} overflow-hidden rounded-none`}>
      {interactiveContent}
    </div>
  );
};
