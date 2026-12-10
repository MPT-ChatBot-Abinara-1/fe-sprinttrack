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
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
        });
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
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="text-blue-700" size={22} aria-hidden="true" />
        <h2 className="font-semibold text-gray-900">
          Competition Countdown
        </h2>
      </div>

      {!targetDate ? (
        <p className="text-sm text-amber-900">
          Tanggal kompetisi belum ditentukan.
        </p>
      ) : Number.isNaN(new Date(targetDate).getTime()) ? (
        <p className="text-sm text-red-700">
          Tanggal kompetisi tidak valid.
        </p>
      ) : isFinished ? (
        <p className="text-sm font-semibold text-emerald-800">
          Kompetisi telah dimulai!
        </p>
      ) : !timeLeft ? (
        <p className="text-sm text-gray-600">
          Menghitung mundur...
        </p>
      ) : (
        <div className="grid grid-cols-4 gap-2 text-center" aria-live="off">
          {[
            { label: 'Hari', value: timeLeft.days },
            { label: 'Jam', value: timeLeft.hours },
            { label: 'Menit', value: timeLeft.minutes },
            { label: 'Detik', value: timeLeft.seconds },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-blue-50 border border-blue-100 rounded-lg p-3"
            >
              <p className="text-xl font-bold text-blue-800 tabular-nums">
                {String(item.value).padStart(2, '0')}
              </p>
              <p className="text-xs font-medium text-gray-700">{item.label}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
