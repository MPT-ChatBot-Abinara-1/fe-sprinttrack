'use client';

import React, { useCallback, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface MagicCardProps extends React.HTMLAttributes<HTMLDivElement> {
  gradientSize?: number;
  gradientColor?: string;
  gradientOpacity?: number;
  gradientFrom?: string;
  gradientTo?: string;
}

export function MagicCard({
  children,
  className,
  gradientSize = 220,
  gradientColor = '#262626',
  gradientOpacity = 0.85,
  gradientFrom = '#7C5CFF',
  gradientTo = '#B9A6F7',
  ...props
}: MagicCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = cardRef.current?.getBoundingClientRect();
      if (!rect) return;
      setCoords({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    },
    []
  );

  const handlePointerLeave = useCallback(() => {
    setCoords(null);
  }, []);

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'group relative rounded-[18px] p-[1px] overflow-hidden bg-[var(--border-strong)]',
        className
      )}
      {...props}
    >
      {/* Interactive gradient border highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 motion-reduce:hidden"
        style={{
          opacity: coords ? 1 : 0,
          background: coords
            ? `radial-gradient(${gradientSize}px circle at ${coords.x}px ${coords.y}px, ${gradientFrom}, ${gradientTo}, transparent 80%)`
            : undefined,
        }}
      />

      {/* Inner surface */}
      <div className="relative z-10 rounded-[17px] bg-[var(--surface-2)] overflow-hidden">
        {/* Pointer spotlight fill */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300 motion-reduce:hidden"
          style={{
            opacity: coords ? gradientOpacity : 0,
            background: coords
              ? `radial-gradient(${gradientSize}px circle at ${coords.x}px ${coords.y}px, ${gradientColor}, transparent 75%)`
              : undefined,
          }}
        />
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
