/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState } from 'react';

interface LogoBoxProps {
  url?: string;
  fallbackUrl?: string;
  name?: string;
  color?: string;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
  paddingClass?: string;
}

export function LogoBox({
  url,
  fallbackUrl,
  name,
  color,
  sizeClass = 'h-11 w-11',
  textClass = 'text-base',
  roundedClass = 'rounded-full',
  paddingClass = 'p-0.5',
}: LogoBoxProps) {
  const [failedPrimary, setFailedPrimary] = useState('');
  const [failedFallback, setFailedFallback] = useState('');
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  const activeSrc =
    url && failedPrimary !== url
      ? url
      : fallbackUrl && failedFallback !== fallbackUrl
      ? fallbackUrl
      : '';
  const showImage = Boolean(activeSrc);

  return (
    <div
      className={`${sizeClass} ${roundedClass} flex shrink-0 items-center justify-center overflow-hidden font-bold text-white shadow-xs`}
      style={showImage ? { backgroundColor: '#ffffff' } : { backgroundColor: color || 'var(--p)' }}
    >
      {showImage ? (
        <img
          src={activeSrc}
          alt={name || 'Logo'}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            if (activeSrc === url) setFailedPrimary(url || '');
            else if (activeSrc === fallbackUrl) setFailedFallback(fallbackUrl || '');
          }}
          className={`h-full w-full object-cover ${paddingClass}`}
        />
      ) : (
        <span className={textClass}>{initial}</span>
      )}
    </div>
  );
}

interface SafeBannerImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeBannerImage({
  src,
  alt,
  className = '',
  fallbackTitle = '',
}: SafeBannerImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center p-4 text-white"
        style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
      >
        <span className="text-lg font-bold text-center">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function ScreenshotImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return null;

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
