'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Banknote,
  Bell,
  BellRing,
  BriefcaseBusiness,
  ChevronDown,
  Clock,
  Facebook,
  Gamepad2,
  Gift,
  Globe,
  HandCoins,
  Headset,
  Lightbulb,
  List,
  MapPin,
  Megaphone,
  MessageCircle,
  PiggyBank,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import {
  calcSavingsAccrued,
  FEATS,
  formatDate,
  formatTk,
  getAdaptiveAmtClass,
  getFeatTitle,
  isActiveWindow,
  isAgentPending,
  isAgentUser,
  toSafeLink,
  type FeatureItem,
} from '@/lib/constants';
import { useTelecom } from './TelecomContext';
import { BannerSlider } from './BannerSlider';
import { LogoBox } from './BrandMedia';
import { P2pHomeSection } from './P2pHomeSection';
import { PWAInstallButton } from './PwaComponents';
import { GigShowcaseStrip } from './GigsMarketView';

function FeatureIcon({ name }: { name: FeatureItem['i'] }) {
  const cls = 'h-6 w-6';
  switch (name) {
    case 'swap':
      return <ArrowLeftRight className={cls} />;
    case 'phone':
      return <Smartphone className={cls} />;
    case 'cash':
      return <Banknote className={cls} />;
    case 'wallet':
      return <Wallet className={cls} />;
    case 'bulb':
      return <Lightbulb className={cls} />;
    case 'gift':
      return <Gift className={cls} />;
    case 'share':
      return <Share2 className={cls} />;
    case 'users':
      return <Users className={cls} />;
    case 'game':
      return <Gamepad2 className={cls} />;
    case 'tag':
      return <Tag className={cls} />;
    case 'headset':
      return <Headset className={cls} />;
    case 'list':
      return <List className={cls} />;
    case 'savings':
      return <PiggyBank className={cls} />;
    case 'gigs':
      return <BriefcaseBusiness className={cls} />;
  }
}

export function HomeView() {
  const {
    me,
    C,
    lang,
    toggleLang,
    tr,
    featOn,
    offers,
    camps,
    navigate,
    upgradeToAgent,
    p2pNotifications,
    unreadNotifCount,
    unreadP2pChatCount,
    openP2pChatWith,
    markNotifRead,
    markAllNotifsRead,
    notifPermission,
    requestBrowserNotifs,
    notifSoundEnabled,
    toggleNotifSound,
    currency,
    toggleCurrency,
    formatCurr,
    handleProfileAvatarClick,
  } = useTelecom();
  const [showBal, setShowBal] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [fullNameInput, setFullNameInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [shopInput, setShopInput] = useState('');
  const [upgrading, setUpgrading] = useState(false);
  const homeAvatarTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onHomeAvatarPress = () => {
    handleProfileAvatarClick();
    if (homeAvatarTapTimerRef.current) {
      clearTimeout(homeAvatarTapTimerRef.current);
      homeAvatarTapTimerRef.current = null;
    }
    homeAvatarTapTimerRef.current = setTimeout(() => {
      navigate('#/profile');
    }, 400);
  };

  const isAgent = isAgentUser(me);
  const isPending = isAgentPending(me);
  const agentOfferCount = useMemo(
    () =>
      offers.filter(
        (o) =>
          o.active !== false &&
          (o.audience === 'agent' ||
            (o.agentPrice && o.agentPrice < o.price) ||
            (o.agentCommission && o.agentCommission > 0))
      ).length,
    [offers]
  );

  const enabledFeats = useMemo(() => FEATS.filter((f) => featOn(f.k)), [featOn]);
  const mainFeats = useMemo(() => enabledFeats.filter((f) => !f.extra), [enabledFeats]);
  const extraFeats = useMemo(() => enabledFeats.filter((f) => f.extra), [enabledFeats]);
  const liveCamps = useMemo(() => camps.filter(isActiveWindow), [camps]);
  const savingsRate = Math.max(0, Number(C('savingsMonthlyRate')) || 15);
  const [savingsNowMs, setSavingsNowMs] = useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setSavingsNowMs(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);
  const savingsStats = useMemo(
    () => calcSavingsAccrued(me, savingsRate, savingsNowMs),
    [me, savingsRate, savingsNowMs]
  );

  const openAgentModal = () => {
    setFullNameInput(me?.name || '');
    setAddressInput(me?.fullAddress || '');
    setShopInput(me?.shopName || '');
    setAgentModalOpen(true);
  };

  const handleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpgrading(true);
    const ok = await upgradeToAgent({
      fullName: fullNameInput,
      fullAddress: addressInput,
      shopName: shopInput,
    });
    setUpgrading(false);
    if (ok) {
      setAgentModalOpen(false);
    }
  };

  const quickLinks = useMemo(() => {
    return [
      { key: 'fb', label: 'Facebook', url: C('linkFacebook'), color: '#1877f2', Icon: Facebook },
      { key: 'web', label: 'Website', url: C('linkWebsite'), color: '#0d9488', Icon: Globe },
      { key: 'agent', label: 'Agent', url: C('linkAgent'), color: '#ea580c', Icon: Headset },
      { key: 'tg', label: 'Telegram', url: C('linkTelegram'), color: '#229ed9', Icon: Send },
    ].filter((q) => Boolean(q.url));
  }, [C]);

  const noticeText = C('noticeText');

  return (
    <div className="pb-6">
      {/* Top Hero Header */}
      <div
        className="relative overflow-hidden text-white px-4 pt-5 pb-20 rounded-b-[34px] md:rounded-3xl md:mx-6 md:mt-4 md:pb-8 shadow-lg"
        style={{
          background: 'linear-gradient(135deg, var(--primary-dark), var(--primary), var(--purple))',
        }}
      >
        <div
          className="pointer-events-none absolute -right-14 -top-20 h-52 w-52 rounded-full opacity-35 blur-2xl"
          style={{ background: 'var(--neon-purple)' }}
        />
        <div
          className="pointer-events-none absolute -left-12 -bottom-16 h-40 w-40 rounded-full opacity-20 blur-xl"
          style={{ background: 'var(--neon-green)' }}
        />

        <div className="relative z-10 space-y-3">
          {/* Top-most Row: Brand Logo (mobile) + Currency, Language, Notifications */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex md:hidden items-center gap-2 min-w-0">
              <LogoBox
                url={C('logoUrl')}
                fallbackUrl="/logo.png"
                name={C('siteName')}
                sizeClass="h-9 w-9"
                roundedClass="rounded-xl"
                paddingClass="p-0"
              />
              <span className="font-num text-sm font-extrabold tracking-tight text-white truncate">
                {C('siteName')}
              </span>
            </div>
            <div className="hidden md:block" />

            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleCurrency}
                aria-label="Switch Currency"
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-2.5 text-xs font-extrabold text-white shadow-sm backdrop-blur-xs transition-transform active:scale-95"
              >
                <span className="font-num text-[var(--neon-green)]">{currency === 'BDT' ? '৳' : '$'}</span>
                <span className="font-num">{currency}</span>
              </button>

              <button
                type="button"
                onClick={toggleLang}
                aria-label="Switch Language"
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-2.5 text-xs font-extrabold text-white shadow-sm backdrop-blur-xs transition-transform active:scale-95"
              >
                <Globe className="h-3.5 w-3.5 text-[var(--neon-green)]" />
                <span className="font-num">{lang === 'en' ? 'বাং' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label={tr('নোটিফিকেশন', 'Notifications')}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/95 text-[var(--primary)] shadow-md transition-transform active:scale-95"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount + unreadP2pChatCount > 0 ? (
                  <span className="font-num absolute -top-1 -right-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
                    {unreadNotifCount || unreadP2pChatCount}
                  </span>
                ) : (
                  liveCamps.length > 0 && (
                    <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[var(--neon-green)] ring-2 ring-white" />
                  )
                )}
              </button>
            </div>
          </div>

          {/* Profile & Balance Row */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onHomeAvatarPress}
              aria-label={tr('প্রোফাইল', 'Profile')}
              className="h-14 w-14 shrink-0 rounded-full bg-white text-[var(--primary)] font-bold text-xl flex items-center justify-center border-[3px] border-[var(--neon-green)]/80 shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              {(me?.name || 'U').charAt(0).toUpperCase()}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-num font-semibold text-base sm:text-lg truncate">
                  {me?.name || '...'}
                </span>
                {isAgent && (
                  <span className="bonus-card inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold shrink-0 shadow-xs">
                    <BadgeCheck className="h-3 w-3" />
                    <span>{tr('এজেন্ট', 'Agent')}</span>
                  </span>
                )}
                {isPending && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 text-white px-2 py-0.5 text-[10px] font-bold shrink-0">
                    <Clock className="h-3 w-3" />
                    <span>{tr('এজেন্ট পেন্ডিং', 'Pending Agent')}</span>
                  </span>
                )}
              </div>
              {isAgent && me?.shopName && (
                <div className="text-[11px] text-white/85 truncate">{me.shopName}</div>
              )}
              {(() => {
                const balLabel = showBal
                  ? `${formatCurr(me?.balance || 0)}${
                      me?.bonus ? ` + ${formatCurr(me.bonus)} ${tr('বোনাস', 'Bonus')}` : ''
                    }`
                  : tr('ট্যাপ করে ব্যালেন্স দেখুন', 'Tap for Balance');
                return (
                  <button
                    type="button"
                    onClick={() => setShowBal((prev) => !prev)}
                    className={`mt-1 inline-flex max-w-full overflow-hidden items-center gap-2 rounded-2xl bg-white text-[var(--primary)] pl-2 pr-3.5 py-1.5 ${getAdaptiveAmtClass(balLabel, 'pill')} font-semibold shadow-md min-w-[165px] min-h-[36px] transition-transform active:scale-95 text-left`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-num min-w-0 flex-1 [overflow-wrap:anywhere] leading-snug">
                      {balLabel}
                    </span>
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Layout: 1 column on mobile, 12-col grid on desktop */}
      <div className="px-4 md:px-6 -mt-14 md:mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 relative z-20">
        {/* Left / Primary Column */}
        <div className="lg:col-span-7 space-y-4">
          {/* Quick Actions Grid */}
          <div className="relative glass-card px-2 pt-4 pb-6">
            <div className="grid grid-cols-4 gap-y-4 gap-x-1">
              {mainFeats.map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => navigate(f.r)}
                  className="group flex flex-col items-center gap-1.5 text-center px-1 py-1 min-h-[44px] transition-transform active:scale-95"
                >
                  <span
                    className="flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full transition-transform group-hover:-translate-y-0.5"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${f.c} 14%, var(--card))`,
                      color: f.c,
                    }}
                  >
                    <FeatureIcon name={f.i} />
                  </span>
                  <span className="text-[12px] font-medium leading-tight text-[var(--text)]">
                    {getFeatTitle(f.k, lang)}
                  </span>
                </button>
              ))}
            </div>

            <AnimatePresence initial={false}>
              {moreOpen && extraFeats.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-4 gap-y-4 gap-x-1 pt-4">
                    {extraFeats.map((f) => (
                      <button
                        key={f.k}
                        type="button"
                        onClick={() => navigate(f.r)}
                        className="group flex flex-col items-center gap-1.5 text-center px-1 py-1 min-h-[44px] transition-transform active:scale-95"
                      >
                        <span
                          className="flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-full transition-transform group-hover:-translate-y-0.5"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${f.c} 14%, var(--card))`,
                            color: f.c,
                          }}
                        >
                          <FeatureIcon name={f.i} />
                        </span>
                        <span className="text-[12px] font-medium leading-tight text-[var(--text)]">
                          {getFeatTitle(f.k, lang)}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {extraFeats.length > 0 && (
              <button
                type="button"
                onClick={() => setMoreOpen((prev) => !prev)}
                className="absolute left-1/2 -bottom-3.5 -translate-x-1/2 inline-flex items-center gap-1 rounded-full bg-[var(--card)] border border-[var(--line)] px-4 py-1 text-xs font-semibold text-[var(--p)] shadow-sm whitespace-nowrap"
              >
                <span>{moreOpen ? tr('কম দেখুন', 'Show Less') : tr('আরো দেখুন', 'See More')}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    moreOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}
          </div>

          {/* Announcement Marquee */}
          {noticeText && (
            <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--p)_28%,var(--card))] bg-[color-mix(in_srgb,var(--p)_8%,var(--card))] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[var(--p)] overflow-hidden">
              <Megaphone className="h-4 w-4 shrink-0" />
              <div className="flex-1 overflow-hidden whitespace-nowrap">
                <span className="animate-marquee">{noticeText}</span>
              </div>
            </div>
          )}

          {/* Zero-MB PWA App Install Card */}
          <PWAInstallButton variant="banner" />

          {/* Agent Zone */}
          <section>
            <div className="flex items-baseline justify-between gap-2 mb-2.5 px-1">
              <div className="flex items-baseline gap-2">
                <h2 className="text-base font-bold text-[var(--text)]">{tr('এজেন্ট জোন', 'Agent Zone')}</h2>
                <span className="text-xs font-medium text-[var(--muted)]">
                  {isAgent ? tr('এজেন্ট বিজনেস', 'Agent Business') : tr('এজেন্ট আপগ্রেড', 'Upgrade to Agent')}
                </span>
              </div>
              {isAgent && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  <span>{tr('সক্রিয়', 'Active')}</span>
                </span>
              )}
            </div>

            {isAgent ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('#/agent-buy')}
                  className="glass-card p-3.5 text-left hover:border-[var(--purple)] transition-all active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-2xl text-white"
                      style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                    >
                      <HandCoins className="h-5 w-5" />
                    </span>
                    <span className="bonus-card rounded-lg px-2 py-0.5 text-[10px] font-extrabold">
                      +{C('agentDepositBonusPercent') || 2}% {tr('বোনাস', 'Bonus')}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[var(--text)] leading-snug">
                    {tr('এডমিন থেকে টাকা কিনুন', 'Buy Agent Stock')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--muted)]">
                    {tr('সরাসরি স্টক ব্যালেন্স লোড', 'Direct stock wallet load')}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('#/agent-offers')}
                  className="glass-card p-3.5 text-left hover:border-[var(--purple)] transition-all active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--purple)_14%,var(--card))] text-[var(--purple)]">
                      <Sparkles className="h-5 w-5" />
                    </span>
                    <span className="font-num rounded-lg bg-[color-mix(in_srgb,var(--purple)_12%,var(--card))] px-2 py-0.5 text-[10px] font-bold text-[var(--purple)]">
                      {agentOfferCount}+ {tr('অফার', 'Offers')}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[var(--text)] leading-snug">
                    {tr('এজেন্ট অফার সমূহ', 'Agent Offers')}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--muted)]">
                    {tr('পাইকারি ড্রাইভ ও কমিশন', 'Wholesale packs & commission')}
                  </div>
                </button>
              </div>
            ) : isPending ? (
              <div className="glass-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--purple)_14%,var(--card))] text-[var(--purple)]">
                      <Clock className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--text)]">
                        {tr('এজেন্ট আবেদন পেন্ডিং আছে', 'Agent Application Pending')}
                      </div>
                      <p className="text-xs text-[var(--muted)] mt-0.5">
                        {tr(
                          'এডমিন আপনার নাম ও ঠিকানা যাচাই করে একসেপ্ট করলেই আপনি এজেন্ট হয়ে যাবেন।',
                          'Admin is reviewing your name and address. You will be upgraded once approved.'
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[color-mix(in_srgb,var(--purple)_15%,var(--card))] px-2.5 py-0.5 text-[11px] font-bold text-[var(--purple)] shrink-0">
                    {tr('পেন্ডিং', 'Pending')}
                  </span>
                </div>
                {me?.fullAddress && (
                  <div className="flex items-start gap-1.5 rounded-xl bg-[var(--bg)] px-3 py-2 text-xs text-[var(--muted)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span className="truncate">{me.fullAddress}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                    style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                  >
                    <Store className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text)]">
                      {tr('এজেন্ট আবেদন ফরম', 'Become an Agent')}
                    </div>
                    <p className="text-xs text-[var(--muted)] mt-0.5">
                      {tr(
                        'আপনার নাম ও পুরো ঠিকানা দিয়ে আবেদন করুন — এডমিন একসেপ্ট করলেই এজেন্ট হবেন',
                        'Apply with your full name & address — unlock wholesale agent rates once approved'
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('#/agent-offers')}
                    className="min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--text)]"
                  >
                    {tr('অফার দেখুন', 'View Offers')}
                  </button>
                  <button
                    type="button"
                    onClick={openAgentModal}
                    className="min-h-[38px] rounded-xl px-3.5 text-xs font-bold text-white shadow-sm"
                    style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                  >
                    {tr('এজেন্ট হোন', 'Apply Now')}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Savings Sector (15% Monthly Profit) */}
          {featOn('savings') && (
            <section>
              <div className="flex items-baseline justify-between gap-2 mb-2.5 px-1">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-base font-bold text-[var(--text)]">{tr('সেভিংস সেক্টর', 'Savings Vault')}</h2>
                  <span className="text-xs font-medium text-[var(--muted)]">
                    {tr(`মাসিক ${savingsRate}% প্রফিট`, `Monthly ${savingsRate}% Growth`)}
                  </span>
                </div>
                <span className="bonus-card inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold">
                  <TrendingUp className="h-3 w-3 text-[#008E3E]" />
                  <span>{tr(`মাসিক +${savingsRate}%`, `+${savingsRate}% / mo`)}</span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigate('#/savings')}
                className="w-full overflow-hidden glass-card p-4 text-left hover:border-[var(--purple)] transition-all active:scale-[0.99] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
                    style={{ background: 'linear-gradient(135deg, #008E3E, #00C853)' }}
                  >
                    <PiggyBank className="h-6 w-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[var(--text)]">
                      {tr(
                        `টাকা রাখলেই মাসিক ${savingsRate}% হারে বৃদ্ধি`,
                        `Earn ${savingsRate}% monthly profit on your wallet funds`
                      )}
                    </div>
                    {savingsStats.principal > 0 ? (
                      <div className="font-num text-xs text-[var(--muted)] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 [overflow-wrap:anywhere]">
                        <span>{tr('জমা:', 'Deposited:')}</span>
                        <strong className="text-[var(--text)]">{formatCurr(savingsStats.principal)}</strong>
                        <span>·</span>
                        <span>{tr('অর্জিত লাভ:', 'Live Profit:')}</span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          +{formatCurr(savingsStats.liveProfit)}
                        </strong>
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--muted)] mt-0.5">
                        {tr(
                          `যেমন: ৳১,০০০ রাখলে প্রতি মাসে +৳${Math.round((1000 * savingsRate) / 100)} লাভ পাবেন`,
                          `Example: Deposit ৳1,000 to earn +৳${Math.round((1000 * savingsRate) / 100)} every month`
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <span
                  className="shrink-0 self-start sm:self-auto rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm"
                  style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                >
                  {savingsStats.principal > 0
                    ? tr('সেভিংস দেখুন', 'Open Vault')
                    : tr('টাকা রাখুন', 'Start Saving')}
                </span>
              </button>
            </section>
          )}

          {/* Mobile Banner placement */}
          <div className="lg:hidden">
            <BannerSlider />
          </div>

          {/* User Service Gigs & Income (Recharge, Offer, Game Top-Up, Gift Card) */}
          <GigShowcaseStrip defaultCategory="all" maxItems={6} />

          {/* P2P System (Buy & Sell) */}
          <P2pHomeSection />
        </div>

        {/* Right / Secondary Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="hidden lg:block">
            <BannerSlider />
          </div>

          {quickLinks.length > 0 && (
            <section>
              <div className="flex items-baseline gap-2 mb-2.5 px-1">
                <h2 className="text-base font-bold text-[var(--text)]">{tr('কুইক ফিচারসমূহ', 'Quick Links')}</h2>
                <span className="text-xs font-medium text-[var(--muted)]">{tr('অন্যান্য', 'Community & Help')}</span>
              </div>
              <div className="glass-card p-3.5 grid grid-cols-4 gap-2">
                {quickLinks.map((q) => (
                  <a
                    key={q.key}
                    href={toSafeLink(q.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-[var(--bg)] transition-colors"
                  >
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${q.color} 14%, var(--card))`,
                        color: q.color,
                      }}
                    >
                      <q.Icon className="h-5 w-5" />
                    </span>
                    <span className="font-num text-xs font-medium text-[var(--text)]">
                      {q.label}
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Notification Bottom Sheet */}
      <AnimatePresence>
        {notifOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setNotifOpen(false)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[85vh] overflow-y-auto"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold">{tr('নোটিফিকেশন', 'Notifications')}</h3>
                  {unreadNotifCount > 0 && (
                    <span className="font-num rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {unreadNotifCount} {tr('নতুন', 'new')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotifsRead()}
                      className="rounded-xl border border-[var(--line)] px-2.5 py-1 text-[11px] font-bold text-[var(--p)]"
                    >
                      {tr('সব পঠিত', 'Mark all read')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    aria-label={tr('বন্ধ করুন', 'Close')}
                    className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Push & Sound Notification Controls */}
              <div className="mb-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                  <BellRing className="h-4 w-4 text-[var(--p)]" />
                  <span>{tr('P2P মেসেজ ও ডিল এলার্ট', 'P2P Chat & Trade Alerts')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void requestBrowserNotifs()}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      notifPermission === 'granted'
                        ? 'bg-emerald-600 text-white'
                        : 'text-white'
                    }`}
                    style={
                      notifPermission !== 'granted'
                        ? { background: 'linear-gradient(135deg, var(--p), var(--p2))' }
                        : undefined
                    }
                  >
                    {notifPermission === 'granted' ? tr('পুশ চালু আছে', 'Push Enabled') : tr('চালু করুন', 'Enable Push')}
                  </button>
                  <button
                    type="button"
                    onClick={toggleNotifSound}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-[11px] font-bold"
                  >
                    {notifSoundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[var(--muted)]" />
                    )}
                    <span>{notifSoundEnabled ? tr('সাউন্ড', 'Sound') : tr('মিউট', 'Muted')}</span>
                  </button>
                </div>
              </div>

              {p2pNotifications.length > 0 && (
                <div className="mb-3 space-y-2">
                  <div className="text-xs font-bold text-[var(--muted)]">
                    {tr('সাম্প্রতিক P2P মেসেজ ও ট্রেড', 'Recent P2P Messages & Trades')} ({p2pNotifications.length})
                  </div>
                  {p2pNotifications.slice(0, 12).map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-3 flex items-start justify-between gap-2.5 ${
                        !n.read
                          ? 'border-[var(--p)]/45 bg-[color-mix(in_srgb,var(--p)_8%,var(--card))]'
                          : 'border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {!n.read && (
                            <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
                          )}
                          <span className="text-xs font-bold text-[var(--text)] truncate">
                            {n.title}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--muted)] mt-0.5 line-clamp-2">
                          {n.body}
                        </p>
                        <div className="font-num text-[10px] text-[var(--muted)] mt-1">
                          {formatDate(n.createdAt, lang)}
                        </div>
                      </div>
                      {n.type === 'admin_balance' || n.type === 'referral_reward' ? (
                        <button
                          type="button"
                          onClick={() => {
                            void markNotifRead(n.id);
                            setNotifOpen(false);
                            navigate('#/statement');
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white"
                          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                        >
                          <Wallet className="h-3 w-3" />
                          <span>{tr('হিসাব', 'Statement')}</span>
                        </button>
                      ) : n.type === 'gig_order' ? (
                        <button
                          type="button"
                          onClick={() => {
                            void markNotifRead(n.id);
                            setNotifOpen(false);
                            navigate('#/gigs');
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white"
                          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                        >
                          <BriefcaseBusiness className="h-3 w-3" />
                          <span>{tr('গিগ দেখুন', 'Open Gig')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            void markNotifRead(n.id);
                            setNotifOpen(false);
                            openP2pChatWith({
                              uid: n.fromUid,
                              name: n.fromName,
                              phone: n.fromPhone || '',
                              tradeId: n.tradeId,
                            });
                          }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white"
                          style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>{tr('চ্যাট', 'Chat')}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {noticeText && (
                <div className="mb-3 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--p)_45%,var(--card))] bg-[color-mix(in_srgb,var(--p)_8%,var(--card))] p-3.5 text-sm">
                  {noticeText}
                </div>
              )}

              {liveCamps.length > 0 ? (
                <div className="space-y-2.5">
                  {liveCamps.map((c) => (
                    <div
                      key={c.id}
                      className="bonus-card flex items-center gap-3 rounded-2xl p-3.5 shadow-sm"
                    >
                      <Gift className="h-6 w-6 shrink-0 text-[#008E3E]" />
                      <div>
                        <div className="font-bold text-sm text-[var(--text-primary)]">{c.name}</div>
                        <div className="text-xs font-medium text-[#17152A]/80">
                          {c.valueType === 'fixed' ? formatTk(c.value) : `${c.value}%`}{' '}
                          {tr(
                            `বোনাস (${c.type === 'deposit' ? 'অ্যাড মানি' : 'রিচার্জ'})`,
                            `Bonus (${c.type === 'deposit' ? 'Add Money' : 'Recharge'})`
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : p2pNotifications.length === 0 ? (
                <div className="py-8 text-center text-sm text-[var(--muted)]">
                  {tr('নতুন কোনো নোটিফিকেশন নেই', 'No new notifications')}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="mt-4 w-full min-h-[44px] rounded-2xl font-bold text-white"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {tr('বন্ধ করুন', 'Close')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instant Agent Upgrade Modal */}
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
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold">{tr('এজেন্ট আবেদন ফরম', 'Agent Application Form')}</h3>
                <button
                  type="button"
                  onClick={() => setAgentModalOpen(false)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[var(--muted)] mb-4 leading-relaxed">
                {tr(
                  'এজেন্ট হতে চাইলে আপনার পুরো নাম ও পুরো ঠিকানা দিয়ে ফরম জমা দিন। আবেদন পেন্ডিং থাকবে এবং এডমিন একসেপ্ট করলেই আপনি এজেন্ট হবেন।',
                  'Submit your full name and address to apply as an Agent. Once reviewed and approved by Admin, agent privileges unlock automatically.'
                )}
              </p>
              <form onSubmit={handleUpgradeSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('আপনার পুরো নাম *', 'Full Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    placeholder={tr('পূর্ণ নাম লিখুন', 'Enter full name')}
                    className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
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
                    value={addressInput}
                    onChange={(e) => setAddressInput(e.target.value)}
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
                    value={shopInput}
                    onChange={(e) => setShopInput(e.target.value)}
                    placeholder={tr('যেমন: ভাই ভাই টেলিকম', 'e.g. Global Express Store')}
                    className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={upgrading}
                  className="w-full min-h-[48px] rounded-2xl font-bold text-white shadow-md"
                  style={{ background: 'linear-gradient(135deg, #d97706, #f59e0b)' }}
                >
                  {upgrading ? tr('জমা হচ্ছে...', 'Submitting...') : tr('এজেন্ট আবেদন জমা দিন', 'Submit Agent Application')}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
