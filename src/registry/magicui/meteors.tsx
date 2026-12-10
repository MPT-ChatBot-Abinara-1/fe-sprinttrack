'use client';

import React, { useEffect, useState } from 'react';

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

export const Meteors = ({
  number = 20,
  minDelay = 0.2,
  maxDelay = 1.2,
  minDuration = 2,
  maxDuration = 10,
  angle = 215,
  className,
}: MeteorsProps) => {
  const [meteorStyles, setMeteorStyles] = useState<Array<React.CSSProperties>>(
    []
  );

  useEffect(() => {
    const styles = [...new Array(number)].map(() => ({
      ['--angle' as string]: `${angle}deg`,
      top: '-5%',
      left: `calc(0% + ${Math.floor(Math.random() * window.innerWidth)}px)`,
      animationDelay: `${Math.random() * (maxDelay - minDelay) + minDelay}s`,
      animationDuration: `${Math.floor(Math.random() * (maxDuration - minDuration) + minDuration)}s`,
    }));
    setMeteorStyles(styles);
  }, [number, minDelay, maxDelay, minDuration, maxDuration, angle]);

  return (
    <>
      {[...meteorStyles].map((style, idx) => (
        // Meteor Head
        <span
          key={idx}
          aria-hidden="true"
          style={{ ...style }}
          className={cn(
            'animate-meteor motion-reduce:hidden pointer-events-none absolute h-0.5 w-0.5 rotate-[var(--angle)] rounded-full bg-zinc-600 shadow-[0_0_0_1px_rgba(15,23,42,0.12)] dark:bg-zinc-300 dark:shadow-[0_0_0_1px_#ffffff20]',
            className
          )}
        >
          {/* Meteor Tail */}
          <div className="pointer-events-none absolute top-1/2 -z-10 h-px w-[50px] -translate-y-1/2 bg-gradient-to-r from-zinc-600/80 dark:from-zinc-300/90 to-transparent" />
        </span>
      ))}
    </>
  );
};
