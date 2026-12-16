'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AdDimensionBoxProps {
  fallbackSize: string;
  className?: string;
  style?: React.CSSProperties;
  textClassName?: string;
  subtextClassName?: string;
}

/**
 * Renders a responsive advertisement placeholder box that displays
 * its exact live rendered dimensions (width × height in pixels).
 */
export const AdDimensionBox: React.FC<AdDimensionBoxProps> = ({
  fallbackSize,
  className = '',
  style,
  textClassName = 'text-xs sm:text-[13px] font-semibold text-slate-600 font-sans tracking-wide',
  subtextClassName = 'text-[11px] text-slate-400 font-sans mt-0.5',
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      if (width > 0 && height > 0) {
        setDimensions((prev) =>
          prev && prev.width === width && prev.height === height ? prev : { width, height }
        );
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const sizeLabel = dimensions
    ? `${dimensions.width} × ${dimensions.height} Banner`
    : fallbackSize;

  return (
    <div ref={boxRef} style={style} className={className}>
      <span className={textClassName}>{sizeLabel}</span>
      <span className={subtextClassName}>Your Advertisement Here</span>
    </div>
  );
};
