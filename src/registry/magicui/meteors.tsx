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
  number = 24,
  minDelay = 0.2,
  maxDelay = 3.2,
  minDuration = 3,
  maxDuration = 9,
  angle = 215,
  className,
}: MeteorsProps) {
  // Deterministic pseudo-random layout avoids SSR/CSR hydration mismatch
  const meteorStyles = useMemo<React.CSSProperties[]>(() => {
    return Array.from({ length: number }, (_, idx) => {
      const seed1 = ((idx * 37 + 13) % 100) / 100;
      const seed2 = ((idx * 53 + 29) % 100) / 100;
      const seed3 = ((idx * 71 + 7) % 100) / 100;

      const leftPercent = Math.round(seed1 * 110) - 5;
      const delay = (minDelay + seed2 * (maxDelay - minDelay)).toFixed(2);
      const duration = (minDuration + seed3 * (maxDuration - minDuration)).toFixed(2);

      return {
        ['--meteor-angle' as string]: `${-angle}deg`,
        top: '-8%',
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
            'animate-meteor pointer-events-none absolute h-0.5 w-0.5 rotate-[var(--meteor-angle)] rounded-full bg-slate-500/80 dark:bg-[#B9A6F7] shadow-[0_0_0_1px_rgba(124,92,255,0.2)]',
            className
          )}
        >
          <span className="pointer-events-none absolute top-1/2 -z-10 h-[1px] w-[54px] -translate-y-1/2 bg-gradient-to-r from-slate-500/75 dark:from-[#B9A6F7]/85 to-transparent" />
        </span>
      ))}
    </div>
  );
}
