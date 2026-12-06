'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Bell,
  BellRing,
  Check,
  Clock,
  Copy,
  CreditCard,
  Flame,
  Globe,
  MessageCircle,
  Plus,
  Power,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Timer,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatDate,
  formatRelativeActive,
  formatTk,
  getUserActivityScore,
  getUserLastActiveMs,
  isAgentUser,
  isCashPaymentMethodName,
  isUserOnlineNow,
  MAX_P2P_PAYMENT_ACCOUNTS,
  normalizeP2pPaymentAccounts,
  resolveUserP2pAccounts,
  statusLabel,
} from '@/lib/constants';
import type { P2pPaymentAccount, P2pUserSummary } from '@/lib/types';
import { useTelecom } from './TelecomContext';

const P2P_METHOD_OPTIONS_EN = [
  'PayPal',
  'Wise',
  'Binance Pay',
  'Payoneer',
  'UPI',
  'Bank / IBAN',
  'bKash',
  'Nagad',
  'Rocket',
  'Upay',
  'Cash',
];

const P2P_METHOD_OPTIONS_BN = [
  'বিকাশ',
  'নগদ',
  'রকেট',
  'উপায়',
  'PayPal',
  'Wise',
  'Binance Pay',
  'Payoneer',
  'UPI',
  'ব্যাংক / IBAN',
  'হাতে হাতে',
];

const P2P_ACCOUNT_TYPES_EN = [
  'Personal',
  'Agent',
  'Merchant',
  'Email / Pay ID',
  'Bank / IBAN',
  'UPI ID',
];

const P2P_ACCOUNT_TYPES_BN = [
  'পার্সোনাল',
  'এজেন্ট',
  'মার্চেন্ট',
  'Email / Pay ID',
  'ব্যাংক / IBAN',
  'UPI ID',
];

const P2P_DELIVERY_TIMES_EN = ['5 min', '5-10 min', '15 min', '30 min'];
const P2P_DELIVERY_TIMES_BN = ['৫ মিনিট', '৫-১০ মিনিট', '১৫ মিনিট', '৩০ মিনিট'];

export function P2pHomeSection() {
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const {
    uid,
    me,
    lang,
    tr,
    p2pUsers,
    p2pTrades,
    p2pChats,
    unreadP2pChatCount,
    setP2pInboxOpen,
    openP2pChatWith,
    notifPermission,
    requestBrowserNotifs,
    notifSoundEnabled,
    toggleNotifSound,
    toast,
    copyText,
    updateP2pListing,
    saveP2pPaymentAccounts,
    createP2pTrade,
    resolveP2pTrade,
  } = useTelecom();

  const methodOptions = lang === 'bn' ? P2P_METHOD_OPTIONS_BN : P2P_METHOD_OPTIONS_EN;
  const accountTypeOptions = lang === 'bn' ? P2P_ACCOUNT_TYPES_BN : P2P_ACCOUNT_TYPES_EN;
  const deliveryTimeOptions = lang === 'bn' ? P2P_DELIVERY_TIMES_BN : P2P_DELIVERY_TIMES_EN;
  const ratePresets = useMemo(
    () => [
      { label: tr('১০০০ = ১০০০ (সমান)', '1000 = 1000 (1:1 Par)'), wallet: 1000, real: 1000 },
      { label: tr('১০০০ = ৯৫০ (৫% ছাড়)', '1000 = 950 (5% Off)'), wallet: 1000, real: 950 },
      { label: tr('১০০০ = ৯০০ (১০% ছাড়)', '1000 = 900 (10% Off)'), wallet: 1000, real: 900 },
      { label: tr('১০০০ = ৮৫০ (১৫% ছাড়)', '1000 = 850 (15% Off)'), wallet: 1000, real: 850 },
    ],
    [tr]
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const [sideTab, setSideTab] = useState<'buy' | 'sell'>('buy');
  const [showAll, setShowAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Trade Modal
  const [tradeTarget, setTradeTarget] = useState<P2pUserSummary | null>(null);
  const [tradeAmount, setTradeAmount] = useState('');
  const [tradeAccountId, setTradeAccountId] = useState('');
  const [tradeMethod, setTradeMethod] = useState('PayPal');
  const [tradePayNum, setTradePayNum] = useState('');
  const [tradeTrxId, setTradeTrxId] = useState('');
  const [tradeNote, setTradeNote] = useState('');
  const [sellInstant, setSellInstant] = useState(true);
  const [tradeBusy, setTradeBusy] = useState(false);

  // Seller / Buyer Board Comprehensive Form Modal
  const [setupOpen, setSetupOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);
  const [sellOpen, setSellOpen] = useState(true);
  const [walletPkgInput, setWalletPkgInput] = useState('1000');
  const [realPriceInput, setRealPriceInput] = useState('950');
  const [totalStockInput, setTotalStockInput] = useState('5000');
  const [minInput, setMinInput] = useState('100');
  const [maxInput, setMaxInput] = useState('10000');
  const [paymentAccountsInput, setPaymentAccountsInput] = useState<P2pPaymentAccount[]>([
    { id: 'pay_1', method: 'PayPal', accountType: 'Personal', countryTag: 'Global', accountNumber: '', instruction: '' },
  ]);
  const [deliveryTimeInput, setDeliveryTimeInput] = useState('5-10 min');
  const [contactLinkInput, setContactLinkInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [setupBusy, setSetupBusy] = useState(false);

  // My P2P Trades Modal
  const [tradesOpen, setTradesOpen] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const mySavedAccounts = useMemo(() => resolveUserP2pAccounts(me), [me]);

  const pendingTradesCount = useMemo(
    () => p2pTrades.filter((t) => t.status === 'pending').length,
    [p2pTrades]
  );

  // STRICT ACTIVE-ONLY: Only users who submitted & activated their P2P Board appear here!
  const activeSellersCount = useMemo(
    () => p2pUsers.filter((u) => u.id !== uid && !u.blocked && Boolean(u.p2pSellOpen)).length,
    [p2pUsers, uid]
  );
  const activeBuyersCount = useMemo(
    () => p2pUsers.filter((u) => u.id !== uid && !u.blocked && Boolean(u.p2pBuyOpen)).length,
    [p2pUsers, uid]
  );

  const rankedUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return p2pUsers
      .filter((u) => {
        if (u.id === uid || u.blocked) return false;
        if (sideTab === 'buy' && !u.p2pSellOpen) return false;
        if (sideTab === 'sell' && !u.p2pBuyOpen) return false;
        if (!q) return true;
        const userAccounts = resolveUserP2pAccounts(u);
        return (
          (u.name || '').toLowerCase().includes(q) ||
          (u.phone || '').includes(q) ||
          (u.shopName || '').toLowerCase().includes(q) ||
          (u.p2pMethods || []).some((m) => m.toLowerCase().includes(q)) ||
          userAccounts.some(
            (a) =>
              a.method.toLowerCase().includes(q) ||
              (a.countryTag || '').toLowerCase().includes(q) ||
              a.accountNumber.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => {
        const scoreDiff = getUserActivityScore(b, nowMs) - getUserActivityScore(a, nowMs);
        if (scoreDiff !== 0) return scoreDiff;
        const activeDiff = (Number(b.p2pActiveAt) || 0) - (Number(a.p2pActiveAt) || 0);
        if (activeDiff !== 0) return activeDiff;
        return getUserLastActiveMs(b) - getUserLastActiveMs(a);
      });
  }, [p2pUsers, uid, sideTab, searchQuery, nowMs]);

  const visibleUsers = showAll ? rankedUsers : rankedUsers.slice(0, 6);

  const computedPer1kRate = useMemo(() => {
    const w = Math.max(1, Number(walletPkgInput) || 1000);
    const r = Math.max(1, Number(realPriceInput) || 950);
    return Math.max(1, Math.round((r / w) * 1000));
  }, [walletPkgInput, realPriceInput]);

  const defaultAccType = lang === 'bn' ? 'পার্সোনাল' : 'Personal';
  const defaultMethodName = lang === 'bn' ? 'বিকাশ' : 'PayPal';

  const hydratePaymentDraft = (): P2pPaymentAccount[] => {
    if (mySavedAccounts.length > 0) {
      return mySavedAccounts.map((a, idx) => ({
        id: a.id || `pay_${idx + 1}`,
        method: a.method,
        accountType: a.accountType || defaultAccType,
        countryTag: a.countryTag || '',
        accountNumber: a.accountNumber,
        instruction: a.instruction || '',
      }));
    }
    return [
      {
        id: 'pay_1',
        method: defaultMethodName,
        accountType: defaultAccType,
        countryTag: lang === 'bn' ? 'Bangladesh' : 'Global',
        accountNumber: me?.phone || '',
        instruction: '',
      },
    ];
  };

  const openPaymentModal = () => {
    setPaymentAccountsInput(hydratePaymentDraft());
    setPaymentModalOpen(true);
  };

  const openSetupModal = (defaultSide?: 'sell' | 'buy') => {
    if (defaultSide === 'sell') {
      setSellOpen(true);
      setBuyOpen(Boolean(me?.p2pBuyOpen));
    } else if (defaultSide === 'buy') {
      setBuyOpen(true);
      setSellOpen(Boolean(me?.p2pSellOpen));
    } else {
      const hasAny = Boolean(me?.p2pSellOpen || me?.p2pBuyOpen);
      setSellOpen(hasAny ? Boolean(me?.p2pSellOpen) : true);
      setBuyOpen(Boolean(me?.p2pBuyOpen));
    }
    setWalletPkgInput(String(me?.p2pWalletPackage || 1000));
    setRealPriceInput(String(me?.p2pRealPrice || me?.p2pRate || 950));
    setTotalStockInput(String(me?.p2pTotalStock || Math.max(1000, Math.floor(me?.balance || 5000))));
    setMinInput(String(me?.p2pMin || 100));
    setMaxInput(String(me?.p2pMax || 10000));
    setPaymentAccountsInput(hydratePaymentDraft());
    setDeliveryTimeInput(me?.p2pDeliveryTime || deliveryTimeOptions[1]);
    setContactLinkInput(me?.p2pContactLink || '');
    setNoteInput(me?.p2pNote || '');
    setSetupOpen(true);
  };

  const tradeTargetAccounts = useMemo(() => resolveUserP2pAccounts(tradeTarget), [tradeTarget]);
  const selectedTradeAccount = useMemo(
    () =>
      tradeTargetAccounts.find((a) => a.id === tradeAccountId) ||
      tradeTargetAccounts.find((a) => a.method === tradeMethod) ||
      tradeTargetAccounts[0] ||
      null,
    [tradeTargetAccounts, tradeAccountId, tradeMethod]
  );

  const openTradeModal = (target: P2pUserSummary) => {
    const accounts = resolveUserP2pAccounts(target);
    const firstAcc = accounts[0];
    setTradeTarget(target);
    setTradeAmount('');
    setTradeAccountId(firstAcc?.id || '');
    setTradeMethod(firstAcc?.method || defaultMethodName);
    const myDefaultRecv = mySavedAccounts[0];
    setTradePayNum(myDefaultRecv?.accountNumber || me?.phone || '');
    setTradeTrxId('');
    setTradeNote('');
    setSellInstant(true);
  };

  const addPaymentAccountRow = () => {
    if (paymentAccountsInput.length >= MAX_P2P_PAYMENT_ACCOUNTS) {
      toast(
        tr(
          `সর্বোচ্চ ${MAX_P2P_PAYMENT_ACCOUNTS}টি পেমেন্ট সিস্টেম যোগ করা যাবে`,
          `Up to ${MAX_P2P_PAYMENT_ACCOUNTS} payment systems can be added`
        ),
        'err'
      );
      return;
    }
    const usedMethods = new Set(paymentAccountsInput.map((a) => a.method));
    const suggestions =
      lang === 'bn'
        ? ['বিকাশ', 'নগদ', 'PayPal', 'Wise', 'Binance Pay', 'UPI']
        : ['PayPal', 'Wise', 'Binance Pay', 'Payoneer', 'UPI', 'bKash'];
    const nextSuggestion = suggestions.find((m) => !usedMethods.has(m)) || suggestions[0];
    setPaymentAccountsInput((prev) => [
      ...prev,
      {
        id: `pay_${Date.now()}_${prev.length + 1}`,
        method: nextSuggestion,
        accountType: defaultAccType,
        countryTag: '',
        accountNumber: me?.phone || '',
        instruction: '',
      },
    ]);
  };

  const updatePaymentAccountRow = (id: string, patch: Partial<P2pPaymentAccount>) => {
    setPaymentAccountsInput((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removePaymentAccountRow = (id: string) => {
    if (paymentAccountsInput.length <= 1) {
      toast(tr('অন্তত ১টি পেমেন্ট সিস্টেম থাকতে হবে', 'At least 1 payment system is required'), 'err');
      return;
    }
    setPaymentAccountsInput((prev) => prev.filter((row) => row.id !== id));
  };

  const validatePaymentAccountsDraft = (): P2pPaymentAccount[] | null => {
    for (let i = 0; i < paymentAccountsInput.length; i++) {
      const acc = paymentAccountsInput[i];
      const method = (acc.method || '').trim();
      const num = (acc.accountNumber || '').trim();
      if (!method) {
        toast(
          tr(`পেমেন্ট সিস্টেম #${i + 1}-এর নাম লিখুন`, `Enter name for Payment System #${i + 1}`),
          'err'
        );
        return null;
      }
      if (!isCashPaymentMethodName(method) && num.length < 3) {
        toast(
          tr(`${method}-এর সঠিক নম্বর বা অ্যাকাউন্ট দিন`, `Enter valid account ID or number for ${method}`),
          'err'
        );
        return null;
      }
    }
    const normalized = normalizeP2pPaymentAccounts(paymentAccountsInput);
    if (normalized.length === 0) {
      toast(tr('অন্তত ১টি সঠিক পেমেন্ট সিস্টেম যোগ করুন', 'Add at least 1 valid payment system'), 'err');
      return null;
    }
    return normalized;
  };

  const handleSavePaymentModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = validatePaymentAccountsDraft();
    if (!cleaned) return;
    setPaymentBusy(true);
    const ok = await saveP2pPaymentAccounts(cleaned);
    setPaymentBusy(false);
    if (ok) setPaymentModalOpen(false);
  };

  const handleSaveSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellOpen && !buyOpen) {
      toast(
        tr('অন্তত "সেল বোর্ড" বা "বাই বোর্ড" চালু নির্বাচন করুন', 'Enable at least Sell Board or Buy Board'),
        'err'
      );
      return;
    }
    const wPkg = Number(walletPkgInput) || 0;
    const rPrice = Number(realPriceInput) || 0;
    if (!(wPkg >= 10) || !(rPrice >= 1)) {
      toast(tr('সঠিক ওয়ালেট টাকা ও আসল টাকার পরিমাণ দিন', 'Enter valid wallet and real money amounts'), 'err');
      return;
    }
    const cleanedAccounts = validatePaymentAccountsDraft();
    if (!cleanedAccounts) return;

    setSetupBusy(true);
    const ok = await updateP2pListing({
      p2pBuyOpen: buyOpen,
      p2pSellOpen: sellOpen,
      p2pRate: computedPer1kRate,
      p2pWalletPackage: wPkg,
      p2pRealPrice: rPrice,
      p2pTotalStock: Number(totalStockInput) || Number(maxInput) || 5000,
      p2pMin: Number(minInput) || 100,
      p2pMax: Number(maxInput) || 10000,
      p2pMethods: Array.from(new Set(cleanedAccounts.map((a) => a.method))),
      p2pAccountType: cleanedAccounts[0]?.accountType || defaultAccType,
      p2pPayNumber: cleanedAccounts[0]?.accountNumber || me?.phone || '',
      p2pPaymentAccounts: cleanedAccounts,
      p2pDeliveryTime: deliveryTimeInput,
      p2pContactLink: contactLinkInput,
      p2pNote: noteInput,
    });
    setSetupBusy(false);
    if (ok) setSetupOpen(false);
  };

  const handleDeactivateBoard = async () => {
    const fallbackAccounts = normalizeP2pPaymentAccounts(paymentAccountsInput);
    setSetupBusy(true);
    const ok = await updateP2pListing({
      p2pBuyOpen: false,
      p2pSellOpen: false,
      p2pRate: computedPer1kRate,
      p2pWalletPackage: Number(walletPkgInput) || 1000,
      p2pRealPrice: Number(realPriceInput) || 950,
      p2pTotalStock: Number(totalStockInput) || 5000,
      p2pMin: Number(minInput) || 100,
      p2pMax: Number(maxInput) || 10000,
      p2pMethods:
        fallbackAccounts.length > 0
          ? Array.from(new Set(fallbackAccounts.map((a) => a.method)))
          : [defaultMethodName],
      p2pAccountType: fallbackAccounts[0]?.accountType || defaultAccType,
      p2pPayNumber: fallbackAccounts[0]?.accountNumber || me?.phone || '',
      p2pPaymentAccounts: fallbackAccounts,
      p2pDeliveryTime: deliveryTimeInput,
      p2pContactLink: contactLinkInput,
      p2pNote: noteInput,
    });
    setSetupBusy(false);
    if (ok) setSetupOpen(false);
  };

  const tradeWalletAmt = Number(tradeAmount) || 0;
  const tradeTargetRate = Math.max(1, Number(tradeTarget?.p2pRate) || 1000);
  const tradeRealMoneyAmt =
    tradeWalletAmt > 0 ? Number(((tradeWalletAmt * tradeTargetRate) / 1000).toFixed(2)) : 0;

  const handleTradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tradeTarget) return;
    if (!(tradeWalletAmt > 0)) {
      toast(tr('সঠিক পরিমাণ লিখুন', 'Enter a valid amount'), 'err');
      return;
    }
    const minLim = Number(tradeTarget.p2pMin) || 10;
    const maxLim = Number(tradeTarget.p2pMax) || 100000;
    if (tradeWalletAmt < minLim || tradeWalletAmt > maxLim) {
      toast(
        tr(
          `পরিমাণ ৳${minLim} থেকে ৳${maxLim}-এর মধ্যে দিন`,
          `Amount must be between ৳${minLim} and ৳${maxLim}`
        ),
        'err'
      );
      return;
    }
    const effectiveMethod = selectedTradeAccount?.method || tradeMethod;
    if (sideTab === 'buy' && !isCashPaymentMethodName(effectiveMethod) && !tradeTrxId.trim()) {
      toast(tr('পেমেন্টের TrxID অথবা রেফারেন্স দিন', 'Enter payment TrxID or Reference ID'), 'err');
      return;
    }
    setTradeBusy(true);
    const ok = await createP2pTrade({
      side: sideTab,
      counterpartyUid: tradeTarget.id,
      amount: tradeWalletAmt,
      realAmount: tradeRealMoneyAmt,
      payMethod: selectedTradeAccount
        ? `${selectedTradeAccount.method}${selectedTradeAccount.accountType ? ` (${selectedTradeAccount.accountType})` : ''}`
        : tradeMethod,
      payNumber: tradePayNum,
      trxId: tradeTrxId,
      note: tradeNote,
      instantSend: sideTab === 'sell' ? sellInstant : false,
    });
    setTradeBusy(false);
    if (ok) {
      setTradeTarget(null);
    }
  };

  const handleResolve = async (tradeId: string, action: 'accept' | 'reject') => {
    setResolvingId(tradeId);
    await resolveP2pTrade(tradeId, action);
    setResolvingId(null);
  };

  const mySellActive = Boolean(me?.p2pSellOpen);
  const myBuyActive = Boolean(me?.p2pBuyOpen);
  const myAnyActive = mySellActive || myBuyActive;

  const renderPaymentAccountsEditor = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
          <CreditCard className="h-4 w-4 text-[var(--p)]" />
          <span>
            {tr(
              `নিজস্ব ও আন্তর্জাতিক পেমেন্ট সিস্টেম (১ থেকে ${MAX_P2P_PAYMENT_ACCOUNTS}টি)`,
              `Local & International Payment Systems (1-${MAX_P2P_PAYMENT_ACCOUNTS})`
            )}
          </span>
        </div>
        <span className="font-num rounded-full bg-[var(--card)] border border-[var(--line)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--p)]">
          {paymentAccountsInput.length}/{MAX_P2P_PAYMENT_ACCOUNTS}
        </span>
      </div>

      <p className="text-[11px] text-[var(--muted)] leading-relaxed">
        {tr(
          'এখানে ২ থেকে ৩টি দেশি বা বিদেশি পেমেন্ট মাধ্যম (PayPal, Wise, Binance, UPI, bKash ইত্যাদি) যোগ করলে যেকোনো দেশের বায়ার সহজে পেমেন্ট করতে পারবে।',
          'Add 2 to 3 local or international payment methods (PayPal, Wise, Binance, UPI, Bank IBAN, bKash, etc.) so buyers worldwide can pay seamlessly.'
        )}
      </p>

      <div className="space-y-2.5">
        {paymentAccountsInput.map((acc, idx) => (
          <div
            key={acc.id}
            className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[var(--text)]">
                {tr(`পেমেন্ট সিস্টেম #${idx + 1}`, `Payment System #${idx + 1}`)}
              </span>
              {paymentAccountsInput.length > 1 && (
                <button
                  type="button"
                  onClick={() => removePaymentAccountRow(acc.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-1 text-[11px] font-bold text-red-600 dark:text-red-400 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{tr('মুছুন', 'Remove')}</span>
                </button>
              )}
            </div>

            {/* Quick Method Presets */}
            <div className="flex flex-wrap gap-1.5">
              {methodOptions.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    updatePaymentAccountRow(acc.id, {
                      method: m,
                      accountNumber: isCashPaymentMethodName(m)
                        ? acc.accountNumber || m
                        : isCashPaymentMethodName(acc.accountNumber)
                        ? me?.phone || ''
                        : acc.accountNumber,
                    })
                  }
                  className={`min-h-[30px] rounded-xl border px-2.5 text-[11px] font-bold transition-colors ${
                    acc.method === m
                      ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                      : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Custom Method Name + Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                  {tr('পেমেন্ট সিস্টেমের নাম *', 'Payment System Name *')}
                </label>
                <input
                  type="text"
                  maxLength={35}
                  required
                  value={acc.method}
                  onChange={(e) => updatePaymentAccountRow(acc.id, { method: e.target.value })}
                  placeholder={tr('যেমন: PayPal / Wise / bKash / UPI', 'e.g. PayPal / Wise / Binance / UPI')}
                  className="w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-semibold outline-none focus:border-[var(--p)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                  {tr('অ্যাকাউন্ট ধরন', 'Account Type')}
                </label>
                <select
                  value={acc.accountType || defaultAccType}
                  onChange={(e) => updatePaymentAccountRow(acc.id, { accountType: e.target.value })}
                  className="w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-semibold outline-none focus:border-[var(--p)]"
                >
                  {accountTypeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                  {!accountTypeOptions.includes(acc.accountType || '') && acc.accountType && (
                    <option value={acc.accountType}>{acc.accountType}</option>
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                  {tr('নম্বর / ইমেইল / Pay ID / IBAN *', 'Account / Email / Pay ID / IBAN *')}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  required={!isCashPaymentMethodName(acc.method)}
                  value={acc.accountNumber}
                  onChange={(e) => updatePaymentAccountRow(acc.id, { accountNumber: e.target.value })}
                  placeholder={tr('নম্বর, ইমেইল বা IBAN লিখুন', 'email@domain.com / IBAN / Pay ID')}
                  className="font-num w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs font-semibold outline-none focus:border-[var(--p)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                  {tr('দেশ / কারেন্সি (ঐচ্ছিক)', 'Country / Currency (Optional)')}
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={acc.countryTag || ''}
                  onChange={(e) => updatePaymentAccountRow(acc.id, { countryTag: e.target.value })}
                  placeholder={tr('যেমন: Global / USD / UK / BD', 'e.g. Global · USD / UK / India / BD')}
                  className="w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs outline-none focus:border-[var(--p)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                {tr('সংক্ষিপ্ত নির্দেশনা (ঐচ্ছিক)', 'Short Payment Note (Optional)')}
              </label>
              <input
                type="text"
                maxLength={90}
                value={acc.instruction || ''}
                onChange={(e) => updatePaymentAccountRow(acc.id, { instruction: e.target.value })}
                placeholder={tr('যেমন: Send Money করে স্ক্রিনশট/TrxID দিন', 'e.g. Friends & Family / Instant Release')}
                className="w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-xs outline-none focus:border-[var(--p)]"
              />
            </div>
          </div>
        ))}
      </div>

      {paymentAccountsInput.length < MAX_P2P_PAYMENT_ACCOUNTS && (
        <button
          type="button"
          onClick={addPaymentAccountRow}
          className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--p)]/60 bg-[color-mix(in_srgb,var(--p)_6%,var(--card))] text-xs font-bold text-[var(--p)] hover:bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>
            {tr(
              `আরও পেমেন্ট সিস্টেম যোগ করুন (${paymentAccountsInput.length}/${MAX_P2P_PAYMENT_ACCOUNTS})`,
              `Add Another Payment System (${paymentAccountsInput.length}/${MAX_P2P_PAYMENT_ACCOUNTS})`
            )}
          </span>
        </button>
      )}
    </div>
  );

  return (
    <section className="space-y-3">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-[var(--text)]">{tr('P2P সিস্টেম', 'P2P Marketplace')}</h2>
          <span className="text-xs font-medium text-[var(--muted)]">Buy &amp; Sell Board</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (notifPermission !== 'granted') {
                void requestBrowserNotifs();
              } else {
                toggleNotifSound();
              }
            }}
            title={tr('নোটিফিকেশন ও সাউন্ড সেটিংস', 'Notification & Sound Settings')}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors ${
              notifPermission === 'granted' || notifSoundEnabled
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--line)] bg-[var(--card)] text-[var(--muted)]'
            }`}
          >
            {notifPermission === 'granted' ? (
              <BellRing className="h-3.5 w-3.5" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {notifPermission === 'granted' ? tr('নোটিফিকেশন চালু', 'Alerts On') : tr('নোটিফিকেশন অন', 'Enable Alerts')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setP2pInboxOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5 text-[var(--p)]" />
            <span>{tr('মেসেজ', 'Messages')}</span>
            {unreadP2pChatCount > 0 ? (
              <span className="font-num rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                {unreadP2pChatCount}
              </span>
            ) : p2pChats.length > 0 ? (
              <span className="font-num text-[10px] text-[var(--muted)]">
                ({p2pChats.length})
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => setTradesOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--p)]" />
            <span>{tr('লেনদেন', 'Trades')}</span>
            {pendingTradesCount > 0 && (
              <span className="font-num rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                {pendingTradesCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={openPaymentModal}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
          >
            <CreditCard className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{tr('পেমেন্ট সিস্টেম', 'Payment Methods')}</span>
            <span className="font-num rounded-full bg-[var(--bg)] px-1.5 py-0.2 text-[10px] font-extrabold text-[var(--p)]">
              {mySavedAccounts.length}/{MAX_P2P_PAYMENT_ACCOUNTS}
            </span>
          </button>
          <button
            type="button"
            onClick={() => openSetupModal('sell')}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-transform active:scale-95"
            style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{myAnyActive ? tr('আমার বোর্ড', 'My Board') : tr('সেল বোর্ড খুলুন', 'Open Seller Board')}</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="glass-card p-3.5 sm:p-4 space-y-3.5">
        {/* Buy & Sell Segmented Switch */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg)] p-1.5 border border-[var(--line)]">
          <button
            type="button"
            onClick={() => {
              setSideTab('buy');
              setShowAll(false);
            }}
            className={`flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-sm font-bold transition-all ${
              sideTab === 'buy'
                ? 'bonus-card shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            <ArrowDownLeft className="h-4 w-4" />
            <span>{tr('বাই', 'Buy')} ({activeSellersCount})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSideTab('sell');
              setShowAll(false);
            }}
            className={`flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-sm font-bold transition-all ${
              sideTab === 'sell'
                ? 'text-white shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--text)]'
            }`}
            style={
              sideTab === 'sell'
                ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                : undefined
            }
          >
            <ArrowUpRight className="h-4 w-4" />
            <span>{tr('সেল বোর্ড', 'Sell Board')} ({activeBuyersCount})</span>
          </button>
        </div>

        {/* Dedicated Seller Board Banner */}
        {(sideTab === 'sell' || myAnyActive) && (
          <div
            className={`rounded-2xl border p-3.5 transition-colors ${
              mySellActive
                ? 'border-emerald-500/40 bg-emerald-500/8'
                : 'border-[var(--p)]/35 bg-[color-mix(in_srgb,var(--p)_8%,var(--card))]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text)]">
                    <Store className="h-4 w-4 text-[var(--p)]" />
                    <span>{tr('আপনার P2P সেল বোর্ড', 'Your P2P Seller Board')}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      mySellActive
                        ? 'bg-emerald-600 text-white'
                        : myBuyActive
                        ? 'bg-[var(--p)] text-white'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {mySellActive
                      ? tr('সেল অ্যাক্টিভ', 'Sell Active')
                      : myBuyActive
                      ? tr('বাই অ্যাক্টিভ', 'Buy Active')
                      : tr('অ্যাক্টিভ নেই', 'Inactive')}
                  </span>
                </div>

                {myAnyActive ? (
                  <div className="font-num text-xs text-[var(--muted)] space-y-1 min-w-0">
                    <div className="[overflow-wrap:anywhere]">
                      {tr('রেট:', 'Rate:')}{' '}
                      <strong className="text-[var(--text)]">
                        {formatTk(me?.p2pWalletPackage || 1000)} {tr('ওয়ালেট', 'Wallet')} ={' '}
                        {formatTk(me?.p2pRealPrice || me?.p2pRate || 1000)} {tr('আসল টাকা', 'Real Cash')}
                      </strong>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {mySavedAccounts.map((acc) => (
                        <span
                          key={acc.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--card)] border border-[var(--line)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text)]"
                        >
                          <span>{acc.method}</span>
                          {acc.countryTag && (
                            <span className="text-[10px] text-[var(--p)]">[{acc.countryTag}]</span>
                          )}
                          <span className="text-[var(--muted)]">({acc.accountType || defaultAccType})</span>
                          <span>: {acc.accountNumber}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--muted)] leading-relaxed">
                    {tr(
                      'P2P-তে সেল করতে ফরম পূরণ করে ২–৩টি পেমেন্ট সিস্টেম ও আসল-নকল টাকার রেট দিয়ে সাবমিট করলে সব বায়ার সহজে পেমেন্ট করতে পারবে।',
                      'Complete your seller board with 1–3 local or international payment methods and your exchange rate to go live on P2P.'
                    )}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openPaymentModal}
                  className="min-h-[38px] rounded-xl border border-[var(--p)]/40 bg-[var(--card)] px-3 text-xs font-bold text-[var(--p)]"
                >
                  + {tr('পেমেন্ট', 'Methods')} ({mySavedAccounts.length}/{MAX_P2P_PAYMENT_ACCOUNTS})
                </button>
                <button
                  type="button"
                  onClick={() => openSetupModal('sell')}
                  className="shrink-0 min-h-[38px] rounded-xl px-4 text-xs font-bold text-white shadow-sm"
                  style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
                >
                  {myAnyActive
                    ? tr('বোর্ড আপডেট করুন', 'Update Board')
                    : tr('সেল ফরম পূরণ ও অ্যাক্টিভ করুন', 'Configure & Go Live')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active-only Info Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <div className="flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            <span>
              {sideTab === 'buy'
                ? tr(
                    'শুধুমাত্র ফরম সাবমিট করা অ্যাক্টিভ সেলাররা এখানে দেখাবে',
                    'Showing verified active sellers currently accepting orders'
                  )
                : tr(
                    'শুধুমাত্র অ্যাক্টিভ বায়ারদের তালিকা নিচে দেখাবে',
                    'Showing active buyers currently buying wallet balance'
                  )}
            </span>
          </div>
          <span className="font-num font-bold text-[var(--p)]">
            {tr(`অ্যাক্টিভ: ${rankedUsers.length} জন`, `Active: ${rankedUsers.length}`)}
          </span>
        </div>

        {/* Search */}
        {rankedUsers.length > 3 && (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(
              'সেলার নাম, পেমেন্ট মাধ্যম বা দেশ খুঁজুন...',
              'Search seller name, payment system, or country...'
            )}
            className="w-full min-h-[38px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 text-xs outline-none focus:border-[var(--p)]"
          />
        )}

        {/* Active P2P Users List */}
        {visibleUsers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] p-6 text-center text-xs text-[var(--muted)] space-y-2.5">
            <Users className="mx-auto h-7 w-7 opacity-50" />
            <p className="leading-relaxed">
              {sideTab === 'buy'
                ? tr(
                    'এই মুহূর্তে কোনো অ্যাক্টিভ সেলার বোর্ড চালু করেননি। সবার আগে সেল বোর্ড ফরম সাবমিট করে অ্যাক্টিভ হোন!',
                    'No active sellers online right now. Submit the Seller Board form to become the first active trader!'
                  )
                : tr(
                    'এই মুহূর্তে কোনো অ্যাক্টিভ বায়ার পাওয়া যায়নি। আপনি উপরে আপনার সেল বোর্ড অ্যাক্টিভ করতে পারেন।',
                    'No active buyers right now. You can activate your Seller Board above.'
                  )}
            </p>
            <button
              type="button"
              onClick={() => openSetupModal(sideTab === 'buy' ? 'sell' : 'buy')}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs"
              style={{ background: 'linear-gradient(135deg, var(--primary), var(--purple))' }}
            >
              <Store className="h-3.5 w-3.5" />
              <span>
                {sideTab === 'buy'
                  ? tr('সেল বোর্ড অ্যাক্টিভ করুন', 'Activate Seller Board')
                  : tr('বাই / সেল বোর্ড খুলুন', 'Open Buy / Sell Board')}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleUsers.map((u, idx) => {
              const online = isUserOnlineNow(u, nowMs);
              const isAgent = isAgentUser(u);
              const actScore = Number(u.activityCount) || 0;
              const p2pCount = Number(u.p2pTradesCount) || 0;
              const userAccounts = resolveUserP2pAccounts(u);
              const wPkg = Number(u.p2pWalletPackage) || 1000;
              const rPrice = Number(u.p2pRealPrice) || Number(u.p2pRate) || 1000;

              return (
                <div
                  key={u.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 hover:border-[var(--p)]/50 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className="h-11 w-11 rounded-2xl text-white font-bold text-base flex items-center justify-center shadow-xs"
                        style={{
                          background: isAgent
                            ? 'linear-gradient(135deg, #d97706, #f59e0b)'
                            : 'linear-gradient(135deg, var(--p), var(--p2))',
                        }}
                      >
                        {(u.name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <span
                        title={online ? tr('অনলাইন', 'Online') : tr('অফলাইন', 'Offline')}
                        className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg)] ${
                          online ? 'bg-[var(--neon-green)] animate-pulse' : 'bg-slate-400'
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {idx < 3 && (
                          <span className="font-num rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                            #{idx + 1} {tr('অ্যাক্টিভ', 'Active')}
                          </span>
                        )}
                        <span className="font-bold text-sm text-[var(--text)] truncate">
                          {u.name}
                        </span>
                        {isAgent && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            <BadgeCheck className="h-3 w-3" />
                            <span>{tr('এজেন্ট', 'Agent')}</span>
                          </span>
                        )}
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          {sideTab === 'buy'
                            ? tr('সেল বোর্ড অ্যাক্টিভ', 'Seller Active')
                            : tr('বাই বোর্ড অ্যাক্টিভ', 'Buyer Active')}
                        </span>
                      </div>

                      {/* Highlighted Real vs Wallet Rate */}
                      <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl bg-[var(--card)] border border-[var(--line)] px-2.5 py-1 text-xs overflow-hidden">
                        <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-num font-bold text-[var(--text)] min-w-0 [overflow-wrap:anywhere]">
                          {formatTk(wPkg)} {tr('ওয়ালেট', 'Wallet')} = {formatTk(rPrice)}{' '}
                          {tr('আসল টাকা', 'Real Cash')}
                        </span>
                        {wPkg !== 1000 && (
                          <span className="font-num text-[11px] text-[var(--muted)] [overflow-wrap:anywhere]">
                            ({tr('হাজারে', 'Per 1k')} ৳{u.p2pRate || Math.round((rPrice / wPkg) * 1000)})
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--muted)]">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            online ? 'text-emerald-600 dark:text-emerald-400' : ''
                          }`}
                        >
                          <Activity className="h-3 w-3" />
                          <span>{formatRelativeActive(u, nowMs, lang)}</span>
                        </span>
                        <span className="font-num">{tr('ডিল', 'Trades')}: {p2pCount}</span>
                        <span className="font-num">{tr('অ্যাক্টিভিটি', 'Activity')}: {actScore}</span>
                        {u.p2pDeliveryTime && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[var(--p)]">
                            <Timer className="h-3 w-3" />
                            <span>{u.p2pDeliveryTime}</span>
                          </span>
                        )}
                      </div>

                      {/* All Seller/Buyer Payment Methods Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                        {userAccounts.length > 0 ? (
                          userAccounts.map((acc) => (
                            <span
                              key={acc.id}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-0.5 font-semibold text-[var(--text)]"
                            >
                              <span>{acc.method}</span>
                              {acc.countryTag && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--p)]">
                                  <Globe className="h-2.5 w-2.5" />
                                  {acc.countryTag}
                                </span>
                              )}
                              {acc.accountType && (
                                <span className="text-[10px] text-[var(--muted)]">
                                  ({acc.accountType})
                                </span>
                              )}
                            </span>
                          ))
                        ) : (
                          <span className="font-semibold text-[var(--text)]">
                            {(u.p2pMethods || [defaultMethodName]).join(', ')} ({u.p2pAccountType || defaultAccType})
                          </span>
                        )}
                        <span className="font-num [overflow-wrap:anywhere]">
                          · {tr('সীমা', 'Limit')}: {formatTk(u.p2pMin || 100)}–{formatTk(u.p2pMax || 10000)}
                        </span>
                        {u.p2pTotalStock ? (
                          <span className="font-num [overflow-wrap:anywhere]">· {tr('স্টক', 'Stock')}: {formatTk(u.p2pTotalStock)}</span>
                        ) : null}
                      </div>

                      {u.p2pNote && (
                        <div className="text-[11px] text-[var(--muted)] truncate">
                          {u.p2pNote}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openP2pChatWith({
                          uid: u.id,
                          name: u.name,
                          phone: u.phone,
                        })
                      }
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-xs font-bold text-[var(--text)] hover:border-[var(--p)] transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[var(--p)]" />
                      <span>{tr('মেসেজ', 'Chat')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openTradeModal(u)}
                      className={`min-h-[40px] shrink-0 rounded-xl px-4 text-xs font-bold shadow-xs transition-transform active:scale-95 ${
                        sideTab === 'buy'
                          ? 'bg-[var(--green)] hover:bg-[var(--neon-green)] hover:text-[#17152A] text-white'
                          : 'text-white'
                      }`}
                      style={
                        sideTab === 'sell'
                          ? { background: 'linear-gradient(135deg, var(--primary), var(--purple))' }
                          : undefined
                      }
                    >
                      {sideTab === 'buy' ? tr('বাই / কিনুন', 'Buy Now') : tr('সেল / বিক্রি', 'Sell Now')}
                    </button>
                  </div>
                </div>
              );
            })}

            {rankedUsers.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="w-full min-h-[38px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--p)] hover:border-[var(--p)] transition-colors"
              >
                {showAll
                  ? tr('কম দেখুন', 'Show Less')
                  : tr(
                      `আরও ${rankedUsers.length - 6} জন অ্যাক্টিভ সেলার দেখুন`,
                      `View ${rankedUsers.length - 6} More Active Traders`
                    )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Trade Modal (Buy / Sell Action) */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {tradeTarget && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setTradeTarget(null)}
                className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-2 pb-3 sm:p-4 bg-black/55 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 40, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col max-h-[88dvh] overflow-hidden shadow-2xl"
                >
                  <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[var(--line)]">
                    <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-lg font-bold">
                          {sideTab === 'buy'
                            ? tr('P2P বাই রিকোয়েস্ট', 'P2P Buy Request')
                            : tr('P2P সেল করুন', 'P2P Sell Balance')}
                        </h3>
                        <p className="text-xs text-[var(--muted)]">
                          {tradeTarget.name} ({tradeTarget.phone}) ·{' '}
                          {formatRelativeActive(tradeTarget, nowMs, lang)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTradeTarget(null)}
                        aria-label={tr('বন্ধ করুন', 'Close')}
                        className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleTradeSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-3.5 space-y-3">
                {/* Rate Summary Banner */}
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs space-y-2 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[var(--muted)] shrink-0">{tr('নির্ধারিত রেট', 'Exchange Rate')}</span>
                    <span className="font-num font-bold text-[var(--text)] min-w-0 text-right [overflow-wrap:anywhere]">
                      {formatTk(tradeTarget.p2pWalletPackage || 1000)} {tr('ওয়ালেট', 'Wallet')} ={' '}
                      {formatTk(tradeTarget.p2pRealPrice || tradeTargetRate)} {tr('আসল টাকা', 'Real Cash')}
                    </span>
                  </div>
                  {tradeTarget.p2pDeliveryTime && (
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--muted)]">{tr('ডেলিভারি সময়', 'Delivery Time')}</span>
                      <span className="font-bold text-[var(--p)]">{tradeTarget.p2pDeliveryTime}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const target = tradeTarget;
                      setTradeTarget(null);
                      openP2pChatWith({
                        uid: target.id,
                        name: target.name,
                        phone: target.phone,
                      });
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--p)]/40 bg-[var(--card)] py-2 text-xs font-bold text-[var(--p)] hover:bg-[color-mix(in_srgb,var(--p)_8%,var(--card))]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{tr('লেনদেনের আগে মেসেজে কথা বলুন', 'Chat Before Trading')}</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                    {sideTab === 'buy'
                      ? tr(
                          `সেলারের পেমেন্ট সিস্টেম পছন্দ করুন (${tradeTargetAccounts.length}টি)`,
                          `Choose Seller Payment System (${tradeTargetAccounts.length})`
                        )
                      : tr('পেমেন্ট মাধ্যম নির্বাচন করুন', 'Select Payment System')}
                  </label>
                  {tradeTargetAccounts.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {tradeTargetAccounts.map((acc) => {
                        const isSelected = selectedTradeAccount?.id === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => {
                              setTradeAccountId(acc.id);
                              setTradeMethod(acc.method);
                            }}
                            className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                              isSelected
                                ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)] font-bold'
                                : 'border-[var(--line)] bg-[var(--bg)] text-[var(--text)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span>{acc.method}</span>
                              {(acc.countryTag || acc.accountType) && (
                                <span className="text-[10px] font-normal text-[var(--muted)]">
                                  {[acc.countryTag, acc.accountType].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {methodOptions.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setTradeMethod(m)}
                          className={`min-h-[34px] rounded-xl border px-3 text-xs font-bold ${
                            tradeMethod === m
                              ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                              : 'border-[var(--line)] bg-[var(--bg)]'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {sideTab === 'buy' && (selectedTradeAccount?.accountNumber || tradeTarget.p2pPayNumber || tradeTarget.phone) && (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-700 dark:text-emerald-300">
                        {selectedTradeAccount?.method || tradeMethod} (
                        {selectedTradeAccount?.accountType || tradeTarget.p2pAccountType || defaultAccType})
                        {selectedTradeAccount?.countryTag ? ` · ${selectedTradeAccount.countryTag}` : ''}
                      </div>
                      <div className="font-num text-sm font-bold mt-0.5 break-all">
                        {selectedTradeAccount?.accountNumber || tradeTarget.p2pPayNumber || tradeTarget.phone}
                      </div>
                      {selectedTradeAccount?.instruction && (
                        <div className="text-[11px] text-emerald-800 dark:text-emerald-200 mt-0.5">
                          {selectedTradeAccount.instruction}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          selectedTradeAccount?.accountNumber ||
                            tradeTarget.p2pPayNumber ||
                            tradeTarget.phone
                        )
                      }
                      className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[var(--card)] border border-[var(--line)] px-2.5 py-1.5 font-bold"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{tr('কপি', 'Copy')}</span>
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {sideTab === 'buy'
                      ? tr('কত ওয়ালেট (নকল) টাকা কিনবেন? (৳)', 'Wallet Amount to Buy (৳)')
                      : tr('কত ওয়ালেট টাকা বিক্রি করবেন? (৳)', 'Wallet Amount to Sell (৳)')}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={tradeAmount}
                    onChange={(e) => setTradeAmount(e.target.value)}
                    placeholder={`৳ ${tradeTarget.p2pMin || 100} - ${tradeTarget.p2pMax || 10000}`}
                    className="font-num w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--p)]"
                  />
                  {tradeWalletAmt > 0 && (
                    <div className="mt-2 bonus-card rounded-xl px-3 py-2 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 overflow-hidden">
                      <span className="min-w-0">
                        {sideTab === 'buy'
                          ? tr('আপনাকে আসল টাকা পাঠাতে হবে:', 'Real Money to Pay:')
                          : tr('আপনি আসল টাকা পাবেন:', 'Real Money You Receive:')}
                      </span>
                      <span className="font-num text-sm min-w-0 text-right [overflow-wrap:anywhere]">{formatTk(tradeRealMoneyAmt)}</span>
                    </div>
                  )}
                </div>

                {sideTab === 'sell' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSellInstant(true)}
                        className={`rounded-2xl border p-2.5 text-left text-xs transition-colors ${
                          sellInstant
                            ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)] font-bold'
                            : 'border-[var(--line)] bg-[var(--bg)]'
                        }`}
                      >
                        <div>{tr('তাৎক্ষণিক সেল', 'Instant Sell')}</div>
                        <div className="text-[10px] font-normal opacity-80">
                          {tr('সাথে সাথে ব্যালেন্স যাবে', 'Transfers balance immediately')}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSellInstant(false)}
                        className={`rounded-2xl border p-2.5 text-left text-xs transition-colors ${
                          !sellInstant
                            ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)] font-bold'
                            : 'border-[var(--line)] bg-[var(--bg)]'
                        }`}
                      >
                        <div>{tr('P2P রিকোয়েস্ট', 'P2P Request')}</div>
                        <div className="text-[10px] font-normal opacity-80">
                          {tr('টাকা পেয়ে রিলিজ করবেন', 'Release after receiving cash')}
                        </div>
                      </button>
                    </div>

                    {mySavedAccounts.length > 0 && (
                      <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-2.5 space-y-1.5">
                        <div className="text-[11px] font-bold text-[var(--muted)]">
                          {tr('আপনার সেভ করা পেমেন্ট অ্যাকাউন্ট থেকে বেছে নিন:', 'Pick from your saved accounts:')}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {mySavedAccounts.map((acc) => (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => {
                                setTradePayNum(acc.accountNumber);
                                setTradeMethod(acc.method);
                              }}
                              className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--p)]"
                            >
                              {acc.method}: <span className="font-num">{acc.accountNumber}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {sideTab === 'buy'
                      ? tr('আপনার যে নম্বর / অ্যাকাউন্ট থেকে পাঠিয়েছেন', 'Your Sender Phone / Email / Account ID')
                      : tr('আসল টাকা নেওয়ার অ্যাকাউন্ট / নম্বর', 'Your Receiving Account / Phone / Email')}
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={tradePayNum}
                    onChange={(e) => setTradePayNum(e.target.value)}
                    placeholder={tr('নম্বর / PayPal ইমেইল / IBAN', 'Phone / PayPal email / IBAN')}
                    className="font-num w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>

                {sideTab === 'buy' && !isCashPaymentMethodName(selectedTradeAccount?.method || tradeMethod) && (
                  <div>
                    <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                      {tr('ট্রানজ্যাকশন আইডি / রেফারেন্স (TrxID)', 'Transaction ID / Reference (TrxID)')}
                    </label>
                    <input
                      type="text"
                      maxLength={50}
                      value={tradeTrxId}
                      onChange={(e) => setTradeTrxId(e.target.value)}
                      placeholder={tr('যেমন: BGH89XYZ12', 'e.g. TXN89XYZ12')}
                      className="font-num uppercase w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--p)]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={tradeNote}
                    onChange={(e) => setTradeNote(e.target.value)}
                    placeholder={tr('যেকোনো বার্তা লিখুন...', 'Any instructions or notes...')}
                    className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>
                    </div>

                    <div className="shrink-0 border-t border-[var(--line)] bg-[var(--card)] px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                      <button
                        type="submit"
                        disabled={tradeBusy}
                        className={`w-full min-h-[46px] rounded-2xl font-bold text-white shadow-md active:scale-[0.98] transition-transform ${
                          sideTab === 'buy' ? 'bg-emerald-600' : ''
                        }`}
                        style={
                          sideTab === 'sell'
                            ? { background: 'linear-gradient(135deg, var(--p), var(--p2))' }
                            : undefined
                        }
                      >
                        {tradeBusy
                          ? tr('অপেক্ষা করুন...', 'Submitting...')
                          : sideTab === 'buy'
                          ? tr('বাই রিকোয়েস্ট পাঠান', 'Send Buy Request')
                          : sellInstant
                          ? tr('তাৎক্ষণিক সেল সম্পন্ন করুন', 'Complete Instant Sell')
                          : tr('সেল রিকোয়েস্ট পাঠান', 'Send Sell Request')}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Comprehensive P2P Seller / Buyer Board Modal */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {setupOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSetupOpen(false)}
                className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-2 pb-3 sm:p-4 bg-black/55 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 40, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col max-h-[88dvh] overflow-hidden shadow-2xl"
                >
                  <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[var(--line)]">
                    <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold">
                          {tr('P2P সেলার বোর্ড ফরম', 'P2P Seller Board Setup')}
                        </h3>
                        <p className="text-[11px] text-[var(--muted)]">
                          {tr(
                            'এই ফরম পূরণ করে সাবমিট করলেই P2P-তে অ্যাক্টিভ হবেন',
                            'Complete and submit this form to go live on the P2P board'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSetupOpen(false)}
                        aria-label={tr('বন্ধ করুন', 'Close')}
                        className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleSaveSetup} className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
                {/* Step 1: Board Type */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[var(--text)]">
                    {tr('১. বোর্ডের ধরন নির্বাচন করুন', '1. Select Board Mode')}
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSellOpen((v) => !v)}
                      className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                        sellOpen
                          ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold'
                          : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>{tr('সেল বোর্ড (বিক্রি)', 'Sell Board')}</span>
                        {sellOpen && <Check className="h-4 w-4" />}
                      </div>
                      <div className="text-[10px] font-normal mt-0.5">
                        {tr('আসল টাকার বিনিময়ে ওয়ালেট দেবেন', 'Sell wallet balance for real money')}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuyOpen((v) => !v)}
                      className={`rounded-2xl border p-3 text-left text-xs transition-colors ${
                        buyOpen
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)] font-bold'
                          : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>{tr('বাই বোর্ড (কিনুন)', 'Buy Board')}</span>
                        {buyOpen && <Check className="h-4 w-4" />}
                      </div>
                      <div className="text-[10px] font-normal mt-0.5">
                        {tr('অন্যদের থেকে ওয়ালেট টাকা কিনবেন', 'Buy wallet balance from others')}
                      </div>
                    </button>
                  </div>
                </div>

                {/* Step 2: Real Money vs Wallet Money Rate */}
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                      <Banknote className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {tr(
                          '২. কত আসল টাকায় কত নকল (ওয়ালেট) টাকা দিবেন',
                          '2. Exchange Rate (Real Cash vs Wallet Balance)'
                        )}
                      </span>
                    </label>
                  </div>

                  {/* Quick Exchange Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {ratePresets.map((p) => {
                      const active =
                        Number(walletPkgInput) === p.wallet && Number(realPriceInput) === p.real;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setWalletPkgInput(String(p.wallet));
                            setRealPriceInput(String(p.real));
                          }}
                          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                            active
                              ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                              : 'border-[var(--line)] bg-[var(--card)] text-[var(--muted)]'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('ওয়ালেট / নকল টাকা (৳)', 'Wallet Balance (৳)')}
                      </label>
                      <input
                        type="number"
                        min={10}
                        required
                        value={walletPkgInput}
                        onChange={(e) => setWalletPkgInput(e.target.value)}
                        placeholder="1000"
                        className="font-num w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-sm font-bold outline-none focus:border-[var(--p)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('আসল টাকা নেবেন (৳)', 'Real Money Price (৳)')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={realPriceInput}
                        onChange={(e) => setRealPriceInput(e.target.value)}
                        placeholder="950"
                        className="font-num w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-sm font-bold outline-none focus:border-[var(--p)]"
                      />
                    </div>
                  </div>

                  <div className="bonus-card rounded-xl p-2.5 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 overflow-hidden">
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {formatTk(Number(walletPkgInput) || 1000)} {tr('ওয়ালেট', 'Wallet')} ={' '}
                      {formatTk(Number(realPriceInput) || 950)} {tr('আসল টাকা', 'Real Cash')}
                    </span>
                    <span className="font-num text-[11px] shrink-0 [overflow-wrap:anywhere]">
                      {tr('হাজারে', 'Per 1k')} ৳{computedPer1kRate}
                    </span>
                  </div>
                </div>

                {/* Step 3: Multi Payment Receiving Accounts */}
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-3">
                  <div className="text-xs font-bold text-[var(--text)]">
                    {tr(
                      `৩. যেসব পেমেন্ট সিস্টেমের মাধ্যমে আসল টাকা নিবেন (সর্বোচ্চ ${MAX_P2P_PAYMENT_ACCOUNTS}টি)`,
                      `3. Your Payment Receiving Systems (Up to ${MAX_P2P_PAYMENT_ACCOUNTS})`
                    )}
                  </div>
                  {renderPaymentAccountsEditor()}
                </div>

                {/* Step 4: Stock, Limits, Delivery & Rules */}
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 min-w-0">
                      <ShieldCheck className="h-4 w-4 text-[var(--p)] shrink-0" />
                      <span>{tr('৪. স্টক, অর্ডার সীমা ও ডেলিভারি তথ্য', '4. Stock, Order Limits & Delivery')}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setTotalStockInput(String(Math.max(100, Math.floor(me?.balance || 0))))}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--p)] max-w-full [overflow-wrap:anywhere] text-left"
                    >
                      <Wallet className="h-3 w-3 shrink-0" />
                      <span>
                        {tr('মেইন ব্যালেন্স', 'Main Balance')} ({formatTk(me?.balance || 0)})
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('মোট স্টক (৳)', 'Total Stock (৳)')}
                      </label>
                      <input
                        type="number"
                        min={10}
                        value={totalStockInput}
                        onChange={(e) => setTotalStockInput(e.target.value)}
                        className="font-num w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 text-xs outline-none focus:border-[var(--p)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('সর্বনিম্ন (৳)', 'Min Order (৳)')}
                      </label>
                      <input
                        type="number"
                        min={10}
                        value={minInput}
                        onChange={(e) => setMinInput(e.target.value)}
                        className="font-num w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 text-xs outline-none focus:border-[var(--p)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('সর্বোচ্চ (৳)', 'Max Order (৳)')}
                      </label>
                      <input
                        type="number"
                        min={10}
                        value={maxInput}
                        onChange={(e) => setMaxInput(e.target.value)}
                        className="font-num w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 text-xs outline-none focus:border-[var(--p)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('সম্ভাব্য ডেলিভারি সময়', 'Estimated Delivery')}
                      </label>
                      <select
                        value={deliveryTimeInput}
                        onChange={(e) => setDeliveryTimeInput(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-xs font-semibold outline-none focus:border-[var(--p)]"
                      >
                        {deliveryTimeOptions.map((dt) => (
                          <option key={dt} value={dt}>
                            {dt}
                          </option>
                        ))}
                        {!deliveryTimeOptions.includes(deliveryTimeInput) && deliveryTimeInput && (
                          <option value={deliveryTimeInput}>{deliveryTimeInput}</option>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                        {tr('হোয়াটসঅ্যাপ / টেলিগ্রাম (ঐচ্ছিক)', 'WhatsApp / Telegram (Optional)')}
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={contactLinkInput}
                        onChange={(e) => setContactLinkInput(e.target.value)}
                        placeholder="+1... / @username"
                        className="font-num w-full min-h-[40px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 text-xs outline-none focus:border-[var(--p)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                      {tr('ক্রেতার জন্য শর্ত ও নির্দেশনা', 'Terms & Buyer Instructions')}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={220}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder={tr(
                        'যেমন: পেমেন্ট সেন্ড মানি করে সঠিক TrxID দিন, ৫ মিনিটে ওয়ালেট ব্যালেন্স পাবেন।',
                        'e.g. Send payment and submit TrxID; wallet funds released within 5 minutes.'
                      )}
                      className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-xs outline-none focus:border-[var(--p)]"
                    />
                  </div>
                </div>
                    </div>

                    <div className="shrink-0 border-t border-[var(--line)] bg-[var(--card)] px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center gap-2">
                      {myAnyActive && (
                        <button
                          type="button"
                          disabled={setupBusy}
                          onClick={() => void handleDeactivateBoard()}
                          className="inline-flex items-center justify-center gap-1 min-h-[46px] rounded-2xl border border-red-500/40 bg-red-500/10 px-3.5 text-xs font-bold text-red-600 dark:text-red-400 shrink-0"
                        >
                          <Power className="h-4 w-4" />
                          <span>{tr('বন্ধ করুন', 'Go Offline')}</span>
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={setupBusy}
                        className="flex-1 min-h-[46px] rounded-2xl font-bold text-sm text-white shadow-md active:scale-[0.98] transition-transform"
                        style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                      >
                        {setupBusy
                          ? tr('সাবমিট হচ্ছে...', 'Submitting...')
                          : tr('সাবমিট ও P2P অ্যাক্টিভ করুন', 'Submit & Activate P2P')}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* My P2P Trades & Incoming Requests Modal */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {tradesOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setTradesOpen(false)}
                className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-2 pb-3 sm:p-4 bg-black/55 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 40, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 max-h-[88dvh] overflow-y-auto overscroll-contain shadow-2xl"
                >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold">
                  {tr('আমার P2P লেনদেন', 'My P2P Trades')} ({p2pTrades.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setTradesOpen(false)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {p2pTrades.length === 0 ? (
                <div className="py-10 text-center text-sm text-[var(--muted)]">
                  {tr('এখনো কোনো P2P বাই বা সেল লেনদেন নেই', 'No P2P buy or sell trades yet')}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {p2pTrades.map((t) => {
                    const isSeller =
                      (t.side === 'buy' && t.counterpartyUid === uid) ||
                      (t.side === 'sell' && t.requesterUid === uid);
                    const otherName =
                      t.requesterUid === uid ? t.counterpartyName : t.requesterName;
                    const otherPhone =
                      t.requesterUid === uid ? t.counterpartyPhone : t.requesterPhone;
                    const statusColor =
                      t.status === 'pending'
                        ? 'text-amber-600 dark:text-amber-400'
                        : t.status === 'rejected'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400';

                    return (
                      <div
                        key={t.id}
                        className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2 overflow-hidden">
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-sm flex items-center gap-1.5">
                              {isSeller ? (
                                <Store className="h-4 w-4 text-amber-500 shrink-0" />
                              ) : (
                                <ArrowDownLeft className="h-4 w-4 text-emerald-500 shrink-0" />
                              )}
                              <span className="truncate">
                                {isSeller ? tr('সেল ডেলিভারি', 'Sell Delivery') : tr('বাই রিকোয়েস্ট', 'Buy Request')} ·{' '}
                                {otherName}
                              </span>
                            </div>
                            <div className="font-num text-xs text-[var(--muted)] mt-0.5 [overflow-wrap:anywhere]">
                              {otherPhone} · {t.payMethod}
                              {t.trxId ? ` · TrxID: ${t.trxId}` : ''} · {formatDate(t.createdAt, lang)}
                            </div>
                            {t.realAmount !== undefined && (
                              <div className="font-num text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5 [overflow-wrap:anywhere]">
                                {tr('ওয়ালেট', 'Wallet')}: {formatTk(t.amount)} · {tr('আসল পেমেন্ট', 'Real Payment')}:{' '}
                                {formatTk(t.realAmount)}
                              </div>
                            )}
                            {t.payNumber && (
                              <div className="font-num text-xs text-[var(--muted)] [overflow-wrap:anywhere]">
                                {tr('পেমেন্ট অ্যাকাউন্ট', 'Payment Account')}: {t.payNumber}
                              </div>
                            )}
                            {t.note && (
                              <div className="text-xs text-[var(--text)] mt-0.5 [overflow-wrap:anywhere]">
                                {t.note}
                              </div>
                            )}
                          </div>
                          <div className="text-right shrink-0 max-w-[42%] [overflow-wrap:anywhere]">
                            <div className="font-num text-sm sm:text-base font-bold">
                              {formatTk(t.amount)}
                            </div>
                            <div className={`text-xs font-bold ${statusColor}`}>
                              {statusLabel(t.status, lang)}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const otherUid =
                                t.requesterUid === uid ? t.counterpartyUid : t.requesterUid;
                              setTradesOpen(false);
                              openP2pChatWith({
                                uid: otherUid,
                                name: otherName,
                                phone: otherPhone,
                                tradeId: t.id,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--p)]/40 bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>{tr('মেসেজ / চ্যাট', 'Message / Chat')}</span>
                          </button>

                          {t.status === 'pending' && (
                            <div className="flex flex-wrap items-center gap-2">
                              {isSeller ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={resolvingId === t.id}
                                    onClick={() => handleResolve(t.id, 'accept')}
                                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>{tr('একসেপ্ট ও ব্যালেন্স পাঠান', 'Accept & Release')}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={resolvingId === t.id}
                                    onClick={() => handleResolve(t.id, 'reject')}
                                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    <span>{tr('বাতিল', 'Reject')}</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                                    <span>{tr('অপেক্ষায়', 'Waiting')}</span>
                                  </span>
                                  <button
                                    type="button"
                                    disabled={resolvingId === t.id}
                                    onClick={() => handleResolve(t.id, 'reject')}
                                    className="rounded-lg border border-red-500/40 px-2.5 py-1 text-xs font-bold text-red-600 dark:text-red-400"
                                  >
                                    {tr('বাতিল করুন', 'Cancel')}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}

      {/* Dedicated My Payment Systems Modal (Add 1-3 Custom Payment Systems) */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {paymentModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setPaymentModalOpen(false)}
                className="fixed inset-0 z-[82] flex items-end sm:items-center justify-center p-2 pb-3 sm:p-4 bg-black/55 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 40, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col max-h-[88dvh] overflow-hidden shadow-2xl"
                >
                  <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[var(--line)]">
                    <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[var(--line)] sm:hidden" />
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-bold">
                          {tr('আমার P2P পেমেন্ট সিস্টেম', 'My P2P Payment Systems')}
                        </h3>
                        <p className="text-[11px] text-[var(--muted)]">
                          {tr(
                            '২–৩টি দেশি বা আন্তর্জাতিক পেমেন্ট সিস্টেম সেভ করলে সব বায়ার যেকোনো মাধ্যমে পেমেন্ট করতে পারবে',
                            'Save 1–3 local or international payment methods so buyers worldwide can pay you'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPaymentModalOpen(false)}
                        aria-label={tr('বন্ধ করুন', 'Close')}
                        className="h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <form
                    onSubmit={handleSavePaymentModal}
                    className="flex-1 min-h-0 flex flex-col overflow-hidden"
                  >
                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-3">
                      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5">
                        {renderPaymentAccountsEditor()}
                      </div>
                    </div>

                    <div className="shrink-0 border-t border-[var(--line)] bg-[var(--card)] px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentModalOpen(false)}
                        className="min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-4 text-xs font-bold text-[var(--text)]"
                      >
                        {tr('বাতিল', 'Cancel')}
                      </button>
                      <button
                        type="submit"
                        disabled={paymentBusy}
                        className="flex-1 min-h-[46px] rounded-2xl font-bold text-sm text-white shadow-md active:scale-[0.98] transition-transform"
                        style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                      >
                        {paymentBusy
                          ? tr('সেভ হচ্ছে...', 'Saving...')
                          : tr('পেমেন্ট সিস্টেম সেভ করুন', 'Save Payment Systems')}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
}
