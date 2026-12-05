'use client';

import React from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { useTelecom } from './TelecomContext';

interface InnerTopBarProps {
  title: string;
  backTo?: string;
  subtitle?: string;
}

export function InnerTopBar({ title, backTo = '#/', subtitle }: InnerTopBarProps) {
  const { navigate, tr } = useTelecom();

  return (
    <div>
      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between px-3 text-white shadow-xs md:rounded-t-3xl md:mx-6 md:mt-4"
        style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
      >
        <button
          type="button"
          onClick={() => navigate(backTo)}
          aria-label={tr('পিছনে যান', 'Go back')}
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15 active:bg-white/25 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <h1 className="flex-1 text-center text-base sm:text-lg font-bold truncate px-2">
          {title}
        </h1>

        <button
          type="button"
          onClick={() => navigate('#/support')}
          aria-label={tr('সাপোর্ট', 'Support')}
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15 active:bg-white/25 transition-colors"
        >
          <Send className="h-5 w-5" />
        </button>
      </header>

      {subtitle && (
        <div
          className="text-center text-xs sm:text-sm text-white/95 px-4 pt-1 pb-9 rounded-b-[28px] md:mx-6"
          style={{
            background:
              'linear-gradient(135deg, color-mix(in srgb, var(--p) 92%, #fff), color-mix(in srgb, var(--p2) 92%, #fff))',
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
}
