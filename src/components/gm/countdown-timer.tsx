'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface CountdownTimerProps {
  targetDate?: string | null;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export default function CountdownTimer({
  targetDate = null,
}: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    if (!targetDate) return;

    const target = new Date(targetDate).getTime();
    if (Number.isNaN(target)) return;

    const updateCountdown = () => {
      const difference = target - Date.now();

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        setIsFinished(true);
        return;
      }

      setIsFinished(false);
      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / (1000 * 60)) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return (
    <div className="bg-[var(--surface-1)] rounded-[18px] border border-[var(--border-subtle)] p-5">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="text-[var(--accent-ink)]" size={18} strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
          Competition Countdown
        </h2>
      </div>

      {!targetDate ? (
        <p className="text-[12px] text-amber-700 dark:text-[#F59E42]">
          Tanggal kompetisi belum ditentukan.
        </p>
      ) : Number.isNaN(new Date(targetDate).getTime()) ? (
        <p className="text-[12px] text-red-600 dark:text-[#F0615E]">
          Tanggal kompetisi tidak valid.
        </p>
      ) : isFinished ? (
        <p className="text-[13px] font-medium text-emerald-700 dark:text-[#4ADE80]">
          Kompetisi telah dimulai!
        </p>
      ) : !timeLeft ? (
        <div className="grid grid-cols-4 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[68px] rounded-[12px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2.5 text-center">
          {[
            { label: 'Hari', value: timeLeft.days },
            { label: 'Jam', value: timeLeft.hours },
            { label: 'Menit', value: timeLeft.minutes },
            { label: 'Detik', value: timeLeft.seconds },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-[var(--surface-2)] border border-[var(--border-subtle)] rounded-[12px] p-3"
            >
              <p className="text-[20px] font-semibold text-[var(--accent-ink)] tabular-nums">
                {String(item.value).padStart(2, '0')}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
