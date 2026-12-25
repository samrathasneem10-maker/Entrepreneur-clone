'use client';

import React from 'react';
import { AdSlotDisplay } from '@/components/common/AdSlotDisplay';
import type { AdSlotRecord } from '@/lib/adSlots';

interface AdvertisementSectionProps {
  slotKey?: string;
  initialSlot?: AdSlotRecord | null;
  label?: string;
  sizeText?: string;
  className?: string;
}

export const AdvertisementSection: React.FC<AdvertisementSectionProps> = ({
  slotKey = 'home_slot_1',
  initialSlot,
  label = 'ADVERTISEMENT',
  sizeText = '788 × 176 Banner',
  className = '',
}) => {
  return (
    <section
      aria-label="Advertisement"
      className={`hidden md:flex w-full py-5 sm:py-6 flex-col items-center justify-center ${className}`}
    >
      {/* 2. Banner Box: Light grey/blue style with compact container bounds */}
      <div className="w-full max-w-[820px] mx-auto px-4 flex justify-center">
        <AdSlotDisplay
          slotKey={slotKey}
          initialSlot={initialSlot}
          fallbackSize={sizeText}
          className="w-full h-36 sm:h-40 md:h-44 bg-[#edf2f7] border border-slate-300 flex items-center justify-center text-center shadow-2xs rounded-none"
          placeholderClassName="w-full h-36 sm:h-40 md:h-44 bg-[#edf2f7] border border-slate-300 flex flex-col items-center justify-center p-6 text-center shadow-2xs rounded-none"
        />
      </div>
    </section>
  );
};
