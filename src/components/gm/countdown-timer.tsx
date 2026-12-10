'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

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
    <div className="bg-[#0E0E15] rounded-[18px] border border-white/[0.06] p-5">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="text-[#B9A6F7]" size={18} strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-[14px] font-medium text-white">Competition Countdown</h2>
      </div>

      {!targetDate ? (
        <p className="text-[12px] text-[#F59E42]">Tanggal kompetisi belum ditentukan.</p>
      ) : Number.isNaN(new Date(targetDate).getTime()) ? (
        <p className="text-[12px] text-[#F0615E]">Tanggal kompetisi tidak valid.</p>
      ) : isFinished ? (
        <p className="text-[13px] font-medium text-[#4ADE80]">Kompetisi telah dimulai!</p>
      ) : !timeLeft ? (
        <p className="text-[12px] text-white/55">Menghitung mundur...</p>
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
              className="bg-[#12121A] border border-white/[0.06] rounded-[12px] p-3"
            >
              <p className="text-[20px] font-semibold text-[#B9A6F7] tabular-nums">
                {String(item.value).padStart(2, '0')}
              </p>
              <p className="text-[11px] text-white/55 mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
