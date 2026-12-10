'use client';

import React, { useMemo } from 'react';
import { cn } from '@/lib/utils';

interface MeteorsProps {
  number?: number;
  minDelay?: number;
  maxDelay?: number;
  minDuration?: number;
  maxDuration?: number;
  angle?: number;
  className?: string;
}

export function Meteors({
  number = 30,
  minDelay = 0.2,
  maxDelay = 4.5,
  minDuration = 3.5,
  maxDuration = 9.5,
  angle = 215,
  className,
}: MeteorsProps) {
  // Deterministic layout prevents SSR/CSR hydration mismatch; positive 215deg + translateX(-950px) streaks diagonally down-right across the viewport
  const meteorStyles = useMemo<React.CSSProperties[]>(() => {
    return Array.from({ length: number }, (_, idx) => {
      const seed1 = ((idx * 37 + 11) % 100) / 100;
      const seed2 = ((idx * 53 + 29) % 100) / 100;
      const seed3 = ((idx * 71 + 7) % 100) / 100;
      const seed4 = ((idx * 19 + 5) % 100) / 100;

      const leftPercent = Math.round(seed1 * 120) - 20;
      const topPercent = Math.round(seed4 * 40) - 10;
      const delay = (minDelay + seed2 * (maxDelay - minDelay)).toFixed(2);
      const duration = (minDuration + seed3 * (maxDuration - minDuration)).toFixed(2);

      return {
        ['--meteor-angle' as string]: `${angle}deg`,
        top: `${topPercent}%`,
        left: `${leftPercent}%`,
        animationDelay: `${delay}s`,
        animationDuration: `${duration}s`,
      };
    });
  }, [number, minDelay, maxDelay, minDuration, maxDuration, angle]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
    >
      {meteorStyles.map((style, idx) => (
        <span
          key={idx}
          style={style}
          className={cn(
            'meteor-streak pointer-events-none absolute h-[2px] w-[2px] rounded-full',
            className
          )}
        >
          <span className="meteor-tail pointer-events-none absolute top-1/2 left-0 -z-10 h-[1.5px] w-[72px] -translate-y-1/2" />
        </span>
      ))}
    </div>
  );
}
