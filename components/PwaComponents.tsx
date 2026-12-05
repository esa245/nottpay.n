'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useTelecom } from './TelecomContext';

export function PWAInstallButton({
  variant = 'banner',
}: {
  variant?: 'banner' | 'sidebar' | 'profile';
}) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const { toast, copyText, tr } = useTelecom();
  const [guideOpen, setGuideOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled) {
    if (variant === 'profile') {
      return (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 flex items-center gap-3 text-xs">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div>
            <div className="font-bold text-[var(--text)]">
              {tr('NOTTPAY অ্যাপ ইনস্টল করা আছে', 'NOTTPAY App Installed')}
            </div>
            <div className="text-[var(--muted)]">
              {tr('আপনি এখন অ্যাপ মোডে ব্যবহার করছেন।', 'Running in standalone app mode.')}
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  if (variant === 'banner' && dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        toast(tr('NOTTPAY অ্যাপ সফলভাবে ইনস্টল হচ্ছে!', 'Installing NOTTPAY app!'), 'ok');
        return;
      }
      if (outcome === 'dismissed') return;
    }
    setGuideOpen(true);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      {variant === 'banner' && (
        <div className="glass-card p-3.5 sm:p-4 flex items-center justify-between gap-3 border border-[var(--p)]/30">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
            >
              <Smartphone className="h-5 w-5 text-[var(--neon-green)]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-sm text-[var(--text)]">
                  {tr('NOTTPAY অ্যাপ ডাউনলোড', 'Install NOTTPAY App')}
                </span>
                <span className="bonus-card rounded-full px-2 py-0.5 text-[10px] font-extrabold">
                  {tr('এমবি ছাড়া', 'Zero MB')}
                </span>
              </div>
              <p className="text-xs text-[var(--muted)] truncate">
                {tr(
                  'কোনো ফাইল ডাউনলোড ছাড়াই হোম স্ক্রিনে অ্যাপ ইনস্টল করুন',
                  'Add to Home Screen with zero extra download'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white shadow-sm transition-transform active:scale-95"
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
            >
              <Download className="h-3.5 w-3.5 text-[var(--neon-green)]" />
              <span>{tr('ইনস্টল', 'Install')}</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label={tr('বাদ দিন', 'Dismiss')}
              className="h-8 w-8 flex items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--bg)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 py-2.5 px-3 text-xs font-bold text-white hover:bg-white/15 transition-colors"
        >
          <Download className="h-4 w-4 text-[var(--neon-green)]" />
          <span>{tr('অ্যাপ ডাউনলোড (এমবি ছাড়া)', 'Install App (Zero MB)')}</span>
        </button>
      )}

      {variant === 'profile' && (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="w-full rounded-2xl border border-[var(--p)]/35 bg-[color-mix(in_srgb,var(--p)_8%,var(--card))] p-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:border-[var(--p)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
            >
              <Download className="h-5 w-5 text-[var(--neon-green)]" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-[var(--text)]">
                {tr(
                  'NOTTPAY অ্যাপ হিসেবে ইনস্টল করুন (এমবি ছাড়া)',
                  'Install NOTTPAY App (Zero MB)'
                )}
              </div>
              <div className="text-xs text-[var(--muted)]">
                {tr(
                  'সরাসরি মোবাইল বা কম্পিউটারের হোম স্ক্রিনে যোগ করুন',
                  'Add directly to your phone or desktop Home Screen'
                )}
              </div>
            </div>
          </div>
          <span
            className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
            style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
          >
            {tr('ডাউনলোড', 'Install')}
          </span>
        </button>
      )}

      {/* Guided Install Modal (iOS Safari / Manual Browser Menu) */}
      <AnimatePresence>
        {guideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setGuideOpen(false)}
            className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 space-y-4"
            >
              <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-2xl text-white"
                    style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                  >
                    <Download className="h-5 w-5 text-[var(--neon-green)]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">
                      {tr('NOTTPAY অ্যাপ ইনস্টল', 'Install NOTTPAY App')}
                    </h3>
                    <p className="text-[11px] text-[var(--muted)]">
                      {tr('এমবি ছাড়াই হোম স্ক্রিনে অ্যাপ সেটআপ', 'Quick Home Screen app setup with 0 MB')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {isIOS ? (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 text-xs space-y-2.5 leading-relaxed">
                  <div className="font-bold text-sm text-[var(--text)]">
                    {tr('iPhone / iPad (Safari) তে ইনস্টল নিয়ম:', 'How to install on iPhone / iPad (Safari):')}
                  </div>
                  <div className="flex items-start gap-2">
                    <Share className="h-4 w-4 text-[var(--p)] shrink-0 mt-0.5" />
                    <span>
                      {tr(
                        '১. Safari ব্রাউজারের নিচের Share আইকনে ট্যাপ করুন।',
                        '1. Tap the Share icon at the bottom of Safari.'
                      )}
                    </span>
                  </div>
                  <div>
                    {tr(
                      '২. নিচে স্ক্রল করে Add to Home Screen চাপুন।',
                      '2. Scroll down and tap Add to Home Screen.'
                    )}
                  </div>
                  <div>
                    {tr(
                      '৩. উপরে Add চাপলেই NOTTPAY অ্যাপ তৈরি হয়ে যাবে।',
                      '3. Tap Add at the top right to install NOTTPAY.'
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 text-xs space-y-2.5 leading-relaxed">
                  <div className="font-bold text-sm text-[var(--text)]">
                    {tr('Android / Chrome-এ ইনস্টল নিয়ম:', 'How to install on Android / Chrome:')}
                  </div>
                  {isInIframe && currentUrl && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-300 space-y-1.5">
                      <div>
                        {tr(
                          'আপনি এখন প্রিভিউ ফ্রেমের ভেতরে আছেন। এমবি ছাড়া ইনস্টল করতে লিংকটি কপি করে সরাসরি Chrome ব্রাউজারে খুলুন:',
                          'You are currently inside a preview frame. Copy and open the URL directly in Chrome to install:'
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(currentUrl)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--card)] border border-[var(--line)] px-2.5 py-1 font-num font-bold text-[11px] text-[var(--text)]"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{tr('অ্যাপ লিংক কপি করুন', 'Copy App Link')}</span>
                      </button>
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <MoreVertical className="h-4 w-4 text-[var(--p)] shrink-0 mt-0.5" />
                    <span>
                      {tr(
                        '১. Chrome ব্রাউজারের উপরে ডানে থাকা তিন ডট (⋮) মেনুতে ট্যাপ করুন।',
                        '1. Tap the three-dot (⋮) menu in the top-right corner of Chrome.'
                      )}
                    </span>
                  </div>
                  <div>
                    {tr(
                      '২. Install app অথবা Add to Home screen অপশনে চাপুন।',
                      '2. Tap Install app or Add to Home screen.'
                    )}
                  </div>
                  <div>
                    {tr(
                      '৩. Install বাটনে চাপলেই কোনো এমবি খরচ ছাড়াই অ্যাপটি মোবাইলে চলে আসবে!',
                      '3. Tap Install and NOTTPAY appears on your device instantly!'
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full min-h-[44px] rounded-2xl font-bold text-white"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {tr('ঠিক আছে', 'Got It')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
