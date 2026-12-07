'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BriefcaseBusiness,
  Check,
  Gift,
  Globe,
  HandCoins,
  Headset,
  Home,
  List,
  Moon,
  PiggyBank,
  QrCode,
  Share2,
  Shield,
  Smartphone,
  Sparkles,
  Sun,
  User,
  Wallet,
  Wrench,
} from 'lucide-react';
import { ErrorBoundary } from './ErrorBoundary';
import { TelecomProvider, useTelecom } from './TelecomContext';
import { AuthScreen } from './AuthScreen';
import { HomeView } from './HomeView';
import { LogoBox } from './BrandMedia';
import { QrTransactionModal } from './QrTransaction';
import { ShareFeedModal } from './ShareFeedModal';
import { P2pChatSystemOverlay } from './P2pChatModal';
import { PWAInstallButton } from './PwaComponents';
import { OfferListView, OffersOperatorGrid } from './OffersView';
import { AgentBuyView, AgentOffersView } from './AgentViews';
import { DepositView, RechargeView, SendMoneyView, ServiceView } from './WalletActionsView';
import { SmmPanelView } from './SmmPanelView';
import { SavingsView } from './SavingsView';
import { GigsMarketView } from './GigsMarketView';
import {
  MyUsersView,
  ProfileView,
  ReferView,
  StatementView,
  SupportView,
} from './AccountViews';
import { AdminPanelView } from './AdminPanelView';

function BottomNav() {
  const { route, navigate, setQrModalOpen, tr } = useTelecom();
  const page = route.page;

  const leftTabs = [
    { key: 'home', label: tr('হোম', 'Home'), href: '#/', Icon: Home, active: page === 'home' },
    {
      key: 'statement',
      label: tr('স্টেটমেন্ট', 'History'),
      href: '#/statement',
      Icon: List,
      active: page === 'statement',
    },
  ];

  const rightTabs = [
    {
      key: 'support',
      label: tr('সাপোর্ট', 'Support'),
      href: '#/support',
      Icon: Headset,
      active: page === 'support',
    },
    {
      key: 'profile',
      label: tr('প্রোফাইল', 'Profile'),
      href: '#/profile',
      Icon: User,
      active: page === 'profile',
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--nav-bg)]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center shadow-[0_-8px_28px_rgba(22,0,92,0.38)]">
      {leftTabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => navigate(tab.href)}
          className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            tab.active ? 'text-white' : 'text-[var(--nav-inactive)] hover:text-white'
          }`}
        >
          {tab.active && (
            <span
              className="absolute top-0 h-[3px] w-8 rounded-b-full"
              style={{
                background: 'linear-gradient(90deg, var(--nav-active), var(--neon-purple))',
                boxShadow: '0 0 10px var(--neon-purple)',
              }}
            />
          )}
          <tab.Icon
            className={`h-5 w-5 ${tab.active ? 'text-[var(--neon-green)]' : ''}`}
          />
          <span>{tab.label}</span>
        </button>
      ))}

      {/* Centered Compact QR & Scanner Button */}
      <button
        type="button"
        onClick={() => setQrModalOpen(true)}
        aria-label={tr('QR কোড ও স্ক্যানার', 'QR Code & Scanner')}
        className="flex h-full flex-col items-center justify-center gap-0.5 transition-transform active:scale-95"
      >
        <span
          className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-md ring-1 ring-white/25"
          style={{
            background: 'linear-gradient(135deg, var(--nav-active), var(--neon-purple))',
          }}
        >
          <QrCode className="h-4 w-4" />
        </span>
        <span className="text-[10px] font-bold text-[var(--neon-green)] whitespace-nowrap">
          {tr('QR স্ক্যান', 'QR Scan')}
        </span>
      </button>

      {rightTabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => navigate(tab.href)}
          className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
            tab.active ? 'text-white' : 'text-[var(--nav-inactive)] hover:text-white'
          }`}
        >
          {tab.active && (
            <span
              className="absolute top-0 h-[3px] w-8 rounded-b-full"
              style={{
                background: 'linear-gradient(90deg, var(--nav-active), var(--neon-purple))',
                boxShadow: '0 0 10px var(--neon-purple)',
              }}
            />
          )}
          <tab.Icon
            className={`h-5 w-5 ${tab.active ? 'text-[var(--neon-green)]' : ''}`}
          />
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}

function DesktopSidebar() {
  const { C, route, navigate, theme, toggleTheme, setQrModalOpen, lang, toggleLang, tr, pendingGigSellerOrdersCount } = useTelecom();
  const page = route.page;

  const links = [
    { label: tr('হোম', 'Home'), href: '#/', Icon: Home, active: page === 'home' },
    { label: tr('সার্ভিস গিগ ও আয়', 'Service Gigs'), href: '#/gigs', Icon: BriefcaseBusiness, active: page === 'gigs', badge: pendingGigSellerOrdersCount },
    { label: tr('স্পেশাল অফার', 'Hot Offers'), href: '#/offers', Icon: Gift, active: page === 'offers' },
    { label: tr('এজেন্ট অফার', 'Agent Offers'), href: '#/agent-offers', Icon: Sparkles, active: page === 'agentOffers' },
    { label: tr('এজেন্ট টাকা ক্রয়', 'Buy Agent Funds'), href: '#/agent-buy', Icon: HandCoins, active: page === 'agentBuy' },
    { label: tr('মোবাইল রিচার্জ', 'Mobile Recharge'), href: '#/recharge', Icon: Smartphone, active: page === 'recharge' },
    { label: tr('গেম টপ-আপ', 'Game Top-Up'), href: '#/svc/game', Icon: Sparkles, active: page === 'svc' && route.serviceKey === 'game' },
    { label: tr('গিফট কার্ড', 'Gift Card'), href: '#/svc/gift', Icon: Gift, active: page === 'svc' && route.serviceKey === 'gift' },
    { label: tr('সেভিংস (১৫%)', 'Savings (15%)'), href: '#/savings', Icon: PiggyBank, active: page === 'savings' },
    { label: tr('SMM প্যানেল', 'SMM Panel'), href: '#/smm', Icon: Sparkles, active: page === 'smm' },
    { label: tr('অ্যাড মানি', 'Add Money'), href: '#/deposit', Icon: Wallet, active: page === 'deposit' },
    { label: tr('স্টেটমেন্ট', 'Statement'), href: '#/statement', Icon: List, active: page === 'statement' },
    { label: tr('পার্টনার / রেফার', 'Partner & Refer'), href: '#/refer', Icon: Share2, active: page === 'refer' },
    { label: tr('সাপোর্ট', 'Support'), href: '#/support', Icon: Headset, active: page === 'support' },
    { label: tr('প্রোফাইল', 'Profile'), href: '#/profile', Icon: User, active: page === 'profile' },
  ];

  return (
    <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col border-r border-white/10 bg-[var(--nav-bg)] text-white min-h-screen sticky top-0 h-screen p-5 shadow-xl">
      <button
        type="button"
        onClick={() => navigate('#/')}
        className="flex items-center gap-3 text-left mb-7"
      >
        <LogoBox
          url={C('logoUrl')}
          fallbackUrl="/logo.png"
          name={C('siteName')}
          sizeClass="h-11 w-11"
          roundedClass="rounded-2xl"
          paddingClass="p-0"
        />
        <div className="min-w-0">
          <div className="font-num text-lg font-bold text-white truncate">
            {C('siteName')}
          </div>
          <div className="text-xs text-[var(--nav-inactive)] truncate">{C('tagline')}</div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => setQrModalOpen(true)}
        className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 px-4 text-sm font-bold text-white shadow-lg ring-1 ring-white/20 transition-transform active:scale-[0.98]"
        style={{ background: 'linear-gradient(135deg, var(--nav-active), var(--neon-purple))' }}
      >
        <QrCode className="h-4 w-4 text-[var(--neon-green)]" />
        <span>{tr('QR ও স্ক্যানার', 'QR & Scanner')}</span>
      </button>

      <PWAInstallButton variant="sidebar" />

      <nav className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
        {links.map((item) => (
          <button
            key={item.href}
            type="button"
            onClick={() => navigate(item.href)}
            className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
              item.active
                ? 'bg-[var(--nav-active)] text-white shadow-md'
                : 'text-[var(--nav-inactive)] hover:bg-white/10 hover:text-white'
            }`}
          >
            <item.Icon
              className={`h-4.5 w-4.5 shrink-0 ${
                item.active ? 'text-[var(--neon-green)]' : ''
              }`}
            />
            <span className="flex-1 text-left truncate">{item.label}</span>
            {'badge' in item && item.badge && item.badge > 0 ? (
              <span className="font-num rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {item.badge}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex-1 flex items-center justify-between rounded-xl border border-white/15 bg-white/8 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/14 transition-colors"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? <Sun className="h-4 w-4 text-[var(--neon-green)]" /> : <Moon className="h-4 w-4 text-[var(--nav-inactive)]" />}
            <span>{theme === 'dark' ? tr('লাইট', 'Light') : tr('ডার্ক', 'Dark')}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={toggleLang}
          aria-label="Switch Language"
          className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/12 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition-colors"
        >
          <Globe className="h-3.5 w-3.5 text-[var(--neon-green)]" />
          <span className="font-num">{lang === 'en' ? 'বাংলা' : 'EN'}</span>
        </button>
      </div>
    </aside>
  );
}

function TelecomContent() {
  const {
    authReady,
    cfgReady,
    C,
    tr,
    uid,
    me,
    route,
    toasts,
    successModal,
    setSuccessModal,
    qrModalOpen,
    setQrModalOpen,
    shareModalOpen,
    setShareModalOpen,
    prefillNumber,
    navigate,
  } = useTelecom();

  const renderMain = () => {
    if (!authReady || !cfgReady) {
      return (
        <div className="min-h-screen bg-[var(--bg)] p-4 md:p-8 max-w-4xl mx-auto space-y-4">
          <div className="h-36 rounded-3xl bg-[var(--line)] animate-pulse" />
          <div className="h-44 rounded-3xl bg-[var(--card)] border border-[var(--line)] animate-pulse" />
          <div className="h-32 rounded-3xl bg-[var(--card)] border border-[var(--line)] animate-pulse" />
        </div>
      );
    }

    if (route.page === 'admin' && !uid) {
      return <AdminPanelView />;
    }

    const maint = C('maintenance');
    if (route.page !== 'admin' && (maint === true || maint === 'true')) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-center">
          <div className="max-w-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]">
              <Wrench className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold mb-2">{tr('মেইনটেন্যান্স মোড', 'Maintenance Mode')}</h2>
            <p className="text-sm text-[var(--muted)]">{C('maintenanceMsg')}</p>
          </div>
        </div>
      );
    }

    if (!uid) {
      return <AuthScreen />;
    }

    if (!me && route.page !== 'admin') {
      return (
        <div className="min-h-screen bg-[var(--bg)] p-4 md:p-8 max-w-4xl mx-auto">
          <div className="h-48 rounded-3xl bg-[var(--card)] border border-[var(--line)] animate-pulse" />
        </div>
      );
    }

    const showMobileNav =
      route.page === 'home' ||
      route.page === 'statement' ||
      route.page === 'support' ||
      route.page === 'profile';

    let viewNode: React.ReactNode = <HomeView />;
    switch (route.page) {
      case 'home':
        viewNode = <HomeView />;
        break;
      case 'offers':
        viewNode = route.operatorId ? (
          <OfferListView operatorId={route.operatorId} />
        ) : (
          <OffersOperatorGrid />
        );
        break;
      case 'agentOffers':
        viewNode = <AgentOffersView />;
        break;
      case 'agentBuy':
        viewNode = <AgentBuyView />;
        break;
      case 'recharge':
        viewNode = <RechargeView />;
        break;
      case 'send':
        viewNode = <SendMoneyView kind="send" />;
        break;
      case 'cashout':
        viewNode = <SendMoneyView kind="cash" />;
        break;
      case 'deposit':
        viewNode = <DepositView />;
        break;
      case 'savings':
        viewNode = <SavingsView />;
        break;
      case 'gigs':
        viewNode = <GigsMarketView initialCategory={route.category || 'all'} />;
        break;
      case 'smm':
        viewNode = <SmmPanelView />;
        break;
      case 'svc':
        viewNode =
          route.serviceKey === 'bill' ? (
            <SmmPanelView />
          ) : route.serviceKey === 'game' ? (
            <GigsMarketView initialCategory="game" lockedCategory="game" />
          ) : (
            <ServiceView serviceKey={route.serviceKey} />
          );
        break;
      case 'statement':
        viewNode = <StatementView />;
        break;
      case 'support':
        viewNode = <SupportView />;
        break;
      case 'refer':
        viewNode = <ReferView />;
        break;
      case 'myusers':
        viewNode = <MyUsersView />;
        break;
      case 'profile':
        viewNode = <ProfileView />;
        break;
      case 'admin':
        viewNode = <AdminPanelView />;
        break;
    }

    return (
      <div className="min-h-screen bg-[var(--bg)] flex">
        <DesktopSidebar />
        <main className={`flex-1 min-w-0 ${showMobileNav ? 'pb-20 md:pb-8' : 'pb-6'}`}>
          <div className="max-w-5xl mx-auto">
            <motion.div
              key={`${route.page}${route.page === 'offers' ? route.operatorId || '' : ''}:${prefillNumber}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              {viewNode}
            </motion.div>
          </div>
        </main>
        {showMobileNav && <BottomNav />}
      </div>
    );
  };

  return (
    <>
      {renderMain()}

      {/* Toast Container */}
      <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none w-full max-w-sm px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className={`rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-xl text-center ${
                t.type === 'err'
                  ? 'bg-red-700'
                  : t.type === 'ok'
                  ? 'bg-emerald-700'
                  : 'bg-slate-900'
              }`}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Success Confirmation Sheet */}
      <AnimatePresence>
        {successModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSuccessModal(null)}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] p-6 text-center"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="mx-auto mb-3 flex h-19 w-19 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Check className="h-10 w-10 stroke-[2.5]" />
              </div>
              <h3 className="text-xl font-bold text-[var(--text)]">{successModal.title}</h3>
              <p className="mt-1.5 mb-5 text-sm text-[var(--muted)]">{successModal.text}</p>
              <button
                type="button"
                onClick={() => setSuccessModal(null)}
                className="w-full min-h-[46px] rounded-2xl font-bold text-white"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {tr('ঠিক আছে', 'Done')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSuccessModal(null);
                  navigate('#/statement');
                }}
                className="mt-2.5 w-full min-h-[46px] rounded-2xl border border-[var(--p)] bg-[var(--card)] font-bold text-[var(--p)]"
              >
                {tr('স্টেটমেন্ট দেখুন', 'View Statement')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <QrTransactionModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} />
      <ShareFeedModal open={shareModalOpen} onClose={() => setShareModalOpen(false)} />
      <P2pChatSystemOverlay />
    </>
  );
}

export function AppShell({ initialHash = '#/' }: { initialHash?: string }) {
  return (
    <ErrorBoundary>
      <TelecomProvider initialHash={initialHash}>
        <TelecomContent />
      </TelecomProvider>
    </ErrorBoundary>
  );
}
