'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { isActiveWindow, toSafeLink } from '@/lib/constants';
import type { Banner } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { SafeBannerImage } from './BrandMedia';

function Countdown({ endAt }: { endAt: string }) {
  const [parts, setParts] = useState<{ d: number; h: number; m: number; s: number } | null>(null);

  useEffect(() => {
    const update = () => {
      const ms = Date.parse(endAt) - Date.now();
      if (!(ms > 0)) {
        setParts(null);
        return;
      }
      const totalSec = Math.floor(ms / 1000);
      setParts({
        d: Math.floor(totalSec / 86400),
        h: Math.floor((totalSec % 86400) / 3600),
        m: Math.floor((totalSec % 3600) / 60),
        s: totalSec % 60,
      });
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [endAt]);

  if (!parts) return null;

  return (
    <div className="absolute right-3 bottom-2.5 z-10 flex items-center gap-1 font-num text-xs font-semibold text-white">
      {parts.d > 0 && (
        <span className="rounded-md bg-black/55 px-1.5 py-0.5 backdrop-blur-xs">
          {parts.d}d
        </span>
      )}
      <span className="rounded-md bg-black/55 px-1.5 py-0.5 backdrop-blur-xs">
        {String(parts.h).padStart(2, '0')}h
      </span>
      <span className="rounded-md bg-black/55 px-1.5 py-0.5 backdrop-blur-xs">
        {String(parts.m).padStart(2, '0')}m
      </span>
      <span className="rounded-md bg-black/55 px-1.5 py-0.5 backdrop-blur-xs">
        {String(parts.s).padStart(2, '0')}s
      </span>
    </div>
  );
}

export function BannerSlider() {
  const { banners, C, navigate, tr } = useTelecom();
  const activeBanners = useMemo(() => banners.filter(isActiveWindow), [banners]);
  const [idx, setIdx] = useState(0);
  const touchStartX = useRef(0);

  const safeIdx = activeBanners.length > 0 ? idx % activeBanners.length : 0;
  const speed = Math.max(2000, Number(C('bannerSpeed')) || 4500);
  const animType = C('bannerAnim');

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % activeBanners.length);
    }, speed);
    return () => clearInterval(timer);
  }, [activeBanners.length, speed]);

  if (activeBanners.length === 0) return null;

  const handleBannerClick = (b: Banner) => {
    const v = b.linkValue || '';
    const lt = b.linkType || 'none';
    if (lt === 'operator' && v) navigate(`#/offers/${v}`);
    else if (lt === 'offers') navigate('#/offers');
    else if (lt === 'deposit') navigate('#/deposit');
    else if (lt === 'refer') navigate('#/refer');
    else if (lt === 'recharge') navigate('#/recharge');
    else if (lt === 'url' && v) {
      const a = document.createElement('a');
      a.href = toSafeLink(v);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  return (
    <div
      className="relative overflow-hidden rounded-2xl aspect-[16/6.8] bg-[var(--card)] border border-[var(--line)] shadow-sm touch-pan-y select-none"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (activeBanners.length <= 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(dx) > 40) {
          setIdx((prev) => (prev + (dx < 0 ? 1 : -1) + activeBanners.length) % activeBanners.length);
        }
      }}
    >
      {activeBanners.map((b, i) => {
        const isCurrent = i === safeIdx;
        const transitionClass =
          animType === 'slide'
            ? isCurrent
              ? 'translate-x-0 opacity-100 z-20'
              : i < safeIdx
              ? '-translate-x-full opacity-0 z-10 pointer-events-none'
              : 'translate-x-full opacity-0 z-10 pointer-events-none'
            : isCurrent
            ? 'opacity-100 scale-100 z-20'
            : 'opacity-0 scale-105 z-10 pointer-events-none';

        return (
          <div
            key={b.id}
            role="button"
            tabIndex={isCurrent ? 0 : -1}
            onClick={() => handleBannerClick(b)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleBannerClick(b);
            }}
            className={`absolute inset-0 cursor-pointer transition-all duration-500 ease-out ${
              b.shine !== false ? 'banner-shine' : ''
            } ${transitionClass}`}
          >
            {b.imageUrl ? (
              <SafeBannerImage
                src={b.imageUrl}
                alt={b.title || 'Promotional banner'}
                fallbackTitle={b.title}
                className="h-full w-full object-cover block"
              />
            ) : (
              <div
                className="relative flex h-full w-full flex-col justify-center gap-1 px-5 py-4 text-white overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${b.bg1 || C('primaryColor')}, ${
                    b.bg2 || C('secondaryColor')
                  })`,
                }}
              >
                <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15" />
                <div className="pointer-events-none absolute right-12 -bottom-14 h-28 w-28 rounded-full bg-white/10" />
                <h3 className="relative z-10 max-w-[75%] text-lg sm:text-xl font-bold leading-tight drop-shadow-xs">
                  {b.title || ''}
                </h3>
                {b.subtitle && (
                  <p className="relative z-10 max-w-[75%] text-xs sm:text-sm text-white/95 line-clamp-2">
                    {b.subtitle}
                  </p>
                )}
                {b.buttonText && (
                  <span className="relative z-10 mt-1.5 self-start rounded-full bg-white px-4 py-1 text-xs font-bold text-slate-900 shadow-md">
                    {b.buttonText}
                  </span>
                )}
              </div>
            )}

            {b.showTimer && b.endAt && <Countdown endAt={b.endAt} />}
          </div>
        );
      })}

      {activeBanners.length > 1 && (
        <div className="absolute bottom-2 left-0 right-0 z-30 flex justify-center gap-1.5">
          {activeBanners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-label={tr(`স্লাইড ${i + 1}`, `Slide ${i + 1}`)}
              onClick={(e) => {
                e.stopPropagation();
                setIdx(i);
              }}
              className={`h-1.5 rounded-full transition-all ${
                i === safeIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/60 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
