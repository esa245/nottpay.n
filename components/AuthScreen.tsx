'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Gift, Globe, ShieldCheck, Smartphone, Sparkles, Store, X } from 'lucide-react';
import { useTelecom } from './TelecomContext';
import { formatTk, isValidGlobalPhone } from '@/lib/constants';
import { LogoBox } from './BrandMedia';

function getInitialRef(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (new URLSearchParams(window.location.search).get('ref') || '').toUpperCase();
  } catch {
    return '';
  }
}

export function AuthScreen() {
  const { C, loginUser, registerUser, toast, lang, toggleLang, tr } = useTelecom();
  const [refCode, setRefCode] = useState<string>(() => getInitialRef());
  const [mode, setMode] = useState<'login' | 'register'>(() =>
    getInitialRef() ? 'register' : 'login'
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  // Separate Agent Application Modal state
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [agName, setAgName] = useState('');
  const [agAddress, setAgAddress] = useState('');
  const [agShop, setAgShop] = useState('');
  const [agPhone, setAgPhone] = useState('');
  const [agPass, setAgPass] = useState('');
  const [agBusy, setAgBusy] = useState(false);

  const signupBonus = Number(C('signupBonus')) || 0;
  const refSignupBonus = Number(C('refSignupBonus')) || 0;
  const referrerReward = Number(C('referrerReward')) || 0;
  const hasRefCode = refCode.trim().length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = phone.trim();
    if (!isValidGlobalPhone(cleanPhone)) {
      toast(
        tr(
          'সঠিক মোবাইল নম্বর দিন (৭-১৫ সংখ্যা, যেমন +1... বা 01XXXXXXXXX)',
          'Enter a valid mobile number (7–15 digits, e.g. +1... or 01XXXXXXXXX)'
        ),
        'err'
      );
      return;
    }
    if (pass.length < 6) {
      toast(tr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', 'Password must be at least 6 characters'), 'err');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        await registerUser(name, cleanPhone, pass, refCode);
      } else {
        await loginUser(cleanPhone, pass);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string; message?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      if (/email-already/.test(code)) {
        toast(tr('এই নম্বরে অ্যাকাউন্ট আছে, লগইন করুন', 'An account already exists with this number. Please log in.'), 'err');
      } else if (/invalid-credential|wrong-password|user-not-found/.test(code)) {
        toast(tr('নম্বর বা পাসওয়ার্ড ভুল', 'Invalid phone number or password'), 'err');
      } else if (/weak/.test(code)) {
        toast(tr('পাসওয়ার্ড আরও শক্ত দিন', 'Choose a stronger password'), 'err');
      } else if (/too-many/.test(code)) {
        toast(tr('অনেকবার চেষ্টা করেছেন, কিছুক্ষণ পর আবার', 'Too many attempts, please try again later'), 'err');
      } else {
        toast(tr('ব্যর্থ: ', 'Failed: ') + (msg || code), 'err');
      }
      setBusy(false);
    }
  }

  async function handleAgentSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = agPhone.trim();
    if (agName.trim().length < 2) {
      toast(tr('আপনার পুরো নাম দিন', 'Enter your full name'), 'err');
      return;
    }
    if (agAddress.trim().length < 5) {
      toast(
        tr('আপনার পুরো ঠিকানা দিন (গ্রাম/বাড়ি, থানা, জেলা)', 'Enter your full address (City, State, Country)'),
        'err'
      );
      return;
    }
    if (!isValidGlobalPhone(cleanPhone)) {
      toast(tr('সঠিক মোবাইল নম্বর দিন (৭-১৫ সংখ্যা)', 'Enter a valid mobile number (7–15 digits)'), 'err');
      return;
    }
    if (agPass.length < 6) {
      toast(tr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', 'Password must be at least 6 characters'), 'err');
      return;
    }

    setAgBusy(true);
    try {
      await registerUser(agName, cleanPhone, agPass, '', {
        applyAgent: true,
        fullAddress: agAddress,
        shopName: agShop,
      });
    } catch (err: unknown) {
      const code = (err as { code?: string; message?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      if (/email-already/.test(code)) {
        toast(
          tr(
            'এই নম্বরে অ্যাকাউন্ট আছে — লগইন করে সেটিংস থেকে এজেন্ট আবেদন করুন',
            'Account already exists — please log in and apply from Home'
          ),
          'err'
        );
      } else if (/weak/.test(code)) {
        toast(tr('পাসওয়ার্ড আরও শক্ত দিন', 'Choose a stronger password'), 'err');
      } else {
        toast(tr('আবেদন ব্যর্থ: ', 'Application failed: ') + (msg || code), 'err');
      }
      setAgBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col lg:grid lg:grid-cols-12">
      {/* Brand Hero Panel */}
      <div
        className="relative overflow-hidden text-white px-6 pt-10 pb-24 lg:pb-12 lg:col-span-6 lg:flex lg:flex-col lg:justify-center lg:px-14"
        style={{
          background: 'linear-gradient(135deg, var(--primary-dark), var(--primary), var(--purple))',
          borderRadius: '0 0 36px 36px',
        }}
      >
        <div
          className="pointer-events-none absolute -right-14 -top-20 h-52 w-52 rounded-full opacity-35 blur-2xl"
          style={{ background: 'var(--neon-purple)' }}
        />
        <div
          className="pointer-events-none absolute -left-12 -bottom-14 h-40 w-40 rounded-full opacity-20 blur-xl"
          style={{ background: 'var(--neon-green)' }}
        />

        {/* Language Toggle Top-Right */}
        <button
          type="button"
          onClick={toggleLang}
          className="absolute right-4 top-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs transition-colors"
        >
          <Globe className="h-3.5 w-3.5 text-[var(--neon-green)]" />
          <span className="font-num">{lang === 'en' ? 'EN · বাংলা' : 'বাংলা · EN'}</span>
        </button>

        <div className="relative z-10 max-w-md mx-auto lg:mx-0 text-center lg:text-left">
          <div className="mx-auto lg:mx-0 mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-white shadow-xl overflow-hidden">
            <LogoBox
              url={C('logoUrl')}
              fallbackUrl="/logo.png"
              name={C('siteName')}
              sizeClass="h-20 w-20"
              textClass="text-3xl text-[var(--primary)]"
              roundedClass="rounded-3xl"
              paddingClass="p-0"
              color="#ffffff"
            />
          </div>
          <h1 className="font-num text-2xl lg:text-4xl font-bold tracking-tight">
            {C('siteName')}
          </h1>
          <p className="mt-1.5 text-sm lg:text-base text-white/90">
            {C('tagline')}
          </p>

          <div className="hidden lg:grid grid-cols-1 gap-3 mt-8 text-left">
            <div className="flex items-center gap-3 rounded-2xl bg-white/12 px-4 py-3 backdrop-blur-xs">
              <Smartphone className="h-5 w-5 shrink-0 text-[var(--neon-green)]" />
              <span className="text-sm font-medium">
                {tr(
                  'সব অপারেটরে তাৎক্ষণিক মোবাইল রিচার্জ ও ড্রাইভ অফার',
                  'Instant mobile recharge, bundle offers & global wallet transfers'
                )}
              </span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-white/12 px-4 py-3 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--neon-green)]" />
              <span className="text-sm font-medium">
                {tr(
                  'নিরাপদ ডিজিটাল ওয়ালেট, P2P ট্রেডিং ও QR লেনদেন সুবিধা',
                  'Secure digital wallet, global P2P marketplace & instant QR pay'
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Classic User Auth Form */}
      <div className="px-4 -mt-14 pb-10 lg:mt-0 lg:col-span-6 lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-10 relative z-20 space-y-3">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-md mx-auto glass-card p-6"
        >
          <div className="grid grid-cols-2 rounded-2xl bg-[var(--bg)] p-1 mb-5">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[var(--card)] text-[var(--p)] shadow-xs'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {tr('লগইন', 'Sign In')}
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`min-h-[44px] rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-[var(--card)] text-[var(--p)] shadow-xs'
                  : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {tr('রেজিস্ট্রেশন', 'Create Account')}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5 ml-0.5">
                  {tr('আপনার নাম', 'Full Name')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={tr('পূর্ণ নাম', 'Your full name')}
                  className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none transition focus:border-[var(--p)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--p)_14%,transparent)]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5 ml-0.5">
                {tr('মোবাইল নম্বর (যেকোনো দেশ)', 'Mobile Number (Any Country)')}
              </label>
              <input
                type="tel"
                inputMode="tel"
                maxLength={18}
                required
                autoComplete="username"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 234 5678 / 01XXXXXXXXX"
                className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none transition focus:border-[var(--p)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--p)_14%,transparent)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5 ml-0.5">
                {tr('পাসওয়ার্ড', 'Password')}
              </label>
              <input
                type="password"
                minLength={6}
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder={tr('কমপক্ষে ৬ অক্ষর', 'Minimum 6 characters')}
                className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none transition focus:border-[var(--p)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--p)_14%,transparent)]"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5 ml-0.5">
                  {tr('রেফার কোড (ঐচ্ছিক)', 'Referral Code (Optional)')}
                </label>
                <input
                  type="text"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="font-num uppercase w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none transition focus:border-[var(--p)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--p)_14%,transparent)]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, var(--p), var(--p2))',
              }}
            >
              {busy
                ? tr('অপেক্ষা করুন...', 'Please wait...')
                : mode === 'register'
                ? tr('অ্যাকাউন্ট খুলুন', 'Create Account')
                : tr('লগইন করুন', 'Sign In')}
            </button>
          </form>

          {mode === 'register' && (signupBonus > 0 || refSignupBonus > 0) && (
            <div className="bonus-card mt-4 flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm shadow-xs">
              <Gift className="h-4 w-4 shrink-0 mt-0.5 text-[#008E3E]" />
              <div className="min-w-0 leading-snug">
                <div className="font-bold">
                  {hasRefCode
                    ? tr(
                        `রেফার কোডে একটিভ করলে মূল ব্যালেন্সে ${formatTk(refSignupBonus)} পাবেন!`,
                        `Get ${formatTk(refSignupBonus)} in Main Balance with referral code!`
                      )
                    : tr(
                        `অ্যাকাউন্ট একটিভ করলে মূল ব্যালেন্সে ${formatTk(signupBonus)} পাবেন`,
                        `Get ${formatTk(signupBonus)} in Main Balance on activation`
                      )}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold opacity-85">
                  {tr(
                    `রেফার কোডে ${formatTk(refSignupBonus)} · কোড ছাড়া ${formatTk(signupBonus)} · শেয়ার করলে ${formatTk(referrerReward)}`,
                    `With ref code: ${formatTk(refSignupBonus)} · No code: ${formatTk(signupBonus)} · Share reward: ${formatTk(referrerReward)}`
                  )}
                </div>
              </div>
            </div>
          )}

          {mode === 'login' && (
            <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-[var(--muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--p)]" />
              <span>
                {tr(
                  'আপনার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন',
                  'Sign in using your registered phone number & password'
                )}
              </span>
            </div>
          )}
        </motion.div>

        {/* Separate Agent Application Trigger */}
        <div className="w-full max-w-md mx-auto text-center">
          <button
            type="button"
            onClick={() => setAgentModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-500/35 bg-[var(--card)] px-4 py-2.5 text-xs font-bold text-amber-700 dark:text-amber-300 shadow-xs hover:border-amber-500 transition-colors"
          >
            <Store className="h-4 w-4" />
            <span>
              {tr('এজেন্ট হতে চান? এজেন্ট ফরম পূরণ করুন', 'Want to become an Agent? Apply now')}
            </span>
          </button>
        </div>
      </div>

      {/* Dedicated Agent Application Modal */}
      <AnimatePresence>
        {agentModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAgentModalOpen(false)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Store className="h-5 w-5 text-amber-500" />
                  <span>{tr('এজেন্ট আবেদন ফরম', 'Agent Application Form')}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setAgentModalOpen(false)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs text-[var(--muted)] mb-4 leading-relaxed">
                {tr(
                  'এজেন্ট হতে আপনার পুরো নাম ও পুরো ঠিকানা দিয়ে ফরম জমা দিন। আবেদন পেন্ডিং থাকবে এবং এডমিন একসেপ্ট করলে আপনি এজেন্ট হবেন।',
                  'Submit your full name and address to apply as an Agent. Your application will be reviewed and approved by Admin.'
                )}
              </p>

              <form onSubmit={handleAgentSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('আপনার পুরো নাম *', 'Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={agName}
                    onChange={(e) => setAgName(e.target.value)}
                    placeholder={tr('পূর্ণ নাম লিখুন', 'Enter full name')}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('পুরো ঠিকানা *', 'Full Address *')}
                  </label>
                  <textarea
                    rows={2}
                    required
                    maxLength={220}
                    value={agAddress}
                    onChange={(e) => setAgAddress(e.target.value)}
                    placeholder={tr('বাড়ি/গ্রাম, ডাকঘর, থানা/উপজেলা, জেলা', 'Street, City, State, Country')}
                    className="w-full rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('দোকান / বিজনেসের নাম (ঐচ্ছিক)', 'Shop / Business Name (Optional)')}
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={agShop}
                    onChange={(e) => setAgShop(e.target.value)}
                    placeholder={tr('যেমন: ভাই ভাই টেলিকম', 'e.g. Global Express Store')}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('মোবাইল নম্বর (যেকোনো দেশ) *', 'Mobile Number (Any Country) *')}
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={18}
                    required
                    value={agPhone}
                    onChange={(e) => setAgPhone(e.target.value)}
                    placeholder="+1 555... / 01XXXXXXXXX"
                    className="font-num w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('পাসওয়ার্ড *', 'Password *')}
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    required
                    value={agPass}
                    onChange={(e) => setAgPass(e.target.value)}
                    placeholder={tr('কমপক্ষে ৬ অক্ষর', 'Minimum 6 characters')}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={agBusy}
                  className="w-full min-h-[46px] rounded-2xl font-bold text-white shadow-md"
                  style={{ background: 'linear-gradient(135deg, #d97706, #f59e0b)' }}
                >
                  {agBusy ? tr('জমা হচ্ছে...', 'Submitting...') : tr('এজেন্ট আবেদন জমা দিন', 'Submit Agent Application')}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
