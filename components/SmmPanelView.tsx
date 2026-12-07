'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Layers,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { auth } from '@/lib/firebase';
import { formatDate, formatTk, getAdaptiveAmtClass, getSvcConfig, statusLabel } from '@/lib/constants';
import type { SmmServiceItem } from '@/lib/types';
import { useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';
import { GigShowcaseStrip } from './GigsMarketView';

export function SmmPanelView() {
  const { me, orders, lang, tr, toast, navigate, placeOrder, setSuccessModal } = useTelecom();
  const directSvcCfg = useMemo(() => getSvcConfig('bill', lang), [lang]);

  const [tab, setTab] = useState<'order' | 'history'>('order');
  const [loadingServices, setLoadingServices] = useState(true);
  const [configured, setConfigured] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [services, setServices] = useState<SmmServiceItem[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [linkInput, setLinkInput] = useState<string>('');
  const [quantityInput, setQuantityInput] = useState<string>('');
  const [directType, setDirectType] = useState<string>('');
  const [directAmount, setDirectAmount] = useState<string>('');
  const [directNote, setDirectNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [refreshingOrderId, setRefreshingOrderId] = useState<string | null>(null);

  const totalBalance = (Number(me?.balance) || 0) + (Number(me?.bonus) || 0);

  const smmOrders = useMemo(
    () => orders.filter((o) => o.type === 'service' && (o.sub === 'smm' || o.sub === 'bill')),
    [orders]
  );

  const lastSyncedAtRef = React.useRef<number>(0);

  const loadServices = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) {
        setLoadingServices(true);
      }
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) {
          setLoadingServices(false);
          return;
        }
        setLoadError('');
        const res = await fetch('/api/smm?action=services', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = (await res.json()) as {
          configured?: boolean;
          reason?: string;
          error?: string;
          services?: SmmServiceItem[];
        };

        if (data.configured === false) {
          setConfigured(false);
          setServices([]);
        } else {
          setConfigured(true);
          if (!res.ok && data.error) {
            setLoadError(data.error);
            setServices([]);
          } else {
            const list = Array.isArray(data.services) ? data.services : [];
            lastSyncedAtRef.current = Date.now();
            setServices(list);
            if (list.length > 0) {
              setSelectedServiceId((prev) =>
                prev && list.some((s) => s.service === prev) ? prev : list[0].service
              );
            }
          }
        }
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : tr('SMM সার্ভিস লোড ব্যর্থ হয়েছে', 'Failed to load SMM services')
        );
      } finally {
        setLoadingServices(false);
      }
    },
    [tr]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!active) return;
      await loadServices(false);
    };
    void init();
    const onVis = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncedAtRef.current > 30000) {
        void loadServices(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loadServices]);

  const fetchServices = useCallback(() => {
    void loadServices(true);
  }, [loadServices]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, number>();
    services.forEach((s) => {
      const cat = s.category || 'General';
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      const catName = s.category || 'General';
      if (selectedCategory !== 'all' && catName !== selectedCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        s.service.toLowerCase().includes(q)
      );
    });
  }, [services, selectedCategory, searchQuery]);

  const selectedService = useMemo(
    () =>
      filteredServices.find((s) => s.service === selectedServiceId) ||
      filteredServices[0] ||
      null,
    [filteredServices, selectedServiceId]
  );

  const qtyNum = Math.floor(Number(quantityInput) || 0);
  const estimatedCost = useMemo(() => {
    if (!selectedService || !(qtyNum > 0)) return 0;
    return Math.max(1, Number(((selectedService.rate * qtyNum) / 1000).toFixed(2)));
  }, [selectedService, qtyNum]);

  const remainingBalance = Number((totalBalance - estimatedCost).toFixed(2));
  const insufficientBalance = estimatedCost > 0 && remainingBalance < 0;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) {
      toast(tr('আগে একটি সার্ভিস নির্বাচন করুন', 'Please select a service first'), 'err');
      return;
    }
    const cleanLink = linkInput.trim();
    if (!cleanLink || /\s/.test(cleanLink)) {
      toast(tr('সঠিক লিংক বা ইউজারনেম দিন', 'Enter a valid link or username'), 'err');
      return;
    }
    if (qtyNum < selectedService.min || qtyNum > selectedService.max) {
      toast(
        tr(
          `পরিমাণ ${selectedService.min} থেকে ${selectedService.max}-এর মধ্যে দিন`,
          `Quantity must be between ${selectedService.min} and ${selectedService.max}`
        ),
        'err'
      );
      return;
    }
    if (insufficientBalance) {
      toast(
        tr('আপনার ওয়ালেটে পর্যাপ্ত টাকা নেই। আগে অ্যাড মানি করুন।', 'Insufficient wallet balance. Please Add Money first.'),
        'err'
      );
      return;
    }

    setSubmitting(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        setSubmitting(false);
        return;
      }

      const res = await fetch('/api/smm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          serviceId: selectedService.service,
          link: cleanLink,
          quantity: qtyNum,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        smmOrderId?: string;
        totalCost?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        toast(data.error || tr('অর্ডার ব্যর্থ হয়েছে', 'Order failed'), 'err');
        return;
      }

      setLinkInput('');
      setQuantityInput('');
      setTab('history');
      setSuccessModal({
        title: tr('SMM অর্ডার সফল!', 'SMM Order Placed!'),
        text: tr(
          `অর্ডার #${data.smmOrderId} গ্রহণ করা হয়েছে (${formatTk(data.totalCost || estimatedCost)} চার্জ)।`,
          `Order #${data.smmOrderId} received (${formatTk(data.totalCost || estimatedCost)} charged).`
        ),
      });
    } catch (err) {
      toast(
        err instanceof Error ? err.message : tr('অর্ডার পাঠাতে সমস্যা হয়েছে', 'Failed to submit order'),
        'err'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const effectiveDirectType = (directSvcCfg.types as readonly string[]).includes(directType)
    ? directType
    : directSvcCfg.types[0];

  const handleDirectSmmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLink = linkInput.trim();
    const qty = Math.floor(Number(quantityInput) || 0);
    const numAmt = Math.floor(Number(directAmount) || 0);
    if (!cleanLink) {
      toast(tr('লিংক / প্রোফাইল আইডি দিন', 'Enter link or profile ID'), 'err');
      return;
    }
    if (!(numAmt >= 10)) {
      toast(tr('সর্বনিম্ন পরিমাণ ৳১০ দিন', 'Minimum amount is ৳10'), 'err');
      return;
    }
    setSubmitting(true);
    const id = await placeOrder({
      amount: numAmt,
      data: {
        type: 'service',
        sub: 'smm',
        title: `SMM: ${effectiveDirectType}${qty > 0 ? ` (${qty})` : ''}`,
        number: cleanLink,
        note: directNote.trim().slice(0, 180) || undefined,
      },
    });
    setSubmitting(false);
    if (id) {
      setLinkInput('');
      setQuantityInput('');
      setDirectAmount('');
      setDirectNote('');
      setTab('history');
      setSuccessModal({
        title: tr('SMM অর্ডার সফল!', 'SMM Order Placed!'),
        text: tr('আপনার SMM অর্ডার প্রসেসিং এ আছে।', 'Your SMM order is being processed.'),
      });
    }
  };

  const handleRefreshOrderStatus = async (orderId: string) => {
    setRefreshingOrderId(orderId);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      const res = await fetch(`/api/smm?action=status&orderId=${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = (await res.json()) as { status?: string; error?: string };
      if (!res.ok) {
        toast(data.error || tr('স্ট্যাটাস আপডেট ব্যর্থ', 'Status update failed'), 'err');
      } else {
        toast(
          tr(`বর্তমান স্ট্যাটাস: ${data.status || 'Pending'}`, `Current status: ${data.status || 'Pending'}`),
          'ok'
        );
      }
    } catch {
      toast(tr('স্ট্যাটাস চেক করা যায়নি', 'Could not check status'), 'err');
    } finally {
      setRefreshingOrderId(null);
    }
  };

  return (
    <div className="pb-12">
      <InnerTopBar title={tr('SMM প্যানেল', 'SMM Panel')} />

      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-4 space-y-4">
        {/* User Wallet Balance Card */}
        <div
          className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg"
          style={{
            background: 'linear-gradient(135deg, var(--primary-dark), var(--primary), var(--purple))',
          }}
        >
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full opacity-35 blur-2xl"
            style={{ background: 'var(--neon-purple)' }}
          />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="flex items-center gap-2 text-xs text-white/80 font-medium">
                <Wallet className="h-4 w-4 text-[var(--neon-green)] shrink-0" />
                <span>{tr('আপনার SMM ওয়ালেট ব্যালেন্স', 'Your SMM Wallet Balance')}</span>
              </div>
              {(() => {
                const totalStr = formatTk(totalBalance);
                return (
                  <div className={`mt-1 font-num ${getAdaptiveAmtClass(totalStr, 'hero')} font-bold tracking-tight [overflow-wrap:anywhere] leading-tight`}>
                    {totalStr}
                  </div>
                );
              })()}
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="max-w-full rounded-lg bg-white/15 px-2.5 py-0.5 font-num font-semibold [overflow-wrap:anywhere]">
                  {tr('মেইন:', 'Main:')} {formatTk(me?.balance || 0)}
                </span>
                <span className="bonus-card max-w-full rounded-lg px-2.5 py-0.5 font-num font-bold [overflow-wrap:anywhere]">
                  {tr('বোনাস:', 'Bonus:')} {formatTk(me?.bonus || 0)}
                </span>
                <span className="rounded-lg bg-white/15 px-2.5 py-0.5 font-num font-semibold">
                  {tr(`অর্ডার: ${smmOrders.length}টি`, `Orders: ${smmOrders.length}`)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigate('#/deposit')}
                className="bonus-card inline-flex items-center gap-1.5 min-h-[40px] rounded-xl px-4 text-xs font-extrabold shadow-md transition-transform active:scale-95"
              >
                <span>{tr('+ টাকা অ্যাড করুন', '+ Add Money')}</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void fetchServices()}
                disabled={loadingServices}
                aria-label={tr('রিফ্রেশ', 'Refresh')}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <RefreshCw className={`h-4 w-4 ${loadingServices ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--card)] border border-[var(--line)] p-1.5">
          <button
            type="button"
            onClick={() => setTab('order')}
            className={`flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
              tab === 'order' ? 'text-white shadow-sm' : 'text-[var(--muted)]'
            }`}
            style={
              tab === 'order'
                ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                : undefined
            }
          >
            <Sparkles className="h-4 w-4" />
            <span>{tr('নতুন SMM অর্ডার', 'New SMM Order')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
              tab === 'history' ? 'text-white shadow-sm' : 'text-[var(--muted)]'
            }`}
            style={
              tab === 'history'
                ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                : undefined
            }
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{tr(`আমার অর্ডার (${smmOrders.length})`, `My Orders (${smmOrders.length})`)}</span>
          </button>
        </div>

        {tab === 'order' && (
          <div className="space-y-4">
            {/* User Gig System at top */}
            <GigShowcaseStrip
              defaultCategory="all"
              showCategoryTabs={true}
              title={tr('ইউজার সার্ভিস গিগ ও ইনকাম', 'Service Gig System')}
              subtitle={tr('নিজের সার্ভিস গিগ যোগ করুন অথবা সেলার থেকে সরাসরি অর্ডার করুন', 'Create your own gig to earn or order directly from sellers')}
            />

            {loadingServices ? (
              <div className="glass-card p-8 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[var(--purple)]" />
                <div className="text-sm font-semibold text-[var(--muted)]">
                  {tr('সার্ভিস তালিকা লোড হচ্ছে...', 'Loading services...')}
                </div>
              </div>
            ) : !configured ? (
              <form onSubmit={handleDirectSmmSubmit} className="glass-card p-4 sm:p-5 space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--text)]">
                    {tr('ডাইরেক্ট SMM অর্ডার করুন', 'Direct SMM Order')}
                  </h3>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {tr(
                      'পছন্দের SMM সার্ভিস, লিংক এবং টাকার পরিমাণ দিয়ে সরাসরি অর্ডার সাবমিট করুন',
                      'Select service type, link, and amount to submit an SMM order directly'
                    )}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                    {tr('সার্ভিসের ধরন', 'Service Category')}
                  </label>
                  <select
                    value={effectiveDirectType}
                    onChange={(e) => setDirectType(e.target.value)}
                    className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--purple)]"
                  >
                    {directSvcCfg.types.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                    {directSvcCfg.acc}
                  </label>
                  <input
                    type="text"
                    required
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder={tr('https://facebook.com/... বা প্রোফাইল লিংক', 'https://facebook.com/... or profile ID')}
                    className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--purple)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                      {tr('পরিমাণ (ঐচ্ছিক)', 'Quantity (Optional)')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={quantityInput}
                      onChange={(e) => setQuantityInput(e.target.value)}
                      placeholder="1000"
                      className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--purple)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                      {tr('টাকার পরিমাণ (৳) *', 'Amount (৳) *')}
                    </label>
                    <input
                      type="number"
                      min={10}
                      required
                      value={directAmount}
                      onChange={(e) => setDirectAmount(e.target.value)}
                      placeholder="50"
                      className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--purple)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                    {tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={directNote}
                    onChange={(e) => setDirectNote(e.target.value)}
                    placeholder={tr('অতিরিক্ত নির্দেশনা থাকলে লিখুন', 'Any instructions')}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--purple)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-55"
                  style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                >
                  {submitting
                    ? tr('অর্ডার প্রসেস হচ্ছে...', 'Submitting...')
                    : tr('অর্ডার সাবমিট করুন', 'Submit Order')}
                </button>
              </form>
            ) : loadError ? (
              <div className="glass-card p-5 space-y-3 border-red-500/40">
                <div className="flex items-start gap-2.5 text-sm text-red-600 dark:text-red-400 font-semibold">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  <span>{loadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchServices()}
                  className="inline-flex items-center gap-1.5 min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 text-xs font-bold"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{tr('পুনরায় চেষ্টা করুন', 'Retry')}</span>
                </button>
              </div>
            ) : services.length === 0 ? (
              <div className="glass-card p-8 text-center text-sm text-[var(--muted)]">
                {tr('কোনো SMM সার্ভিস পাওয়া যায়নি।', 'No SMM services available.')}
              </div>
            ) : (
              <>
                {/* Search & Category Filter */}
                <div className="glass-card p-4 space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={tr('সার্ভিস নাম, ক্যাটাগরি বা ID দিয়ে খুঁজুন...', 'Search by service name, category, or ID...')}
                      className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] pl-10 pr-4 text-sm outline-none focus:border-[var(--purple)]"
                    />
                  </div>

                  {/* Category Dropdown */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                      {tr(`ক্যাটাগরি নির্বাচন করুন (${categoryStats.length}টি)`, `Select Category (${categoryStats.length})`)}
                    </label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => {
                        const nextCat = e.target.value;
                        setSelectedCategory(nextCat);
                        const q = searchQuery.trim().toLowerCase();
                        const firstMatch = services.find((s) => {
                          const catName = s.category || 'General';
                          if (nextCat !== 'all' && catName !== nextCat) return false;
                          if (!q) return true;
                          return (
                            s.name.toLowerCase().includes(q) ||
                            catName.toLowerCase().includes(q) ||
                            s.service.toLowerCase().includes(q)
                          );
                        });
                        if (firstMatch) {
                          setSelectedServiceId(firstMatch.service);
                        }
                      }}
                      className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[var(--purple)]"
                    >
                      <option value="all">
                        {tr(`সকল ক্যাটাগরি (${services.length}টি সার্ভিস)`, `All Categories (${services.length} services)`)}
                      </option>
                      {categoryStats.map((cat) => (
                        <option key={cat.name} value={cat.name}>
                          {cat.name} ({cat.count})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Service Dropdown / Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                      {tr(`সার্ভিস নির্বাচন করুন (${filteredServices.length}টি)`, `Select Service (${filteredServices.length})`)}
                    </label>
                    <select
                      value={selectedService?.service || ''}
                      onChange={(e) => setSelectedServiceId(e.target.value)}
                      className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-[var(--purple)]"
                    >
                      {filteredServices.length === 0 ? (
                        <option value="">{tr('কোনো সার্ভিস পাওয়া যায়নি', 'No services found')}</option>
                      ) : (
                        filteredServices.map((s) => (
                          <option key={s.service} value={s.service}>
                            #{s.service} — {s.name} (৳{s.rate} / 1,000)
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {selectedService && (
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--purple)]">
                          <Layers className="h-3.5 w-3.5" />
                          <span>{selectedService.category}</span>
                        </span>
                        <span className="font-num font-bold text-sm text-[var(--text)]">
                          {formatTk(selectedService.rate)} / 1,000
                        </span>
                      </div>
                      <div className="font-semibold text-[var(--text)] leading-snug">
                        #{selectedService.service} · {selectedService.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                        <span className="font-num">{tr('সর্বনিম্ন:', 'Min:')} {selectedService.min}</span>
                        <span>·</span>
                        <span className="font-num">
                          {tr('সর্বোচ্চ:', 'Max:')} {selectedService.max.toLocaleString('en-US')}
                        </span>
                        <span className="rounded-md bg-[color-mix(in_srgb,var(--purple)_12%,var(--card))] px-1.5 py-0.5 font-bold text-[var(--purple)]">
                          {tr('লাইভ অটো রেট', 'Live Auto Rate')}
                        </span>
                        {selectedService.refill && (
                          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                            {tr('Refill আছে', 'Refill Enabled')}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Order Form */}
                {selectedService && (
                  <form onSubmit={handleSubmitOrder} className="glass-card p-4 sm:p-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                        {tr('লিংক / প্রোফাইল URL', 'Link / Profile URL')}
                      </label>
                      <div className="relative">
                        <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted)]" />
                        <input
                          type="text"
                          required
                          value={linkInput}
                          onChange={(e) => setLinkInput(e.target.value)}
                          placeholder={tr('https://facebook.com/... বা পোস্ট লিংক', 'https://facebook.com/... or post link')}
                          className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] pl-10 pr-4 text-sm outline-none focus:border-[var(--purple)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                        {tr('পরিমাণ', 'Quantity')} ({selectedService.min} – {selectedService.max})
                      </label>
                      <input
                        type="number"
                        required
                        min={selectedService.min}
                        max={selectedService.max}
                        value={quantityInput}
                        onChange={(e) => setQuantityInput(e.target.value)}
                        placeholder={tr(`যেমন: ${Math.max(selectedService.min, 1000)}`, `e.g., ${Math.max(selectedService.min, 1000)}`)}
                        className="font-num w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--purple)]"
                      />
                      <div className="mt-2 flex flex-wrap gap-2">
                        {[100, 500, 1000, 5000]
                          .filter((q) => q >= selectedService.min && q <= selectedService.max)
                          .map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setQuantityInput(String(q))}
                              className="font-num min-h-[32px] rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-semibold hover:border-[var(--purple)]"
                            >
                              {q}
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* Live Cost & Remaining Balance Breakdown */}
                    <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-1.5 text-xs overflow-hidden">
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--muted)] shrink-0">{tr('মোট চার্জ', 'Total Charge')}</span>
                        <span className="font-num font-bold text-sm text-[var(--text)] min-w-0 text-right [overflow-wrap:anywhere]">
                          {formatTk(estimatedCost)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[var(--muted)] shrink-0">{tr('আপনার বর্তমান টাকা', 'Current Balance')}</span>
                        <span className="font-num font-semibold text-[var(--text)] min-w-0 text-right [overflow-wrap:anywhere]">
                          {formatTk(totalBalance)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 border-t border-[var(--line)] pt-1.5">
                        <span className="text-[var(--muted)] shrink-0">{tr('অর্ডার পরবর্তী ব্যালেন্স', 'Remaining Balance')}</span>
                        <span
                          className={`font-num font-bold min-w-0 text-right [overflow-wrap:anywhere] ${
                            insufficientBalance
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {formatTk(remainingBalance)}
                        </span>
                      </div>
                    </div>

                    {insufficientBalance && (
                      <div className="flex items-center justify-between gap-2 rounded-2xl border border-red-500/35 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
                        <span>{tr('আপনার ব্যালেন্স যথেষ্ট নয়।', 'Insufficient balance.')}</span>
                        <button
                          type="button"
                          onClick={() => navigate('#/deposit')}
                          className="rounded-lg bg-red-600 px-3 py-1 text-white font-bold"
                        >
                          {tr('অ্যাড মানি', 'Add Money')}
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || insufficientBalance}
                      className="w-full min-h-[48px] rounded-2xl font-bold text-base text-white shadow-lg transition-transform active:scale-[0.98] disabled:opacity-55"
                      style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                    >
                      {submitting
                        ? tr('অর্ডার প্রসেস হচ্ছে...', 'Placing order...')
                        : tr(`অর্ডার কনফার্ম করুন (${formatTk(estimatedCost)})`, `Confirm Order (${formatTk(estimatedCost)})`)}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="glass-card overflow-hidden divide-y divide-[var(--line)]">
            {smmOrders.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--muted)]">
                {tr('এখনো কোনো SMM অর্ডার করা হয়নি।', 'No SMM orders placed yet.')}
              </div>
            ) : (
              smmOrders.map((o) => {
                const stColor =
                  o.status === 'done'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : o.status === 'rejected'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-amber-600 dark:text-amber-400';

                return (
                  <div key={o.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[var(--text)] truncate">
                          {o.title || tr('SMM অর্ডার', 'SMM Order')}
                        </div>
                        <div className="font-num text-xs text-[var(--muted)] truncate mt-0.5 flex items-center gap-1">
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span className="truncate">{o.number}</span>
                        </div>
                        <div className="font-num text-[11px] text-[var(--muted)] mt-1 flex flex-wrap gap-x-2.5">
                          {o.smmOrderId && <span>API Order: #{o.smmOrderId}</span>}
                          {o.smmQuantity && <span>Qty: {o.smmQuantity}</span>}
                          {o.smmStartCount !== undefined && (
                            <span>Start: {o.smmStartCount}</span>
                          )}
                          {o.smmRemains !== undefined && (
                            <span>Remains: {o.smmRemains}</span>
                          )}
                          <span>{formatDate(o.createdAt, lang)}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0 max-w-[44%] [overflow-wrap:anywhere]">
                        <div className="font-num text-sm font-bold">{formatTk(o.total)}</div>
                        <div className={`text-xs font-bold ${stColor}`}>
                          {o.smmStatus || statusLabel(o.status, lang)}
                        </div>
                      </div>
                    </div>

                    {o.smmOrderId && o.status === 'pending' && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={refreshingOrderId === o.id}
                          onClick={() => void handleRefreshOrderStatus(o.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--purple)] hover:border-[var(--purple)]"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              refreshingOrderId === o.id ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{tr('লাইভ স্ট্যাটাস চেক', 'Check Live Status')}</span>
                        </button>
                      </div>
                    )}
                    {o.status === 'done' && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{tr('অর্ডার সম্পন্ন', 'Order Completed')}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
