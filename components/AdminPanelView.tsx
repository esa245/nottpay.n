'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Globe,
  Headset,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutDashboard,
  MapPin,
  MessageSquareText,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Users,
  Wallet,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  onValue,
  push,
  ref,
  serverTimestamp,
} from 'firebase/database';
import { signInWithEmailAndPassword } from 'firebase/auth';
import {
  auth,
  buildDatabaseErrorInfo,
  EMAIL_DOMAIN,
  OperationType,
  rtdb,
  rtdbReadOnce,
  rtdbWriteRemove,
  rtdbWriteSet,
  rtdbWriteUpdate,
  saveOfflineCache,
} from '@/lib/firebase';
import {
  bestCampaign,
  DEF_SETTINGS,
  DEPOSIT_METHOD_PRESETS,
  FEATS,
  formatDate,
  formatTk,
  getAdaptiveAmtClass,
  getFeatTitle,
  getGigCategoryMeta,
  isAgentPending,
  isAgentUser,
  normalizeDepositMethods,
  OP_COLORS,
  resolveDepositMethods,
  statusLabel,
  tsMillis,
} from '@/lib/constants';
import type {
  AppSettings,
  DepositPaymentMethod,
  DepositRecord,
  OrderRecord,
  SupportTicketRecord,
  UserProfile,
} from '@/lib/types';
import { loadLocalSnapshot, saveLocalSnapshot, useTelecom } from './TelecomContext';
import { InnerTopBar } from './InnerTopBar';
import { LogoBox, ScreenshotImage } from './BrandMedia';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'deposits'
  | 'support'
  | 'agents'
  | 'users'
  | 'gigs'
  | 'catalog'
  | 'promos'
  | 'settings';

export function AdminPanelView() {
  const {
    cfg,
    C,
    ops,
    offers,
    banners,
    camps,
    uid,
    lang,
    tr,
    toggleLang,
    toast,
    navigate,
    seedStarterCatalog,
    userGigs,
    gigOrders,
    updateUserGig,
    deleteUserGig,
    resolveGigOrder,
  } = useTelecom();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [allOrders, setAllOrders] = useState<OrderRecord[]>(() =>
    loadLocalSnapshot('nottpay_admin_orders', [])
  );
  const [allDeposits, setAllDeposits] = useState<DepositRecord[]>(() =>
    loadLocalSnapshot('nottpay_admin_deposits', [])
  );
  const [allUsers, setAllUsers] = useState<UserProfile[]>(() =>
    loadLocalSnapshot('nottpay_admin_users', [])
  );
  const [allSupportTickets, setAllSupportTickets] = useState<SupportTicketRecord[]>(() =>
    loadLocalSnapshot('nottpay_admin_supportTickets', [])
  );
  const [permError, setPermError] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Filters
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'done' | 'rejected'>('pending');
  const [depFilter, setDepFilter] = useState<'all' | 'pending' | 'done' | 'rejected'>('pending');
  const [supportFilter, setSupportFilter] = useState<'all' | 'pending' | 'analyzing' | 'resolved' | 'rejected'>('pending');
  const [agentSearch, setAgentSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [quickBalanceSearch, setQuickBalanceSearch] = useState('');

  // Support Analysis Modal & Screenshot Lightbox
  const [activeTicket, setActiveTicket] = useState<SupportTicketRecord | null>(null);
  const [ticketStatusDraft, setTicketStatusDraft] = useState<'pending' | 'analyzing' | 'resolved' | 'rejected'>('resolved');
  const [ticketAnalysisDraft, setTicketAnalysisDraft] = useState('');
  const [zoomScreenshot, setZoomScreenshot] = useState<string | null>(null);

  // Balance Add / Deduct Modal
  const [adjustUser, setAdjustUser] = useState<UserProfile | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'deduct'>('add');
  const [adjustWallet, setAdjustWallet] = useState<'balance' | 'bonus' | 'savingsBalance'>('balance');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');

  // Operator & Offer Forms
  const [opFormOpen, setOpFormOpen] = useState(false);
  const [opName, setOpName] = useState('');
  const [opShort, setOpShort] = useState('');
  const [opLogo, setOpLogo] = useState('');
  const [opColor, setOpColor] = useState(OP_COLORS[0]);
  const [opOrder, setOpOrder] = useState('1');

  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [offerOpId, setOfferOpId] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerCat, setOfferCat] = useState<'internet' | 'minute' | 'bundle'>('internet');
  const [offerAudience, setOfferAudience] = useState<'all' | 'agent' | 'user'>('all');
  const [offerPrice, setOfferPrice] = useState('');
  const [offerAgentPrice, setOfferAgentPrice] = useState('');
  const [offerAgentComm, setOfferAgentComm] = useState('');
  const [offerRegPrice, setOfferRegPrice] = useState('');
  const [offerValidity, setOfferValidity] = useState('');
  const [offerTag, setOfferTag] = useState('');
  const [offerNote, setOfferNote] = useState('');

  // Banner & Campaign Forms
  const [bannerFormOpen, setBannerFormOpen] = useState(false);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSub, setBannerSub] = useState('');
  const [bannerBtn, setBannerBtn] = useState('');
  const [bannerImg, setBannerImg] = useState('');
  const [bannerBg1, setBannerBg1] = useState('#e5126f');
  const [bannerBg2, setBannerBg2] = useState('#ff4d94');
  const [bannerLinkType, setBannerLinkType] = useState('offers');
  const [bannerLinkVal, setBannerLinkVal] = useState('');

  const [campFormOpen, setCampFormOpen] = useState(false);
  const [campName, setCampName] = useState('');
  const [campType, setCampType] = useState<'deposit' | 'recharge'>('deposit');
  const [campValType, setCampValType] = useState<'percent' | 'fixed'>('percent');
  const [campValue, setCampValue] = useState('');
  const [campMinAmt, setCampMinAmt] = useState('');
  const [campMaxBonus, setCampMaxBonus] = useState('');

  // Settings edits layered over live cfg
  const [settingsEdits, setSettingsEdits] = useState<AppSettings>({});
  const normalizedCfgSiteName =
    cfg.siteName && cfg.siteName.trim().toLowerCase() === 'mytelecom'
      ? DEF_SETTINGS.siteName
      : cfg.siteName;
  const legacySignupZero =
    cfg.signupBonus === 0 && cfg.refSignupBonus === undefined && cfg.referrerReward === undefined;
  const normalizedCfgPatch = useMemo<Partial<AppSettings>>(
    () => ({
      ...(normalizedCfgSiteName ? { siteName: normalizedCfgSiteName } : {}),
      ...(legacySignupZero ? { signupBonus: DEF_SETTINGS.signupBonus } : {}),
    }),
    [normalizedCfgSiteName, legacySignupZero]
  );
  const settingsDraft = useMemo<AppSettings>(
    () => ({
      ...DEF_SETTINGS,
      ...cfg,
      ...normalizedCfgPatch,
      ...settingsEdits,
      features: {
        ...(cfg.features || {}),
        ...(settingsEdits.features || {}),
      },
    }),
    [cfg, normalizedCfgPatch, settingsEdits]
  );
  const setSettingsDraft = (updater: (prev: AppSettings) => AppSettings) => {
    setSettingsEdits((prev) =>
      updater({
        ...DEF_SETTINGS,
        ...cfg,
        ...normalizedCfgPatch,
        ...prev,
        features: { ...(cfg.features || {}), ...(prev.features || {}) },
      })
    );
  };
  const depositMethodsDraft = useMemo(
    () => resolveDepositMethods(settingsDraft, { includeInactive: true }),
    [settingsDraft]
  );

  const syncLegacyPayFields = (methodsList: DepositPaymentMethod[]) => {
    const findNum = (keys: string[]) => {
      const found = methodsList.find(
        (m) =>
          keys.includes(m.id.toLowerCase()) ||
          keys.includes(m.name.trim().toLowerCase())
      );
      return found ? found.number || '' : '';
    };
    return {
      payBkash: findNum(['bkash', 'বিকাশ']),
      payNagad: findNum(['nagad', 'নগদ']),
      payRocket: findNum(['rocket', 'রকেট']),
      payBank: findNum(['bank', 'ব্যাংক']),
    };
  };

  const setDepositMethodsDraft = (nextList: DepositPaymentMethod[]) => {
    const legacyPatch = syncLegacyPayFields(nextList);
    setSettingsDraft((s) => ({
      ...s,
      ...legacyPatch,
      depositPaymentMethods: nextList,
    }));
  };

  const addDepositMethodRow = (preset?: {
    id?: string;
    name: string;
    color: string;
    accountType: string;
    countryTag?: string;
    currencyCode?: string;
  }) => {
    const uidKey = preset?.id
      ? depositMethodsDraft.some((m) => m.id === preset.id)
        ? `${preset.id}_${Date.now().toString(36).slice(-4)}`
        : preset.id
      : `pay_${Date.now().toString(36).slice(-5)}`;
    const next: DepositPaymentMethod[] = [
      ...depositMethodsDraft,
      {
        id: uidKey,
        name: preset?.name || tr('নতুন পেমেন্ট', 'New Payment'),
        number: '',
        accountType: preset?.accountType || tr('পার্সোনাল', 'Personal'),
        countryTag: preset?.countryTag || '',
        currencyCode: preset?.currencyCode || '',
        logoUrl: '',
        color: preset?.color || '#7c3aed',
        instruction: '',
        active: true,
      },
    ];
    setDepositMethodsDraft(next);
  };

  const updateDepositMethodRow = (id: string, patch: Partial<DepositPaymentMethod>) => {
    const next = depositMethodsDraft.map((m) => (m.id === id ? { ...m, ...patch } : m));
    setDepositMethodsDraft(next);
  };

  const removeDepositMethodRow = (id: string) => {
    if (depositMethodsDraft.length <= 1) {
      toast(
        tr(
          'অন্তত ১টি পেমেন্ট সিস্টেম থাকতে হবে (বন্ধ করতে চাইলে অফ টগল করুন)',
          'At least 1 payment method is required (toggle off to hide)'
        ),
        'err'
      );
      return;
    }
    setDepositMethodsDraft(depositMethodsDraft.filter((m) => m.id !== id));
  };

  const [savingSettings, setSavingSettings] = useState(false);
  const [smmBalState, setSmmBalState] = useState<{
    loading: boolean;
    balance?: string;
    currency?: string;
    error?: string;
  }>({ loading: false });
  const [rechargeBalState, setRechargeBalState] = useState<{
    loading: boolean;
    balance?: string;
    currency?: string;
    error?: string;
  }>({ loading: false });

  // Admin Login form if not signed in
  const [adminEmailOrPhone, setAdminEmailOrPhone] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    if (!uid) return;

    const sub = <T extends { id: string; createdAt?: unknown }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      let received = false;
      const applyVal = (val: unknown) => {
        const rows: T[] =
          val && typeof val === 'object'
            ? Object.entries(val as Record<string, Omit<T, 'id'>>)
                .filter(([, item]) => item && typeof item === 'object')
                .map(([id, item]) => ({ id, ...item } as T))
            : [];
        rows.sort((a, b) => tsMillis(b.createdAt as never) - tsMillis(a.createdAt as never));
        setter(rows);
        saveLocalSnapshot(`nottpay_admin_${colName}`, rows);
      };

      const unsub = onValue(
        ref(rtdb, colName),
        (snap) => {
          received = true;
          setPermError('');
          const rawVal = snap.val();
          if (rawVal && typeof rawVal === 'object') {
            saveOfflineCache(colName, rawVal);
          }
          applyVal(rawVal);
        },
        (error) => {
          const info = buildDatabaseErrorInfo(error, OperationType.LIST, colName);
          console.warn(`Admin ${colName} listener:`, info);
          if (typeof navigator !== 'undefined' && navigator.onLine) {
            setPermError(
              error.message || 'Realtime Database permission or configuration error'
            );
          }
        }
      );

      const fbTimer = setTimeout(() => {
        if (received) return;
        void rtdbReadOnce(colName)
          .then((val) => {
            if (!received) applyVal(val);
          })
          .catch(() => {});
      }, 2000);

      return () => {
        clearTimeout(fbTimer);
        unsub();
      };
    };

    const u1 = sub<OrderRecord>('orders', setAllOrders);
    const u2 = sub<DepositRecord>('deposits', setAllDeposits);
    const u3 = sub<UserProfile>('users', setAllUsers);
    const u4 = sub<SupportTicketRecord>('supportTickets', setAllSupportTickets);

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [uid]);

  const userMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    allUsers.forEach((u) => map.set(u.id, u));
    return map;
  }, [allUsers]);

  const pendingOrdersCount = useMemo(
    () => allOrders.filter((o) => o.status === 'pending').length,
    [allOrders]
  );
  const pendingDepositsCount = useMemo(
    () => allDeposits.filter((d) => d.status === 'pending').length,
    [allDeposits]
  );
  const pendingSupportCount = useMemo(
    () => allSupportTickets.filter((t) => t.status === 'pending' || t.status === 'analyzing').length,
    [allSupportTickets]
  );

  const filteredOrders = useMemo(
    () =>
      allOrders.filter((o) => orderFilter === 'all' || o.status === orderFilter),
    [allOrders, orderFilter]
  );

  const filteredDeposits = useMemo(
    () =>
      allDeposits.filter((d) => depFilter === 'all' || d.status === depFilter),
    [allDeposits, depFilter]
  );

  const filteredSupportTickets = useMemo(
    () =>
      allSupportTickets.filter((t) => supportFilter === 'all' || t.status === supportFilter),
    [allSupportTickets, supportFilter]
  );

  const pendingAgentUsers = useMemo(
    () => allUsers.filter((u) => isAgentPending(u)),
    [allUsers]
  );

  const approvedAgentUsers = useMemo(
    () => allUsers.filter((u) => isAgentUser(u)),
    [allUsers]
  );

  const regularUsers = useMemo(
    () => allUsers.filter((u) => !isAgentUser(u) && !isAgentPending(u)),
    [allUsers]
  );

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    return allUsers
      .filter((u) => {
        const isAg = isAgentUser(u);
        const isPend = isAgentPending(u);
        if (!isAg && !isPend) return false;
        if (agentFilter === 'pending' && !isPend) return false;
        if (agentFilter === 'approved' && !isAg) return false;
        if (!q) return true;
        return (
          (u.name || '').toLowerCase().includes(q) ||
          (u.phone || '').includes(q) ||
          (u.fullAddress || '').toLowerCase().includes(q) ||
          (u.shopName || '').toLowerCase().includes(q) ||
          (u.refCode || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aPend = isAgentPending(a) ? 0 : 1;
        const bPend = isAgentPending(b) ? 0 : 1;
        return aPend - bPend;
      });
  }, [allUsers, agentSearch, agentFilter]);

  const filteredRegularUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return regularUsers.filter((u) => {
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.phone || '').includes(q) ||
        (u.fullAddress || '').toLowerCase().includes(q) ||
        (u.refCode || '').toLowerCase().includes(q)
      );
    });
  }, [regularUsers, userSearch]);

  const quickBalanceMatches = useMemo(() => {
    const q = quickBalanceSearch.trim().toLowerCase();
    const pool = allUsers.filter((u) => {
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.phone || '').includes(q) ||
        (u.refCode || '').toLowerCase().includes(q) ||
        (u.shopName || '').toLowerCase().includes(q)
      );
    });
    return pool.slice(0, q ? 8 : 4);
  }, [allUsers, quickBalanceSearch]);

  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = adminEmailOrPhone.trim();
    const email = raw.includes('@') ? raw : `${raw}${EMAIL_DOMAIN}`;
    setLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, email, adminPass);
      toast(tr('এডমিন লগইন সফল', 'Admin signed in successfully'), 'ok');
    } catch (err: unknown) {
      toast((err as Error)?.message || tr('লগইন ব্যর্থ হয়েছে', 'Login failed'), 'err');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleCheckSmmBalance = async () => {
    setSmmBalState({ loading: true });
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setSmmBalState({ loading: false, error: tr('আগে লগইন করুন', 'Please log in first') });
        return;
      }
      const res = await fetch('/api/smm?action=provider_balance', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        configured?: boolean;
        balance?: string;
        currency?: string;
        error?: string;
      };
      if (data.configured === false) {
        setSmmBalState({
          loading: false,
          error: tr('SMM_API_KEY অথবা SMM API URL সেট করা নেই', 'SMM_API_KEY or SMM API URL is not set'),
        });
      } else if (!res.ok || data.error) {
        setSmmBalState({ loading: false, error: data.error || tr('চেক ব্যর্থ', 'Check failed') });
      } else {
        setSmmBalState({
          loading: false,
          balance: String(data.balance ?? '0'),
          currency: String(data.currency ?? 'USD'),
        });
      }
    } catch {
      setSmmBalState({ loading: false, error: tr('সার্ভার সংযোগ ব্যর্থ', 'Server connection failed') });
    }
  };

  const handleCheckRechargeBalance = async () => {
    setRechargeBalState({ loading: true });
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setRechargeBalState({ loading: false, error: tr('আগে লগইন করুন', 'Please log in first') });
        return;
      }
      const res = await fetch('/api/recharge?action=provider_balance', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        configured?: boolean;
        balance?: string;
        currency?: string;
        error?: string;
      };
      if (data.configured === false) {
        setRechargeBalState({
          loading: false,
          error:
            data.error ||
            tr('RECHARGE_API_KEY অথবা রিচার্জ API URL সেট করা নেই', 'RECHARGE_API_KEY or Recharge API URL is not set'),
        });
      } else if (!res.ok || data.error) {
        setRechargeBalState({ loading: false, error: data.error || tr('চেক ব্যর্থ', 'Check failed') });
      } else {
        setRechargeBalState({
          loading: false,
          balance: String(data.balance ?? '0'),
          currency: String(data.currency ?? 'BDT'),
        });
      }
    } catch {
      setRechargeBalState({ loading: false, error: tr('সার্ভার সংযোগ ব্যর্থ', 'Server connection failed') });
    }
  };

  // Order Actions
  const handleOrderStatus = async (order: OrderRecord, nextStatus: 'done' | 'rejected') => {
    if (order.status !== 'pending') return;
    setBusyId(order.id);
    try {
      const updates: Record<string, unknown> = {
        [`orders/${order.id}/status`]: nextStatus,
      };

      const targetUser = userMap.get(order.uid);
      if (nextStatus === 'rejected' && targetUser) {
        updates[`users/${order.uid}/balance`] = (targetUser.balance || 0) + (order.paidMain || 0);
        updates[`users/${order.uid}/bonus`] = (targetUser.bonus || 0) + (order.paidBonus || 0);
        const ledgerKey = push(ref(rtdb, 'ledger')).key;
        if (ledgerKey) {
          updates[`ledger/${ledgerKey}`] = {
            uid: order.uid,
            type: 'refund',
            amount: order.total || 0,
            note: `${tr('রিফান্ড:', 'Refund:')} ${order.title || tr('অর্ডার বাতিল', 'Order rejected')}`,
            createdAt: serverTimestamp(),
          };
        }
      }

      if (nextStatus === 'done') {
        const cb = bestCampaign(camps, 'recharge', order.amount || 0, {});
        if (cb && cb.bonus > 0 && targetUser && (order.type === 'recharge' || order.type === 'offer')) {
          updates[`users/${order.uid}/bonus`] = (targetUser.bonus || 0) + cb.bonus;
          const cbKey = push(ref(rtdb, 'ledger')).key;
          if (cbKey) {
            updates[`ledger/${cbKey}`] = {
              uid: order.uid,
              type: 'cashback',
              amount: cb.bonus,
              note: `${tr('ক্যাশব্যাক:', 'Cashback:')} ${cb.camp.name}`,
              createdAt: serverTimestamp(),
            };
          }
        }
        if (order.agentCommission && order.agentCommission > 0 && targetUser) {
          updates[`users/${order.uid}/balance`] =
            (targetUser.balance || 0) + order.agentCommission;
          const agKey = push(ref(rtdb, 'ledger')).key;
          if (agKey) {
            updates[`ledger/${agKey}`] = {
              uid: order.uid,
              type: 'agent_commission',
              amount: order.agentCommission,
              note: `${tr('এজেন্ট অফার কমিশন:', 'Agent Commission:')} ${order.title || ''}`,
              createdAt: serverTimestamp(),
            };
          }
        }
        const refPct = Number(C('refCommissionPercent')) || 0;
        if (refPct > 0 && targetUser?.refBy) {
          const referrer = allUsers.find((u) => u.refCode === targetUser.refBy);
          const comm = Math.floor(((order.amount || 0) * refPct) / 100);
          if (referrer && comm > 0 && referrer.id !== order.uid) {
            updates[`users/${referrer.id}/balance`] = (referrer.balance || 0) + comm;
            const refKey = push(ref(rtdb, 'ledger')).key;
            if (refKey) {
              updates[`ledger/${refKey}`] = {
                uid: referrer.id,
                type: 'referral',
                amount: comm,
                note: `${tr('রেফারেল কমিশন', 'Referral Commission')} (${targetUser.name})`,
                createdAt: serverTimestamp(),
              };
            }
          }
        }
      }

      await rtdbWriteUpdate('', updates);
      toast(
        nextStatus === 'done'
          ? tr('অর্ডার সফল করা হয়েছে', 'Order marked as completed')
          : tr('অর্ডার বাতিল ও রিফান্ড হয়েছে', 'Order rejected & refunded'),
        'ok'
      );
    } catch (err: unknown) {
      toast(`${tr('আপডেট ব্যর্থ:', 'Update failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setBusyId(null);
    }
  };

  // Deposit Actions
  const handleDepositStatus = async (dep: DepositRecord, nextStatus: 'done' | 'rejected') => {
    if (dep.status !== 'pending') return;
    setBusyId(dep.id);
    try {
      const updates: Record<string, unknown> = {
        [`deposits/${dep.id}/status`]: nextStatus,
      };

      if (nextStatus === 'done') {
        const targetUser = userMap.get(dep.uid);
        if (targetUser) {
          const bonusInfo = bestCampaign(camps, 'deposit', dep.amount || 0, {
            method: dep.method,
          });
          const bonusGain = bonusInfo?.bonus || 0;
          const agentBonusPct = dep.isAgentPurchase ? Number(C('agentDepositBonusPercent')) || 0 : 0;
          const agentBonus =
            agentBonusPct > 0 ? Math.floor(((dep.amount || 0) * agentBonusPct) / 100) : 0;

          updates[`users/${dep.uid}/balance`] =
            (targetUser.balance || 0) + (dep.amount || 0) + agentBonus;
          updates[`users/${dep.uid}/bonus`] = (targetUser.bonus || 0) + bonusGain;

          if (agentBonus > 0) {
            const agKey = push(ref(rtdb, 'ledger')).key;
            if (agKey) {
              updates[`ledger/${agKey}`] = {
                uid: dep.uid,
                type: 'agent_bonus',
                amount: agentBonus,
                note: `${tr('এজেন্ট টাকা ক্রয় বোনাস', 'Agent Stock Bonus')} (${agentBonusPct}%)`,
                createdAt: serverTimestamp(),
              };
            }
          }
          if (bonusGain > 0 && bonusInfo) {
            const ledgerKey = push(ref(rtdb, 'ledger')).key;
            if (ledgerKey) {
              updates[`ledger/${ledgerKey}`] = {
                uid: dep.uid,
                type: 'bonus',
                amount: bonusGain,
                note: `${tr('ডিপোজিট বোনাস:', 'Deposit Bonus:')} ${bonusInfo.camp.name}`,
                createdAt: serverTimestamp(),
              };
            }
          }
        }
      }

      await rtdbWriteUpdate('', updates);
      toast(
        nextStatus === 'done'
          ? dep.isAgentPurchase
            ? tr('এজেন্ট টাকা ক্রয় অ্যাপ্রুভ হয়েছে', 'Agent stock purchase approved')
            : tr('অ্যাড মানি অ্যাপ্রুভ হয়েছে', 'Deposit approved')
          : tr('রিকোয়েস্ট বাতিল হয়েছে', 'Request rejected'),
        'ok'
      );
    } catch (err: unknown) {
      toast(`${tr('আপডেট ব্যর্থ:', 'Update failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setBusyId(null);
    }
  };

  // User Actions
  const handleAgentApplication = async (u: UserProfile, decision: 'approved' | 'rejected') => {
    setBusyId(u.id);
    try {
      await rtdbWriteUpdate(`users/${u.id}`, {
        role: decision === 'approved' ? 'agent' : 'user',
        agentStatus: decision,
      });
      toast(
        decision === 'approved'
          ? tr(`${u.name}-এর এজেন্ট আবেদন একসেপ্ট করা হয়েছে`, `${u.name}'s Agent application approved`)
          : tr(`${u.name}-এর এজেন্ট আবেদন বাতিল করা হয়েছে`, `${u.name}'s Agent application rejected`),
        'ok'
      );
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAgentRole = async (u: UserProfile) => {
    setBusyId(u.id);
    try {
      const makeAgent = !isAgentUser(u);
      await rtdbWriteUpdate(`users/${u.id}`, {
        role: makeAgent ? 'agent' : 'user',
        agentStatus: makeAgent ? 'approved' : 'none',
      });
      toast(
        makeAgent
          ? tr(`${u.name}-কে এজেন্ট করা হয়েছে`, `${u.name} promoted to Agent`)
          : tr(`${u.name}-কে সাধারণ ইউজার করা হয়েছে`, `${u.name} changed to Regular User`),
        'ok'
      );
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBlock = async (u: UserProfile) => {
    setBusyId(u.id);
    try {
      await rtdbWriteUpdate(`users/${u.id}`, { blocked: !u.blocked });
      toast(
        u.blocked
          ? tr('ইউজার আনব্লক হয়েছে', 'User unblocked')
          : tr('ইউজার ব্লক হয়েছে', 'User blocked'),
        'ok'
      );
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setBusyId(null);
    }
  };

  const openBalanceModal = (
    target: UserProfile,
    mode: 'add' | 'deduct',
    defaultNote = ''
  ) => {
    setAdjustUser(target);
    setAdjustMode(mode);
    setAdjustWallet('balance');
    setAdjustAmount('');
    setAdjustNote(defaultNote);
  };

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustUser) return;
    const rawNum = Number(adjustAmount);
    const cleanAmount = Math.abs(rawNum);
    if (!cleanAmount || Number.isNaN(cleanAmount) || !Number.isFinite(cleanAmount)) {
      toast(tr('সঠিক টাকার পরিমাণ দিন', 'Enter a valid amount'), 'err');
      return;
    }

    const currentVal =
      adjustWallet === 'balance'
        ? Number(adjustUser.balance) || 0
        : adjustWallet === 'bonus'
        ? Number(adjustUser.bonus) || 0
        : Number(adjustUser.savingsBalance) || 0;

    if (adjustMode === 'deduct' && cleanAmount > currentVal) {
      toast(
        tr(
          `এই ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান: ${formatTk(currentVal)})`,
          `Insufficient balance in this wallet (Current: ${formatTk(currentVal)})`
        ),
        'err'
      );
      return;
    }

    const delta = adjustMode === 'add' ? cleanAmount : -cleanAmount;
    const nextVal = Math.max(0, Math.round((currentVal + delta) * 100) / 100);
    const walletLabelBn =
      adjustWallet === 'balance'
        ? 'মেইন ব্যালেন্স'
        : adjustWallet === 'bonus'
        ? 'বোনাস'
        : 'সেভিংস';
    const walletLabelEn =
      adjustWallet === 'balance'
        ? 'Main Balance'
        : adjustWallet === 'bonus'
        ? 'Bonus'
        : 'Savings';

    const finalNote =
      adjustNote.trim() ||
      (adjustMode === 'add'
        ? tr(`এডমিন টাকা দিয়েছে (${walletLabelBn})`, `Admin Added Money (${walletLabelEn})`)
        : tr(`এডমিন টাকা কেটেছে (${walletLabelBn})`, `Admin Deducted Money (${walletLabelEn})`));

    setBusyId(adjustUser.id);
    try {
      const updates: Record<string, unknown> = {
        [`users/${adjustUser.id}/${adjustWallet}`]: nextVal,
      };
      const ledgerKey = push(ref(rtdb, 'ledger')).key;
      if (ledgerKey) {
        updates[`ledger/${ledgerKey}`] = {
          uid: adjustUser.id,
          type: adjustMode === 'add' ? 'admin_credit' : 'admin_deduct',
          amount: delta,
          note: finalNote,
          createdAt: serverTimestamp(),
        };
      }
      const notifKey = push(ref(rtdb, `notifications/${adjustUser.id}`)).key;
      if (notifKey) {
        updates[`notifications/${adjustUser.id}/${notifKey}`] = {
          type: 'admin_balance',
          title:
            adjustMode === 'add'
              ? tr('একাউন্টে টাকা যোগ হয়েছে', 'Money Added to Account')
              : tr('একাউন্ট থেকে টাকা কাটা হয়েছে', 'Money Deducted from Account'),
          body:
            adjustMode === 'add'
              ? tr(
                  `এডমিন আপনার ${walletLabelBn}-এ ${formatTk(cleanAmount)} দিয়েছেন। (${finalNote})`,
                  `Admin added ${formatTk(cleanAmount)} to your ${walletLabelEn}. (${finalNote})`
                )
              : tr(
                  `এডমিন আপনার ${walletLabelBn} থেকে ${formatTk(cleanAmount)} কেটে নিয়েছেন। (${finalNote})`,
                  `Admin deducted ${formatTk(cleanAmount)} from your ${walletLabelEn}. (${finalNote})`
                ),
          fromUid: uid || 'admin',
          fromName: tr('এডমিন', 'Admin'),
          read: false,
          createdAt: Date.now(),
        };
      }

      await rtdbWriteUpdate('', updates);
      setAllUsers((prev) => {
        const nextList = prev.map((item) =>
          item.id === adjustUser.id ? { ...item, [adjustWallet]: nextVal } : item
        );
        saveLocalSnapshot('nottpay_admin_users', nextList);
        return nextList;
      });

      toast(
        adjustMode === 'add'
          ? tr(
              `${adjustUser.name}-কে ${formatTk(cleanAmount)} দেওয়া হয়েছে`,
              `Added ${formatTk(cleanAmount)} to ${adjustUser.name}`
            )
          : tr(
              `${adjustUser.name} থেকে ${formatTk(cleanAmount)} কাটা হয়েছে`,
              `Deducted ${formatTk(cleanAmount)} from ${adjustUser.name}`
            ),
        'ok'
      );
      setAdjustUser(null);
      setAdjustAmount('');
      setAdjustNote('');
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setBusyId(null);
    }
  };

  // Catalog Actions
  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opName.trim()) return;
    try {
      const newKey = push(ref(rtdb, 'operators')).key;
      if (!newKey) return;
      await rtdbWriteSet(`operators/${newKey}`, {
        name: opName.trim(),
        short: opShort.trim() || opName.trim().slice(0, 6),
        logo: opLogo.trim(),
        color: opColor,
        order: Number(opOrder) || 1,
        active: true,
      });
      toast(tr('অপারেটর যোগ হয়েছে', 'Operator added'), 'ok');
      setOpFormOpen(false);
      setOpName('');
      setOpShort('');
      setOpLogo('');
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    }
  };

  const handleAddOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOpId = offerOpId || ops[0]?.id || '';
    if (!targetOpId || !offerTitle.trim() || !(Number(offerPrice) > 0)) {
      toast(tr('অপারেটর, শিরোনাম ও মূল্য দিন', 'Enter operator, title, and price'), 'err');
      return;
    }
    try {
      const newKey = push(ref(rtdb, 'offers')).key;
      if (!newKey) return;
      await rtdbWriteSet(`offers/${newKey}`, {
        operatorId: targetOpId,
        title: offerTitle.trim(),
        category: offerCat,
        audience: offerAudience,
        price: Number(offerPrice),
        agentPrice: Number(offerAgentPrice) || 0,
        agentCommission: Number(offerAgentComm) || 0,
        regularPrice: Number(offerRegPrice) || 0,
        validityLabel: offerValidity.trim(),
        tag: offerTag.trim(),
        note: offerNote.trim(),
        order: offers.length + 1,
        active: true,
      });
      toast(tr('অফার যোগ হয়েছে', 'Offer added'), 'ok');
      setOfferFormOpen(false);
      setOfferTitle('');
      setOfferPrice('');
      setOfferAgentPrice('');
      setOfferAgentComm('');
      setOfferRegPrice('');
      setOfferValidity('');
      setOfferTag('');
      setOfferNote('');
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const newKey = push(ref(rtdb, 'banners')).key;
      if (!newKey) return;
      await rtdbWriteSet(`banners/${newKey}`, {
        title: bannerTitle.trim(),
        subtitle: bannerSub.trim(),
        buttonText: bannerBtn.trim(),
        imageUrl: bannerImg.trim(),
        bg1: bannerBg1,
        bg2: bannerBg2,
        shine: true,
        linkType: bannerLinkType,
        linkValue: bannerLinkVal.trim(),
        order: banners.length + 1,
        active: true,
      });
      toast(tr('ব্যানার যোগ হয়েছে', 'Banner added'), 'ok');
      setBannerFormOpen(false);
      setBannerTitle('');
      setBannerSub('');
      setBannerBtn('');
      setBannerImg('');
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    }
  };

  const handleAddCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim() || !(Number(campValue) > 0)) {
      toast(tr('ক্যাম্পেইনের নাম ও বোনাস মান দিন', 'Enter campaign name and bonus value'), 'err');
      return;
    }
    try {
      const newKey = push(ref(rtdb, 'campaigns')).key;
      if (!newKey) return;
      await rtdbWriteSet(`campaigns/${newKey}`, {
        name: campName.trim(),
        type: campType,
        valueType: campValType,
        value: Number(campValue),
        minAmount: Number(campMinAmt) || 0,
        maxBonus: Number(campMaxBonus) || 0,
        method: 'any',
        operatorId: 'any',
        active: true,
      });
      toast(tr('ক্যাম্পেইন যোগ হয়েছে', 'Campaign added'), 'ok');
      setCampFormOpen(false);
      setCampName('');
      setCampValue('');
      setCampMinAmt('');
      setCampMaxBonus('');
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    }
  };

  const handleDeleteDoc = async (colName: string, id: string) => {
    try {
      await rtdbWriteRemove(`${colName}/${id}`);
      toast(tr('মুছে ফেলা হয়েছে', 'Deleted'), 'ok');
    } catch (err: unknown) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + ((err as Error)?.message || ''), 'err');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const cleanedDepositMethods = normalizeDepositMethods(depositMethodsDraft);
      const legacyPatch = syncLegacyPayFields(cleanedDepositMethods);
      const payload: Record<string, unknown> = {
        ...settingsDraft,
        ...legacyPatch,
        depositPaymentMethods: cleanedDepositMethods,
      };
      await rtdbWriteUpdate('settings/app', payload);
      setSettingsEdits({});
      toast(tr('সেটিংস ও পেমেন্ট সিস্টেম সেভ হয়েছে', 'Settings & payment methods saved'), 'ok');
    } catch (err: unknown) {
      toast(`${tr('সেভ ব্যর্থ:', 'Save failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveDepositMethodsOnly = async () => {
    setSavingSettings(true);
    try {
      const cleanedDepositMethods = normalizeDepositMethods(depositMethodsDraft);
      if (cleanedDepositMethods.length === 0) {
        toast(tr('অন্তত ১টি পেমেন্ট সিস্টেমের নাম লিখুন', 'Enter at least 1 payment method name'), 'err');
        setSavingSettings(false);
        return;
      }
      const legacyPatch = syncLegacyPayFields(cleanedDepositMethods);
      await rtdbWriteUpdate('settings/app', {
        ...legacyPatch,
        depositPaymentMethods: cleanedDepositMethods,
      });
      setSettingsEdits((prev) => {
        const next = { ...prev };
        delete next.depositPaymentMethods;
        delete next.payBkash;
        delete next.payNagad;
        delete next.payRocket;
        delete next.payBank;
        return next;
      });
      toast(
        tr(
          `${cleanedDepositMethods.length}টি অ্যাড মানি পেমেন্ট সিস্টেম সেভ হয়েছে`,
          `${cleanedDepositMethods.length} Add Money payment methods saved`
        ),
        'ok'
      );
    } catch (err: unknown) {
      toast(`${tr('সেভ ব্যর্থ:', 'Save failed:')} ` + ((err as Error)?.message || ''), 'err');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!uid) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[var(--card)] border border-[var(--line)] p-6 shadow-xl relative">
          <button
            type="button"
            onClick={toggleLang}
            className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--p)]" />
            <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--p)_14%,var(--card))] text-[var(--p)]">
            <Shield className="h-7 w-7" />
          </div>
          <h1 className="text-center text-xl font-bold mb-1">
            {tr('এডমিন প্যানেল লগইন', 'Admin Panel Login')}
          </h1>
          <p className="text-center text-xs text-[var(--muted)] mb-5">
            {tr(`${C('siteName')} ম্যানেজ করতে এডমিন অ্যাকাউন্টে প্রবেশ করুন`, `Sign in with Admin credentials to manage ${C('siteName')}`)}
          </p>
          <form onSubmit={handleAdminSignIn} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                {tr('ইমেইল বা মোবাইল নম্বর', 'Email or Mobile Number')}
              </label>
              <input
                type="text"
                required
                value={adminEmailOrPhone}
                onChange={(e) => setAdminEmailOrPhone(e.target.value)}
                placeholder="admin@domain.com / +1234567890"
                className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                {tr('পাসওয়ার্ড', 'Password')}
              </label>
              <input
                type="password"
                required
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder={tr('পাসওয়ার্ড', 'Password')}
                className="w-full min-h-[46px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-sm outline-none focus:border-[var(--p)]"
              />
            </div>
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full min-h-[48px] rounded-2xl font-bold text-white shadow-lg"
              style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
            >
              {loggingIn ? tr('লগইন হচ্ছে...', 'Signing in...') : tr('এডমিন প্যানেলে প্রবেশ করুন', 'Sign In to Admin Panel')}
            </button>
          </form>
          <button
            type="button"
            onClick={() => navigate('#/')}
            className="mt-3 w-full min-h-[42px] rounded-2xl text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)]"
          >
            {tr('ইউজার অ্যাপে ফিরে যান', 'Back to User App')}
          </button>
        </div>
      </div>
    );
  }

  const openTicketAnalysis = (ticket: SupportTicketRecord) => {
    setActiveTicket(ticket);
    setTicketStatusDraft(
      ticket.status === 'analyzing' || ticket.status === 'resolved' || ticket.status === 'rejected'
        ? ticket.status
        : 'resolved'
    );
    setTicketAnalysisDraft(ticket.adminAnalysis || ticket.adminReply || '');
  };

  const handleSaveTicketAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    const cleanAnalysis = ticketAnalysisDraft.trim().slice(0, 1000);
    if (!cleanAnalysis) {
      toast(tr('এনালাইসিস বা সমাধান নোট লিখুন', 'Enter analysis or resolution note'), 'err');
      return;
    }
    setBusyId(activeTicket.id);
    try {
      const now = Date.now();
      const notifId = push(ref(rtdb, `notifications/${activeTicket.uid}`)).key;
      const updates: Record<string, unknown> = {
        [`supportTickets/${activeTicket.id}/status`]: ticketStatusDraft,
        [`supportTickets/${activeTicket.id}/adminAnalysis`]: cleanAnalysis,
        [`supportTickets/${activeTicket.id}/adminReply`]: cleanAnalysis,
        [`supportTickets/${activeTicket.id}/analyzedAt`]: now,
      };
      if (notifId) {
        updates[`notifications/${activeTicket.uid}/${notifId}`] = {
          type: 'p2p_trade',
          title: tr('সাপোর্ট এনালাইসিস আপডেট', 'Support Analysis Update'),
          body: cleanAnalysis.slice(0, 140),
          fromUid: uid || 'admin',
          fromName: tr('এডমিন সাপোর্ট', 'Admin Support'),
          read: false,
          createdAt: now,
        };
      }
      await rtdbWriteUpdate('', updates);
      toast(tr('সাপোর্ট এনালাইসিস সেভ ও ইউজারকে জানানো হয়েছে', 'Support analysis saved & user notified'), 'ok');
      setActiveTicket(null);
    } catch (error) {
      toast(`${tr('ব্যর্থ:', 'Failed:')} ` + (error instanceof Error ? error.message : String(error)), 'err');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; Icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'overview', label: tr('ড্যাশবোর্ড', 'Overview'), Icon: LayoutDashboard },
    { id: 'orders', label: tr('অর্ডার', 'Orders'), Icon: ShoppingBag, badge: pendingOrdersCount },
    { id: 'deposits', label: tr('অ্যাড মানি', 'Add Money'), Icon: Wallet, badge: pendingDepositsCount },
    { id: 'support', label: tr('সাপোর্ট এনালাইসিস', 'Support'), Icon: Headset, badge: pendingSupportCount },
    { id: 'agents', label: tr('এজেন্ট লিস্ট', 'Agents'), Icon: Store, badge: pendingAgentUsers.length },
    { id: 'users', label: tr('সাধারণ ইউজার', 'Users'), Icon: Users, badge: regularUsers.length },
    { id: 'gigs', label: tr('সার্ভিস গিগ', 'Service Gigs'), Icon: BriefcaseBusiness, badge: userGigs.length },
    { id: 'catalog', label: tr('অপারেটর ও অফার', 'Operators & Offers'), Icon: Layers },
    { id: 'promos', label: tr('ব্যানার ও অফার', 'Banners & Promos'), Icon: ImageIcon },
    { id: 'settings', label: tr('সেটিংস', 'Settings'), Icon: Settings },
  ];

  return (
    <div className="pb-12">
      <InnerTopBar title={tr('এডমিন প্যানেল', 'Admin Panel')} backTo="#/" />

      <div className="px-4 md:px-6 pt-4 space-y-4">
        {/* Language & Quick Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <Globe className="h-4 w-4 text-[var(--p)]" />
            <span>
              {tr(
                'আন্তর্জাতিক পেমেন্ট ও দ্বিভাষিক অ্যাডমিন প্যানেল',
                'Global Payments & Bilingual Admin Control'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p)]/40 bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] px-3 py-1 text-xs font-bold text-[var(--p)]"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{lang === 'en' ? 'EN · বাংলায় দেখুন' : 'বাংলা · Switch to EN'}</span>
          </button>
        </div>

        {permError && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">
                {tr('Realtime Database সংযোগ/অনুমতি সতর্কতা', 'Realtime Database Connection / Permission Warning')}
              </div>
              <p className="mt-0.5 opacity-90">
                {permError} — {tr('Firebase প্রজেক্টে Realtime Database রুলস যাচাই করুন।', 'Check Realtime Database rules in your Firebase project.')}
              </p>
            </div>
          </div>
        )}

        {/* Admin Sub-Navigation */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-[var(--card)] border border-[var(--line)] p-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-xl px-3.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === t.id
                  ? 'text-white shadow-xs'
                  : 'text-[var(--text)] hover:bg-[var(--bg)]'
              }`}
              style={
                tab === t.id
                  ? { background: 'linear-gradient(135deg, var(--p), var(--p2))' }
                  : undefined
              }
            >
              <t.Icon className="h-4 w-4" />
              <span>{t.label}</span>
              {t.badge ? (
                <span
                  className={`font-num text-[11px] font-bold ${
                    tab === t.id ? 'text-white/90' : 'text-[var(--p)]'
                  }`}
                >
                  ({t.badge})
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 text-left hover:border-[var(--p)] transition-colors"
              >
                <div className="text-xs text-[var(--muted)]">{tr('পেন্ডিং অর্ডার', 'Pending Orders')}</div>
                <div className="mt-1 font-num text-2xl font-bold text-[var(--p)]">
                  {pendingOrdersCount}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('deposits')}
                className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 text-left hover:border-[var(--p)] transition-colors"
              >
                <div className="text-xs text-[var(--muted)]">{tr('পেন্ডিং অ্যাড মানি', 'Pending Deposits')}</div>
                <div className="mt-1 font-num text-2xl font-bold text-amber-500">
                  {pendingDepositsCount}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAgentFilter('pending');
                  setTab('agents');
                }}
                className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 text-left hover:border-[var(--p)] transition-colors"
              >
                <div className="text-xs text-[var(--muted)]">{tr('পেন্ডিং এজেন্ট আবেদন', 'Pending Agents')}</div>
                <div className="mt-1 font-num text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {pendingAgentUsers.length}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('support')}
                className="rounded-2xl bg-[var(--card)] border border-[var(--line)] p-4 text-left hover:border-[var(--p)] transition-colors"
              >
                <div className="text-xs text-[var(--muted)]">{tr('সাপোর্ট ও স্ক্রিনশট', 'Support Tickets')}</div>
                <div className="mt-1 font-num text-2xl font-bold text-rose-500">
                  {pendingSupportCount}
                </div>
              </button>
            </div>

            {/* 2 Sectors: Agents List & Regular Users List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setAgentFilter('all');
                  setTab('agents');
                }}
                className="flex items-center justify-between gap-3 rounded-3xl border border-amber-500/40 bg-amber-500/10 p-4 text-left hover:border-amber-500 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-2xl bg-amber-500 text-white grid place-items-center shrink-0">
                    <Store className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
                      {tr('এজেন্ট লিস্ট সেক্টর', 'Agent Directory')}
                    </div>
                    <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                      {tr(
                        `সক্রিয় এজেন্ট: ${approvedAgentUsers.length} · পেন্ডিং আবেদন: ${pendingAgentUsers.length}`,
                        `Active: ${approvedAgentUsers.length} · Pending: ${pendingAgentUsers.length}`
                      )}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white">
                  {tr('দেখুন', 'View')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('users')}
                className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--p)]/35 bg-[color-mix(in_srgb,var(--p)_8%,var(--card))] p-4 text-left hover:border-[var(--p)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-11 w-11 rounded-2xl text-white grid place-items-center shrink-0"
                    style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                  >
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text)]">
                      {tr('সাধারণ ইউজার সেক্টর', 'Users Directory')}
                    </div>
                    <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                      {tr(`মোট সাধারণ ইউজার: ${regularUsers.length}`, `Total Regular Users: ${regularUsers.length}`)}
                    </div>
                  </div>
                </div>
                <span
                  className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                >
                  {tr('দেখুন', 'View')}
                </span>
              </button>
            </div>

            {/* Quick Give / Deduct Balance Control */}
            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-xl bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)] grid place-items-center shrink-0">
                    <Wallet className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold">
                      {tr('সরাসরি টাকা দিন / টাকা কাটুন', 'Direct Add / Deduct User Money')}
                    </h2>
                    <p className="text-[11px] text-[var(--muted)]">
                      {tr(
                        'যেকোনো ইউজার বা এজেন্ট খুঁজে সরাসরি ব্যালেন্স যোগ করুন অথবা কেটে নিন',
                        'Find any user or agent to immediately credit or deduct balance'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quickBalanceSearch}
                  onChange={(e) => setQuickBalanceSearch(e.target.value)}
                  placeholder={tr(
                    'নাম, মোবাইল নম্বর বা রেফার কোড লিখে খুঁজুন...',
                    'Search by name, phone number, or referral code...'
                  )}
                  className="w-full min-h-[42px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] pl-10 pr-4 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>

              {quickBalanceMatches.length > 0 && (
                <div className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-[var(--bg)] overflow-hidden">
                  {quickBalanceMatches.map((u) => (
                    <div
                      key={u.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-xs sm:text-sm flex flex-wrap items-center gap-1.5">
                          <span className="truncate">{u.name}</span>
                          <span className="font-num text-[11px] text-[var(--muted)]">({u.phone})</span>
                          {isAgentUser(u) && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {tr('এজেন্ট', 'Agent')}
                            </span>
                          )}
                        </div>
                        <div className="font-num text-[11px] text-[var(--muted)] mt-0.5 [overflow-wrap:anywhere]">
                          {tr('মেইন:', 'Main:')} <strong className="text-[var(--text)]">{formatTk(u.balance)}</strong> ·{' '}
                          {tr('বোনাস:', 'Bonus:')} {formatTk(u.bonus)}
                          {u.savingsBalance ? ` · ${tr('সেভিংস:', 'Savings:')} ${formatTk(u.savingsBalance)}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openBalanceModal(u, 'add')}
                          className="inline-flex items-center gap-1 min-h-[34px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white shadow-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{tr('টাকা দিন', 'Add')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBalanceModal(u, 'deduct')}
                          className="inline-flex items-center gap-1 min-h-[34px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow-xs"
                        >
                          <Minus className="h-3.5 w-3.5" />
                          <span>{tr('টাকা কাটুন', 'Deduct')}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {pendingAgentUsers.length > 0 && (
              <div className="rounded-3xl bg-[var(--card)] border border-amber-500/40 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Clock className="h-4.5 w-4.5 text-amber-500" />
                    <span>
                      {tr(`পেন্ডিং এজেন্ট আবেদন (${pendingAgentUsers.length})`, `Pending Agent Applications (${pendingAgentUsers.length})`)}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setAgentFilter('pending');
                      setTab('agents');
                    }}
                    className="text-xs font-bold text-[var(--p)]"
                  >
                    {tr('সব দেখুন', 'View All')}
                  </button>
                </div>
                <div className="space-y-2.5 text-sm">
                  {pendingAgentUsers.slice(0, 5).map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl bg-[var(--bg)] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm">
                          {u.name} <span className="font-num text-xs text-[var(--muted)]">({u.phone})</span>
                        </div>
                        {u.fullAddress && (
                          <div className="flex items-start gap-1 text-xs text-[var(--muted)] mt-0.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{u.fullAddress}</span>
                          </div>
                        )}
                        {u.shopName && (
                          <div className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                            {tr('দোকান:', 'Business:')} {u.shopName}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleAgentApplication(u, 'approved')}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {tr('একসেপ্ট (এজেন্ট করুন)', 'Approve Agent')}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleAgentApplication(u, 'rejected')}
                          className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {tr('বাতিল', 'Reject')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5">
              <h2 className="text-base font-bold mb-3">
                {tr('সাম্প্রতিক পেন্ডিং রিকোয়েস্ট', 'Recent Pending Requests')}
              </h2>
              {pendingOrdersCount === 0 && pendingDepositsCount === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  {tr('এই মুহূর্তে কোনো পেন্ডিং রিকোয়েস্ট নেই।', 'No pending requests right now.')}
                </p>
              ) : (
                <div className="space-y-2.5 text-sm">
                  {allOrders
                    .filter((o) => o.status === 'pending')
                    .slice(0, 5)
                    .map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--bg)] p-3"
                      >
                        <div>
                          <div className="font-semibold">{o.title}</div>
                          <div className="font-num text-xs text-[var(--muted)]">
                            {o.number} · {formatTk(o.total)} · {formatDate(o.createdAt, lang)}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handleOrderStatus(o, 'done')}
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            {tr('সফল', 'Complete')}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handleOrderStatus(o, 'rejected')}
                            className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            {tr('বাতিল', 'Reject')}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-3">
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {(['pending', 'done', 'rejected', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOrderFilter(f)}
                  className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap ${
                    orderFilter === f
                      ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))]'
                      : 'border-[var(--line)] bg-[var(--card)]'
                  }`}
                >
                  {f === 'all' ? tr('সকল', 'All') : statusLabel(f, lang)}
                </button>
              ))}
            </div>

            <div className="divide-y divide-[var(--line)] rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden">
              {filteredOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--muted)]">
                  {tr('কোনো অর্ডার পাওয়া যায়নি', 'No orders found')}
                </div>
              ) : (
                filteredOrders.map((o) => {
                  const u = userMap.get(o.uid);
                  return (
                    <div key={o.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm">
                          {o.title || o.type}{' '}
                          <span className="font-num text-[var(--p)]">({formatTk(o.total)})</span>
                        </div>
                        <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                          {tr('নম্বর:', 'Target:')} {o.number || '-'} · {tr('ইউজার:', 'User:')}{' '}
                          {u?.name || o.uid.slice(0, 6)} · {statusLabel(o.status, lang)} ·{' '}
                          {formatDate(o.createdAt, lang)}
                        </div>
                        {o.note && (
                          <div className="text-xs text-[var(--muted)] mt-0.5">
                            {tr('নোট:', 'Note:')} {o.note}
                          </div>
                        )}
                      </div>
                      {o.status === 'pending' && (
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handleOrderStatus(o, 'done')}
                            className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{tr('সফল', 'Complete')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handleOrderStatus(o, 'rejected')}
                            className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>{tr('রিফান্ড ও বাতিল', 'Refund & Reject')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* DEPOSITS */}
        {tab === 'deposits' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3">
              <div className="text-xs text-[var(--muted)]">
                {tr('অ্যাড মানি পেমেন্ট সিস্টেম অ্যাক্টিভ:', 'Active Add Money Gateways:')}{' '}
                <strong className="font-num text-[var(--text)]">
                  {depositMethodsDraft.filter((m) => m.active !== false).length}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>{tr('পেমেন্ট সিস্টেম ও লোগো এড করুন', 'Manage Global Gateways & Logos')}</span>
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {(['pending', 'done', 'rejected', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDepFilter(f)}
                  className={`min-h-[36px] rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap ${
                    depFilter === f
                      ? 'border-[var(--p)] text-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))]'
                      : 'border-[var(--line)] bg-[var(--card)]'
                  }`}
                >
                  {f === 'all' ? tr('সকল', 'All') : statusLabel(f, lang)}
                </button>
              ))}
            </div>

            <div className="divide-y divide-[var(--line)] rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden">
              {filteredDeposits.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--muted)]">
                  {tr('কোনো ডিপোজিট রিকোয়েস্ট নেই', 'No deposit requests')}
                </div>
              ) : (
                filteredDeposits.map((d) => {
                  const u = userMap.get(d.uid);
                  return (
                    <div key={d.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm flex flex-wrap items-center gap-1.5">
                          <span>
                            {d.isAgentPurchase ? tr('এজেন্ট টাকা ক্রয়', 'Agent Stock Purchase') : tr('অ্যাড মানি', 'Add Money')}
                          </span>
                          {d.isAgentPurchase && (
                            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {tr('এজেন্ট স্টক', 'Agent Stock')}
                            </span>
                          )}
                          · <span className="font-num text-[var(--p)]">{formatTk(d.amount)}</span>{' '}
                          <span className="font-num text-xs text-[var(--muted)]">({d.method})</span>
                        </div>
                        <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                          TrxID: {d.trxId} · {tr('প্রেরক:', 'From:')} {d.from} · {tr('ইউজার:', 'User:')}{' '}
                          {u?.name || d.uid.slice(0, 6)} · {statusLabel(d.status, lang)} ·{' '}
                          {formatDate(d.createdAt, lang)}
                        </div>
                        {d.note && (
                          <div className="text-xs text-[var(--muted)] mt-0.5">
                            {tr('নোট:', 'Note:')} {d.note}
                          </div>
                        )}
                      </div>
                      {d.status === 'pending' && (
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleDepositStatus(d, 'done')}
                            className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{tr('অ্যাপ্রুভ', 'Approve')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleDepositStatus(d, 'rejected')}
                            className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>{tr('বাতিল', 'Reject')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* AGENTS SECTOR */}
        {tab === 'agents' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5">
              <div className="flex items-center gap-2.5">
                <Store className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-amber-800 dark:text-amber-300">
                    {tr(
                      `এজেন্ট লিস্ট ও আবেদন (${approvedAgentUsers.length + pendingAgentUsers.length})`,
                      `Agents & Applications (${approvedAgentUsers.length + pendingAgentUsers.length})`
                    )}
                  </div>
                  <div className="text-xs text-[var(--muted)]">
                    {tr(
                      `সক্রিয় এজেন্ট: ${approvedAgentUsers.length} · পেন্ডিং আবেদন: ${pendingAgentUsers.length}`,
                      `Active Agents: ${approvedAgentUsers.length} · Pending: ${pendingAgentUsers.length}`
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('users')}
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl bg-[var(--card)] border border-[var(--line)] px-3 text-xs font-bold text-[var(--text)] self-start sm:self-auto"
              >
                <Users className="h-3.5 w-3.5" />
                <span>{tr('সাধারণ ইউজার লিস্টে যান', 'Go to Regular Users')}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={agentSearch}
                onChange={(e) => setAgentSearch(e.target.value)}
                placeholder={tr(
                  'এজেন্টের নাম, ঠিকানা, দোকান বা নম্বর দিয়ে খুঁজুন...',
                  'Search agent by name, address, shop, or phone...'
                )}
                className="flex-1 min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 text-sm outline-none focus:border-[var(--p)]"
              />
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {[
                  {
                    id: 'all',
                    label: tr(
                      `সকল এজেন্ট (${approvedAgentUsers.length + pendingAgentUsers.length})`,
                      `All (${approvedAgentUsers.length + pendingAgentUsers.length})`
                    ),
                  },
                  {
                    id: 'pending',
                    label: tr(`পেন্ডিং আবেদন (${pendingAgentUsers.length})`, `Pending (${pendingAgentUsers.length})`),
                  },
                  {
                    id: 'approved',
                    label: tr(`সক্রিয় এজেন্ট (${approvedAgentUsers.length})`, `Active (${approvedAgentUsers.length})`),
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAgentFilter(f.id as 'all' | 'pending' | 'approved')}
                    className={`min-h-[44px] rounded-2xl border px-3.5 text-xs font-bold whitespace-nowrap ${
                      agentFilter === f.id
                        ? 'border-amber-500 text-amber-700 dark:text-amber-300 bg-amber-500/12'
                        : 'border-[var(--line)] bg-[var(--card)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[var(--line)] rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden">
              {filteredAgents.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--muted)]">
                  {tr('কোনো এজেন্ট বা আবেদন নেই', 'No agents or applications found')}
                </div>
              ) : (
                filteredAgents.map((u) => {
                  const isAg = isAgentUser(u);
                  const isPend = isAgentPending(u);
                  return (
                    <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                          <span>{u.name}</span>
                          {isAg && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                              <BadgeCheck className="h-3 w-3" />
                              <span>{tr('সক্রিয় এজেন্ট', 'Active Agent')}</span>
                            </span>
                          )}
                          {isPend && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-200">
                              <Clock className="h-3 w-3" />
                              <span>{tr('পেন্ডিং এজেন্ট আবেদন', 'Pending Application')}</span>
                            </span>
                          )}
                          {u.blocked && (
                            <span className="text-xs font-bold text-red-500">· {tr('ব্লকড', 'Blocked')}</span>
                          )}
                        </div>
                        {u.fullAddress && (
                          <div className="flex items-start gap-1 text-xs text-[var(--text)] mt-1">
                            <MapPin className="h-3.5 w-3.5 text-[var(--muted)] shrink-0 mt-0.5" />
                            <span>{tr('ঠিকানা:', 'Address:')} {u.fullAddress}</span>
                          </div>
                        )}
                        {u.shopName && (
                          <div className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                            {tr('দোকান:', 'Business:')} {u.shopName}
                          </div>
                        )}
                        <div className="font-num text-xs text-[var(--muted)] mt-0.5 [overflow-wrap:anywhere]">
                          {u.phone} · {tr('মেইন:', 'Main:')} {formatTk(u.balance)} · {tr('বোনাস:', 'Bonus:')} {formatTk(u.bonus)}
                          {u.savingsBalance ? ` · ${tr('সেভিংস:', 'Savings:')} ${formatTk(u.savingsBalance)}` : ''} ·{' '}
                          {tr('কোড:', 'Code:')} {u.refCode}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {isPend ? (
                          <>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => handleAgentApplication(u, 'approved')}
                              className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>{tr('এজেন্ট একসেপ্ট', 'Approve')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => handleAgentApplication(u, 'rejected')}
                              className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-red-600 px-3 text-xs font-bold text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>{tr('বাতিল', 'Reject')}</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleToggleAgentRole(u)}
                            className="inline-flex items-center gap-1 min-h-[36px] rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 text-xs font-bold text-amber-700 dark:text-amber-300"
                          >
                            <Store className="h-3.5 w-3.5" />
                            <span>{tr('সাধারণ করুন', 'Set Regular')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openBalanceModal(u, 'add')}
                          className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{tr('টাকা দিন', 'Add Money')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBalanceModal(u, 'deduct')}
                          className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                          <span>{tr('টাকা কাটুন', 'Deduct Money')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleToggleBlock(u)}
                          className={`min-h-[36px] rounded-xl px-3 text-xs font-bold text-white ${
                            u.blocked ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                        >
                          {u.blocked ? tr('আনব্লক', 'Unblock') : tr('ব্লক', 'Block')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* REGULAR USERS SECTOR */}
        {tab === 'users' && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-[var(--p)]/30 bg-[color-mix(in_srgb,var(--p)_8%,var(--card))] p-3.5">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-[var(--p)] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-[var(--text)]">
                    {tr(`সাধারণ ইউজার লিস্ট (${regularUsers.length})`, `Regular Users (${regularUsers.length})`)}
                  </div>
                  <div className="text-xs text-[var(--muted)]">
                    {tr('এখানে শুধুমাত্র সাধারণ গ্রাহকদের অ্যাকাউন্ট তালিকা দেখাচ্ছে', 'Showing regular customer accounts')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAgentFilter('all');
                  setTab('agents');
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-xl bg-[var(--card)] border border-[var(--line)] px-3 text-xs font-bold text-amber-700 dark:text-amber-300 self-start sm:self-auto"
              >
                <Store className="h-3.5 w-3.5" />
                <span>{tr('এজেন্ট লিস্টে যান', 'Go to Agents')}</span>
              </button>
            </div>

            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder={tr(
                'সাধারণ ইউজারের নাম, মোবাইল নম্বর বা রেফার কোড দিয়ে খুঁজুন...',
                'Search user by name, phone, or referral code...'
              )}
              className="w-full min-h-[44px] rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 text-sm outline-none focus:border-[var(--p)]"
            />

            <div className="divide-y divide-[var(--line)] rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden">
              {filteredRegularUsers.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--muted)]">
                  {tr('কোনো সাধারণ ইউজার নেই', 'No regular users found')}
                </div>
              ) : (
                filteredRegularUsers.map((u) => (
                  <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                        <span>{u.name}</span>
                        <span className="rounded-md bg-[var(--bg)] border border-[var(--line)] px-2 py-0.5 text-[11px] font-bold text-[var(--muted)]">
                          {tr('সাধারণ ইউজার', 'Regular User')}
                        </span>
                        {u.agentStatus === 'rejected' && (
                          <span className="rounded-md bg-red-500/12 px-2 py-0.5 text-[11px] font-bold text-red-600 dark:text-red-400">
                            {tr('এজেন্ট আবেদন বাতিল', 'Agent Declined')}
                          </span>
                        )}
                        {u.blocked && (
                          <span className="text-xs font-bold text-red-500">· {tr('ব্লকড', 'Blocked')}</span>
                        )}
                      </div>
                      {u.fullAddress && (
                        <div className="flex items-start gap-1 text-xs text-[var(--text)] mt-1">
                          <MapPin className="h-3.5 w-3.5 text-[var(--muted)] shrink-0 mt-0.5" />
                          <span>{tr('ঠিকানা:', 'Address:')} {u.fullAddress}</span>
                        </div>
                      )}
                      <div className="font-num text-xs text-[var(--muted)] mt-0.5 [overflow-wrap:anywhere]">
                        {u.phone} · {tr('মেইন:', 'Main:')} {formatTk(u.balance)} · {tr('বোনাস:', 'Bonus:')} {formatTk(u.bonus)}
                        {u.savingsBalance ? ` · ${tr('সেভিংস:', 'Savings:')} ${formatTk(u.savingsBalance)}` : ''} ·{' '}
                        {tr('কোড:', 'Code:')} {u.refCode}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleToggleAgentRole(u)}
                        className="inline-flex items-center gap-1 min-h-[36px] rounded-xl border border-[var(--line)] px-3 text-xs font-bold text-[var(--text)]"
                      >
                        <Store className="h-3.5 w-3.5" />
                        <span>{tr('এজেন্ট করুন', 'Make Agent')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openBalanceModal(u, 'add')}
                        className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{tr('টাকা দিন', 'Add Money')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openBalanceModal(u, 'deduct')}
                        className="inline-flex items-center gap-1 min-h-[36px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
                      >
                        <Minus className="h-3.5 w-3.5" />
                        <span>{tr('টাকা কাটুন', 'Deduct Money')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => handleToggleBlock(u)}
                        className={`min-h-[36px] rounded-xl px-3 text-xs font-bold text-white ${
                          u.blocked ? 'bg-emerald-600' : 'bg-red-600'
                        }`}
                      >
                        {u.blocked ? tr('আনব্লক', 'Unblock') : tr('ব্লক', 'Block')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* CATALOG (OPERATORS & OFFERS) */}
        {tab === 'catalog' && (
          <div className="space-y-6">
            {/* Operators */}
            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">
                  {tr(`অপারেটর (${ops.length})`, `Operators (${ops.length})`)}
                </h2>
                <button
                  type="button"
                  onClick={() => setOpFormOpen((v) => !v)}
                  className="inline-flex items-center gap-1 min-h-[36px] rounded-xl px-3 text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{tr('নতুন অপারেটর', 'New Operator')}</span>
                </button>
              </div>

              {opFormOpen && (
                <form onSubmit={handleAddOperator} className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[var(--bg)] p-3.5">
                  <input
                    required
                    value={opName}
                    onChange={(e) => setOpName(e.target.value)}
                    placeholder={tr('নাম (যেমন: Grameenphone)', 'Name (e.g. Grameenphone)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={opShort}
                    onChange={(e) => setOpShort(e.target.value)}
                    placeholder={tr('সংক্ষিপ্ত নাম (যেমন: GP)', 'Short Name (e.g. GP)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={opLogo}
                    onChange={(e) => setOpLogo(e.target.value)}
                    placeholder={tr('লোগো URL (ঐচ্ছিক)', 'Logo URL (Optional)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={opColor}
                      onChange={(e) => setOpColor(e.target.value)}
                      className="h-10 w-14 rounded-xl border border-[var(--line)] bg-[var(--card)] p-1"
                    />
                    <input
                      type="number"
                      value={opOrder}
                      onChange={(e) => setOpOrder(e.target.value)}
                      placeholder={tr('ক্রম', 'Order')}
                      className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="sm:col-span-2 min-h-[40px] rounded-xl font-bold text-sm text-white bg-emerald-600"
                  >
                    {tr('অপারেটর সেভ করুন', 'Save Operator')}
                  </button>
                </form>
              )}

              <div className="divide-y divide-[var(--line)]">
                {ops.map((o, idx) => (
                  <div key={o.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <LogoBox
                        url={o.logo}
                        name={o.name}
                        color={o.color || OP_COLORS[idx % OP_COLORS.length]}
                        sizeClass="h-9 w-9"
                      />
                      <span className="font-num font-semibold text-sm truncate">{o.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc('operators', o.id)}
                      aria-label={tr('মুছুন', 'Delete')}
                      className="h-9 w-9 flex items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Offers */}
            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-base">
                  {tr(`স্পেশাল ও এজেন্ট অফার (${offers.length})`, `Special & Agent Offers (${offers.length})`)}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => seedStarterCatalog()}
                    className="inline-flex items-center gap-1 min-h-[36px] rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-bold text-amber-700 dark:text-amber-300"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{tr('স্টার্টার অফার লোড', 'Load Starter Offers')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfferFormOpen((v) => !v)}
                    className="inline-flex items-center gap-1 min-h-[36px] rounded-xl px-3 text-xs font-bold text-white"
                    style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{tr('নতুন অফার', 'New Offer')}</span>
                  </button>
                </div>
              </div>

              {offerFormOpen && (
                <form onSubmit={handleAddOffer} className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[var(--bg)] p-3.5">
                  <select
                    value={offerOpId || ops[0]?.id || ''}
                    onChange={(e) => setOfferOpId(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    {ops.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={offerCat}
                    onChange={(e) => setOfferCat(e.target.value as 'internet' | 'minute' | 'bundle')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="internet">{tr('ইন্টারনেট', 'Internet')}</option>
                    <option value="minute">{tr('মিনিট', 'Minutes')}</option>
                    <option value="bundle">{tr('বান্ডেল', 'Bundle')}</option>
                  </select>
                  <select
                    value={offerAudience}
                    onChange={(e) => setOfferAudience(e.target.value as 'all' | 'agent' | 'user')}
                    className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="all">{tr('সবার জন্য (ইউজার ও এজেন্ট)', 'For Everyone (Users & Agents)')}</option>
                    <option value="agent">{tr('শুধুমাত্র এজেন্ট স্পেশাল', 'Agent Special Only')}</option>
                    <option value="user">{tr('শুধুমাত্র সাধারণ ইউজার', 'Regular Users Only')}</option>
                  </select>
                  <input
                    required
                    value={offerTitle}
                    onChange={(e) => setOfferTitle(e.target.value)}
                    placeholder={tr('অফার শিরোনাম (যেমন: 30GB 30 Days)', 'Offer Title (e.g. 30GB 30 Days)')}
                    className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="number"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    placeholder={tr('সাধারণ মূল্য (৳)', 'Regular Price (৳)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={offerAgentPrice}
                    onChange={(e) => setOfferAgentPrice(e.target.value)}
                    placeholder={tr('এজেন্ট পাইকারি মূল্য (৳)', 'Agent Wholesale Price (৳)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={offerAgentComm}
                    onChange={(e) => setOfferAgentComm(e.target.value)}
                    placeholder={tr('এজেন্ট কমিশন (৳)', 'Agent Commission (৳)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={offerRegPrice}
                    onChange={(e) => setOfferRegPrice(e.target.value)}
                    placeholder={tr('রেগুলার মূল্য (৳)', 'MRP / Original Price (৳)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={offerValidity}
                    onChange={(e) => setOfferValidity(e.target.value)}
                    placeholder={tr('মেয়াদ (যেমন: ৩০ দিন)', 'Validity (e.g. 30 Days)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={offerTag}
                    onChange={(e) => setOfferTag(e.target.value)}
                    placeholder={tr('ট্যাগ (যেমন: এজেন্ট ড্রাইভ)', 'Tag (e.g. Agent Drive)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={offerNote}
                    onChange={(e) => setOfferNote(e.target.value)}
                    placeholder={tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
                    className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 min-h-[40px] rounded-xl font-bold text-sm text-white bg-emerald-600"
                  >
                    {tr('অফার সেভ করুন', 'Save Offer')}
                  </button>
                </form>
              )}

              <div className="divide-y divide-[var(--line)]">
                {offers.map((of) => {
                  const op = ops.find((o) => o.id === of.operatorId);
                  return (
                    <div key={of.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-num font-semibold text-sm flex flex-wrap items-center gap-1.5">
                          <span className="truncate">{of.title}</span>
                          {of.audience === 'agent' && (
                            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {tr('এজেন্ট স্পেশাল', 'Agent Special')}
                            </span>
                          )}
                        </div>
                        <div className="font-num text-xs text-[var(--muted)]">
                          {op?.name || ''} · {formatTk(of.price)}
                          {of.agentPrice ? ` · ${tr('এজেন্ট:', 'Agent:')} ${formatTk(of.agentPrice)}` : ''}
                          {of.agentCommission ? ` · ${tr('কমিশন:', 'Comm:')} +${formatTk(of.agentCommission)}` : ''}
                          {of.validityLabel ? ` · ${of.validityLabel}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc('offers', of.id)}
                        aria-label={tr('মুছুন', 'Delete')}
                        className="h-9 w-9 flex items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SERVICE GIGS MODERATION */}
        {tab === 'gigs' && (
          <div className="space-y-5">
            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-base">
                  {tr(`ইউজার সার্ভিস গিগসমূহ (${userGigs.length})`, `User Service Gigs (${userGigs.length})`)}
                </h2>
              </div>
              {userGigs.length > 0 ? (
                <div className="divide-y divide-[var(--line)]">
                  {userGigs.map((g) => {
                    const meta = getGigCategoryMeta(g.category);
                    return (
                      <div key={g.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-[var(--text)] flex flex-wrap items-center gap-1.5">
                            <span>{g.title}</span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                g.active
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {g.active ? tr('চালু', 'Active') : tr('বন্ধ', 'Paused')}
                            </span>
                          </div>
                          <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                            {lang === 'bn' ? meta.bn : meta.en} · {g.subBrand} · {formatTk(g.price)}{' '}
                            {tr('টাকা', 'TK')}
                            {Number(g.realCashAmount) > 0
                              ? ` ⇄ ${formatTk(Number(g.realCashAmount))} ${tr('রিয়েল টাকা', 'Real Cash')}`
                              : ''}{' '}
                            · {tr('সেলার:', 'Seller:')} {g.sellerName} ({g.sellerPhone}) · {g.completedCount || 0}{' '}
                            {tr('সম্পন্ন', 'done')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void updateUserGig(g.id, { active: !g.active })}
                            className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold"
                          >
                            {g.active ? tr('বন্ধ করুন', 'Pause') : tr('চালু করুন', 'Activate')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteUserGig(g.id)}
                            aria-label={tr('মুছুন', 'Delete')}
                            className="h-9 w-9 flex items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-[var(--muted)]">
                  {tr('এখনো কোনো ইউজার গিগ নেই', 'No user service gigs yet')}
                </div>
              )}
            </div>

            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3">
              <h2 className="font-bold text-base">
                {tr(`গিগ অর্ডারসমূহ (${gigOrders.length})`, `Gig Orders (${gigOrders.length})`)}
              </h2>
              {gigOrders.length > 0 ? (
                <div className="divide-y divide-[var(--line)]">
                  {gigOrders.map((o) => (
                    <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-[var(--text)]">{o.gigTitle}</div>
                        <div className="font-num text-xs text-[var(--muted)] mt-0.5">
                          {tr('ক্রেতা:', 'Buyer:')} {o.buyerName} → {tr('সেলার:', 'Seller:')} {o.sellerName} ·{' '}
                          {formatTk(o.amount)} · {o.targetInput} · {statusLabel(o.status, lang)}
                        </div>
                      </div>
                      {o.status === 'pending' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void resolveGigOrder(o.id, 'done', 'Admin Approved')}
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            {tr('সম্পন্ন করুন', 'Complete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void resolveGigOrder(o.id, 'rejected', 'Admin Refunded')}
                            className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            {tr('রিফান্ড', 'Refund')}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-[var(--muted)]">
                  {tr('কোনো গিগ অর্ডার নেই', 'No gig orders yet')}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PROMOS (BANNERS & CAMPAIGNS) */}
        {tab === 'promos' && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">
                  {tr(`ব্যানার স্লাইডার (${banners.length})`, `Banner Slider (${banners.length})`)}
                </h2>
                <button
                  type="button"
                  onClick={() => setBannerFormOpen((v) => !v)}
                  className="inline-flex items-center gap-1 min-h-[36px] rounded-xl px-3 text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{tr('নতুন ব্যানার', 'New Banner')}</span>
                </button>
              </div>

              {bannerFormOpen && (
                <form onSubmit={handleAddBanner} className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[var(--bg)] p-3.5">
                  <input
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    placeholder={tr('ব্যানার শিরোনাম', 'Banner Title')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={bannerSub}
                    onChange={(e) => setBannerSub(e.target.value)}
                    placeholder={tr('উপ-শিরোনাম', 'Subtitle')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={bannerBtn}
                    onChange={(e) => setBannerBtn(e.target.value)}
                    placeholder={tr('বাটন টেক্সট (যেমন: কিনুন)', 'Button Text (e.g. Buy Now)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    value={bannerImg}
                    onChange={(e) => setBannerImg(e.target.value)}
                    placeholder={tr('ছবির URL (ঐচ্ছিক)', 'Image URL (Optional)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <select
                    value={bannerLinkType}
                    onChange={(e) => setBannerLinkType(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="offers">{tr('স্পেশাল অফার', 'Special Offers')}</option>
                    <option value="recharge">{tr('রিচার্জ', 'Recharge')}</option>
                    <option value="deposit">{tr('অ্যাড মানি', 'Add Money')}</option>
                    <option value="refer">{tr('পার্টনার', 'Partner')}</option>
                    <option value="url">{tr('বাহ্যিক লিংক', 'External URL')}</option>
                  </select>
                  <input
                    value={bannerLinkVal}
                    onChange={(e) => setBannerLinkVal(e.target.value)}
                    placeholder={tr('লিংক ভ্যালু (URL বা অপারেটর ID)', 'Link Value (URL or Operator ID)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <span className="text-xs text-[var(--muted)]">{tr('গ্রেডিয়েন্ট:', 'Gradient:')}</span>
                    <input type="color" value={bannerBg1} onChange={(e) => setBannerBg1(e.target.value)} className="h-9 w-12 rounded-lg" />
                    <input type="color" value={bannerBg2} onChange={(e) => setBannerBg2(e.target.value)} className="h-9 w-12 rounded-lg" />
                  </div>
                  <button
                    type="submit"
                    className="sm:col-span-2 min-h-[40px] rounded-xl font-bold text-sm text-white bg-emerald-600"
                  >
                    {tr('ব্যানার সেভ করুন', 'Save Banner')}
                  </button>
                </form>
              )}

              <div className="divide-y divide-[var(--line)]">
                {banners.map((b) => (
                  <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">
                        {b.title || b.imageUrl || tr('ব্যানার', 'Banner')}
                      </div>
                      <div className="text-xs text-[var(--muted)] truncate">{b.subtitle || b.linkType}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc('banners', b.id)}
                      aria-label={tr('মুছুন', 'Delete')}
                      className="h-9 w-9 flex items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">
                  {tr(`ক্যাশব্যাক / বোনাস ক্যাম্পেইন (${camps.length})`, `Cashback & Bonus Campaigns (${camps.length})`)}
                </h2>
                <button
                  type="button"
                  onClick={() => setCampFormOpen((v) => !v)}
                  className="inline-flex items-center gap-1 min-h-[36px] rounded-xl px-3 text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                >
                  <Gift className="h-4 w-4" />
                  <span>{tr('নতুন ক্যাম্পেইন', 'New Campaign')}</span>
                </button>
              </div>

              {campFormOpen && (
                <form onSubmit={handleAddCampaign} className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[var(--bg)] p-3.5">
                  <input
                    required
                    value={campName}
                    onChange={(e) => setCampName(e.target.value)}
                    placeholder={tr('ক্যাম্পেইনের নাম', 'Campaign Name')}
                    className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <select
                    value={campType}
                    onChange={(e) => setCampType(e.target.value as 'deposit' | 'recharge')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="deposit">{tr('অ্যাড মানি বোনাস', 'Add Money Bonus')}</option>
                    <option value="recharge">{tr('রিচার্জ ক্যাশব্যাক', 'Recharge Cashback')}</option>
                  </select>
                  <select
                    value={campValType}
                    onChange={(e) => setCampValType(e.target.value as 'percent' | 'fixed')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="percent">{tr('শতাংশ (%)', 'Percentage (%)')}</option>
                    <option value="fixed">{tr('নির্দিষ্ট টাকা (৳)', 'Fixed Amount (৳)')}</option>
                  </select>
                  <input
                    required
                    type="number"
                    value={campValue}
                    onChange={(e) => setCampValue(e.target.value)}
                    placeholder={tr('বোনাস মান', 'Bonus Value')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={campMinAmt}
                    onChange={(e) => setCampMinAmt(e.target.value)}
                    placeholder={tr('সর্বনিম্ন পরিমাণ (৳)', 'Min Amount (৳)')}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={campMaxBonus}
                    onChange={(e) => setCampMaxBonus(e.target.value)}
                    placeholder={tr('সর্বোচ্চ বোনাস (৳)', 'Max Bonus (৳)')}
                    className="sm:col-span-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 min-h-[40px] rounded-xl font-bold text-sm text-white bg-emerald-600"
                  >
                    {tr('ক্যাম্পেইন সেভ করুন', 'Save Campaign')}
                  </button>
                </form>
              )}

              <div className="divide-y divide-[var(--line)]">
                {camps.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{c.name}</div>
                      <div className="font-num text-xs text-[var(--muted)]">
                        {c.type} · {c.valueType === 'fixed' ? formatTk(c.value) : `${c.value}%`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc('campaigns', c.id)}
                      aria-label={tr('মুছুন', 'Delete')}
                      className="h-9 w-9 flex items-center justify-center rounded-xl text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-5 space-y-5">
            <h2 className="font-bold text-base">
              {tr('অ্যাপ ব্র্যান্ডিং ও পেমেন্ট সেটিংস', 'App Branding & Payment Settings')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('সাইটের নাম', 'Site Name')}
                </label>
                <input
                  value={settingsDraft.siteName || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, siteName: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('ট্যাগলাইন', 'Tagline')}
                </label>
                <input
                  value={settingsDraft.tagline || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, tagline: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('নোটিশ টেক্সট', 'Notice Ticker Text')}
                </label>
                <input
                  value={settingsDraft.noticeText || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, noticeText: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>

              {/* Admin Dynamic Add Money & Global Payment Systems (with Logo URLs, Country & Currency) */}
              <div className="sm:col-span-2 rounded-2xl border border-[var(--p)]/30 bg-[var(--bg)] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[var(--text)] flex items-center gap-1.5">
                      <Wallet className="h-4 w-4 text-[var(--p)]" />
                      <span>
                        {tr(
                          `অ্যাড মানি ও গ্লোবাল পেমেন্ট সিস্টেম (${depositMethodsDraft.length}টি)`,
                          `Add Money & Global Payment Systems (${depositMethodsDraft.length})`
                        )}
                      </span>
                    </h3>
                    <p className="text-[11px] text-[var(--muted)] mt-0.5">
                      {tr(
                        'যেকোনো দেশের পেমেন্ট গেটওয়ে, লোগো URL, দেশ ও কারেন্সি যুক্ত করুন — অ্যাড মানি ও এজেন্ট পেজে দেখাবে',
                        'Add local or international payment systems with custom logo URLs, country, and currency — shown on Add Money & Agent Buy'
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addDepositMethodRow()}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--p)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{tr('নতুন পেমেন্ট যোগ', 'Add Payment')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => void handleSaveDepositMethodsOnly()}
                      className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
                      style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savingSettings ? tr('সেভ হচ্ছে...', 'Saving...') : tr('পেমেন্ট সেভ', 'Save Payments')}</span>
                    </button>
                  </div>
                </div>

                {/* Quick Global & Local Preset Adder */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[var(--muted)]">
                    {tr('দ্রুত যোগ:', 'Quick Add:')}
                  </span>
                  {DEPOSIT_METHOD_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => addDepositMethodRow(preset)}
                      title={`${preset.countryTag || 'Global'} (${preset.currencyCode || 'USD'})`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-bold hover:border-[var(--p)]"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: preset.color }}
                      />
                      <span>+ {preset.name}</span>
                      {preset.countryTag && (
                        <span className="text-[9px] text-[var(--muted)] font-normal">
                          · {preset.countryTag}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {depositMethodsDraft.map((pm, idx) => (
                    <div
                      key={pm.id}
                      className={`rounded-2xl border p-3 space-y-2.5 transition-opacity ${
                        pm.active !== false
                          ? 'border-[var(--line)] bg-[var(--card)]'
                          : 'border-dashed border-[var(--line)] bg-[var(--card)] opacity-65'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <LogoBox
                            url={pm.logoUrl}
                            name={pm.name}
                            color={pm.color || '#7c3aed'}
                            sizeClass="h-9 w-9"
                            textClass="text-sm"
                            roundedClass="rounded-xl"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[var(--text)] truncate">
                              #{idx + 1} · {pm.name || tr('নাম নেই', 'Unnamed')}
                              {pm.countryTag ? ` · ${pm.countryTag}` : ''}
                              {pm.currencyCode ? ` (${pm.currencyCode})` : ''}
                            </div>
                            <div className="text-[10px] text-[var(--muted)]">
                              {pm.active !== false
                                ? tr('অ্যাড মানি পেজে চালু আছে', 'Active on Add Money page')
                                : tr('সাময়িক বন্ধ', 'Temporarily disabled')}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateDepositMethodRow(pm.id, { active: pm.active === false })
                            }
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                              pm.active !== false
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-500/15 text-[var(--muted)]'
                            }`}
                          >
                            {pm.active !== false ? tr('চালু', 'Active') : tr('বন্ধ', 'Disabled')}
                          </button>
                          {depositMethodsDraft.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeDepositMethodRow(pm.id)}
                              aria-label={tr('মুছুন', 'Delete')}
                              className="h-7 w-7 flex items-center justify-center rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('পেমেন্ট সিস্টেমের নাম *', 'Payment Name *')}
                          </label>
                          <input
                            type="text"
                            value={pm.name}
                            onChange={(e) => updateDepositMethodRow(pm.id, { name: e.target.value })}
                            placeholder="PayPal / Wise / Binance / bKash"
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('নম্বর / অ্যাকাউন্ট / ইমেইল / IBAN *', 'Number / Email / IBAN / Account ID *')}
                          </label>
                          <input
                            type="text"
                            value={pm.number}
                            onChange={(e) => updateDepositMethodRow(pm.id, { number: e.target.value })}
                            placeholder="email@domain.com / IBAN / 01XXXXXXXXX"
                            className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('অ্যাকাউন্ট ধরন', 'Account Type')}
                          </label>
                          <input
                            type="text"
                            value={pm.accountType || ''}
                            onChange={(e) =>
                              updateDepositMethodRow(pm.id, { accountType: e.target.value })
                            }
                            placeholder={tr('পার্সোনাল / এজেন্ট / মার্চেন্ট / SWIFT', 'Personal / Merchant / SWIFT / Pay ID')}
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('দেশ / অঞ্চল (ঐচ্ছিক)', 'Country / Region (Optional)')}
                          </label>
                          <input
                            type="text"
                            value={pm.countryTag || ''}
                            onChange={(e) =>
                              updateDepositMethodRow(pm.id, { countryTag: e.target.value })
                            }
                            placeholder="Global / USA / UK / India / Bangladesh"
                            className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('কারেন্সি (ঐচ্ছিক)', 'Currency (Optional)')}
                          </label>
                          <input
                            type="text"
                            value={pm.currencyCode || ''}
                            onChange={(e) =>
                              updateDepositMethodRow(pm.id, { currencyCode: e.target.value })
                            }
                            placeholder="USD / EUR / INR / BDT / USDT"
                            className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('লোগো লিংক (Logo URL - ঐচ্ছিক)', 'Logo URL (Optional)')}
                          </label>
                          <input
                            type="url"
                            value={pm.logoUrl || ''}
                            onChange={(e) =>
                              updateDepositMethodRow(pm.id, { logoUrl: e.target.value })
                            }
                            placeholder="https://example.com/logo.png"
                            className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                            {tr('ব্যাজ কালার', 'Badge Color')}
                          </label>
                          <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5">
                            <input
                              type="color"
                              value={pm.color || '#7c3aed'}
                              onChange={(e) =>
                                updateDepositMethodRow(pm.id, { color: e.target.value })
                              }
                              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                            />
                            <span className="font-num text-[11px] text-[var(--muted)]">
                              {pm.color || '#7c3aed'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1">
                          {tr('ইউজার নির্দেশনা (ঐচ্ছিক)', 'User Instructions (Optional)')}
                        </label>
                        <input
                          type="text"
                          value={pm.instruction || ''}
                          onChange={(e) =>
                            updateDepositMethodRow(pm.id, { instruction: e.target.value })
                          }
                          placeholder={tr(
                            'যেমন: নিচের নম্বরে Send Money করে TrxID দিন',
                            'e.g. Send payment to the account above and submit Transaction ID'
                          )}
                          className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('রেফার কোড ছাড়া অ্যাক্টিভ বোনাস (৳)', 'Direct Signup Bonus (No Code) (৳)')}
                </label>
                <input
                  type="number"
                  value={settingsDraft.signupBonus ?? 50000}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, signupBonus: Number(e.target.value) }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('রেফার কোডে অ্যাক্টিভ বোনাস (৳)', 'Referred User Bonus (৳)')}
                </label>
                <input
                  type="number"
                  value={settingsDraft.refSignupBonus ?? 100000}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, refSignupBonus: Number(e.target.value) }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('রেফার শেয়ার পুরস্কার (৳)', 'Referrer Share Reward (৳)')}
                </label>
                <input
                  type="number"
                  value={settingsDraft.referrerReward ?? 100000}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, referrerReward: Number(e.target.value) }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('রেফার কমিশন (%)', 'Referral Commission (%)')}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={settingsDraft.refCommissionPercent ?? 1}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, refCommissionPercent: Number(e.target.value) }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('এজেন্ট টাকা কেনা বোনাস (%)', 'Agent Stock Bonus (%)')}
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={settingsDraft.agentDepositBonusPercent ?? 2}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, agentDepositBonusPercent: Number(e.target.value) }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('এজেন্ট সর্বনিম্ন ক্রয় (৳)', 'Agent Minimum Buy (৳)')}
                </label>
                <input
                  type="number"
                  value={settingsDraft.agentMinBuy ?? 500}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, agentMinBuy: Number(e.target.value) }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('WhatsApp সাপোর্ট', 'WhatsApp Support')}
                </label>
                <input
                  value={settingsDraft.linkWhatsapp || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, linkWhatsapp: e.target.value }))}
                  className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('Telegram সাপোর্ট', 'Telegram Support')}
                </label>
                <input
                  value={settingsDraft.linkTelegram || ''}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, linkTelegram: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* SMM Panel API Settings */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-[var(--text)]">
                    {tr('SMM প্রোভাইডার API (ঐচ্ছিক)', 'SMM Provider API (Optional)')}
                  </h3>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">
                    {tr(
                      'এটি ছাড়াও ডাইরেক্ট ও গিগ সিস্টেম চালু থাকবে; চাইলে এক্সটার্নাল প্রোভাইডার URL যোগ করতে পারেন',
                      'Direct orders & Gigs work without this; optionally connect an external provider URL'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={smmBalState.loading}
                  onClick={() => void handleCheckSmmBalance()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${smmBalState.loading ? 'animate-spin' : ''}`} />
                  <span>{tr('API ব্যালেন্স চেক', 'Check API Balance')}</span>
                </button>
              </div>

              {(smmBalState.balance !== undefined || smmBalState.error) && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    smmBalState.error
                      ? 'bg-red-500/12 text-red-600 dark:text-red-400'
                      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {smmBalState.error
                    ? smmBalState.error
                    : `${tr('SMM প্রোভাইডার ব্যালেন্স:', 'SMM Provider Balance:')} ${smmBalState.balance} ${smmBalState.currency || ''}`}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr(
                      'SMM প্রোভাইডার API URL (যেমন: https://panel.com/api/v2)',
                      'SMM Provider API URL (e.g. https://panel.com/api/v2)'
                    )}
                  </label>
                  <input
                    type="url"
                    value={settingsDraft.smmApiUrl || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, smmApiUrl: e.target.value }))}
                    placeholder="https://example-smm-panel.com/api/v2"
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('USD থেকে টাকা রেট (১$ = ৳)', 'USD Exchange Rate ($1 = ৳)')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={settingsDraft.smmUsdRate ?? 120}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, smmUsdRate: Number(e.target.value) }))}
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('হাজারে অতিরিক্ত লাভ (৳)', 'Extra Profit per 1k (৳)')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={settingsDraft.smmExtraPer1k ?? 5}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, smmExtraPer1k: Number(e.target.value) }))
                    }
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('অতিরিক্ত মার্জিন (%)', 'Extra Markup (%)')}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={settingsDraft.smmMarkupPercent ?? 0}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, smmMarkupPercent: Number(e.target.value) }))
                    }
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Mobile Recharge Real API Settings */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-[var(--text)]">
                    {tr('মোবাইল রিচার্জ প্রোভাইডার API (ঐচ্ছিক)', 'Mobile Recharge Provider API (Optional)')}
                  </h3>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">
                    {tr(
                      'গিগ ও ডাইরেক্ট রিচার্জ সবসময় চালু থাকবে; চাইলে অটো প্রোভাইডার URL যোগ করতে পারেন',
                      'Gigs & direct recharge stay active; optionally connect an external provider URL'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={rechargeBalState.loading}
                  onClick={() => void handleCheckRechargeBalance()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--p)]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rechargeBalState.loading ? 'animate-spin' : ''}`} />
                  <span>{tr('API ব্যালেন্স চেক', 'Check API Balance')}</span>
                </button>
              </div>

              {(rechargeBalState.balance !== undefined || rechargeBalState.error) && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    rechargeBalState.error
                      ? 'bg-red-500/12 text-red-600 dark:text-red-400'
                      : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {rechargeBalState.error
                    ? rechargeBalState.error
                    : `${tr('রিচার্জ প্রোভাইডার ব্যালেন্স:', 'Recharge Provider Balance:')} ${rechargeBalState.balance} ${rechargeBalState.currency || ''}`}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr(
                      'রিচার্জ প্রোভাইডার API URL (যেমন: https://panel.com/api/recharge)',
                      'Recharge Provider API URL (e.g. https://panel.com/api/recharge)'
                    )}
                  </label>
                  <input
                    type="url"
                    value={settingsDraft.rechargeApiUrl || ''}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, rechargeApiUrl: e.target.value }))}
                    placeholder="https://example-recharge-api.com/api/recharge"
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('রিকোয়েস্ট মেথড', 'Request Method')}
                  </label>
                  <select
                    value={settingsDraft.rechargeApiMethod || 'post_form'}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, rechargeApiMethod: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="post_form">POST (Form)</option>
                    <option value="post_json">POST (JSON)</option>
                    <option value="get_query">GET (Query)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('API Key ফিল্ড', 'API Key Field')}
                  </label>
                  <select
                    value={settingsDraft.rechargeKeyField || 'api_key'}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, rechargeKeyField: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="api_key">api_key</option>
                    <option value="key">key</option>
                    <option value="token">token</option>
                    <option value="bearer">Bearer Header</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('রিচার্জ মোড', 'Recharge Mode')}
                  </label>
                  <select
                    value={settingsDraft.rechargeManualMode ? 'manual' : 'auto'}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        rechargeManualMode: e.target.value === 'manual',
                      }))
                    }
                    className="w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  >
                    <option value="auto">{tr('অটো রিয়েল API', 'Auto Real API')}</option>
                    <option value="manual">{tr('ম্যানুয়াল এডমিন', 'Manual Admin')}</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Monthly Savings Settings */}
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 space-y-3">
              <div>
                <h3 className="font-bold text-sm text-[var(--text)]">
                  {tr('সেভিংস সেক্টর সেটিংস (মাসিক লাভ)', 'Savings Vault Settings (Monthly Yield)')}
                </h3>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">
                  {tr(
                    'ইউজারেরা টাকা রাখলে প্রতি মাসে কত শতাংশ হারে টাকা বাড়বে তা এখান থেকে নিয়ন্ত্রণ করুন',
                    'Configure the monthly yield rate and minimum deposit for Savings Vault'
                  )}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('মাসিক লাভের হার (%)', 'Monthly Profit Rate (%)')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={settingsDraft.savingsMonthlyRate ?? 15}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, savingsMonthlyRate: Number(e.target.value) }))
                    }
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                    {tr('সর্বনিম্ন সেভিংস জমা (৳)', 'Min Savings Deposit (৳)')}
                  </label>
                  <input
                    type="number"
                    min="10"
                    value={settingsDraft.savingsMinAmount ?? 100}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({ ...s, savingsMinAmount: Number(e.target.value) }))
                    }
                    className="font-num w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-[var(--muted)] mb-2">
                {tr('ফিচার চালু/বন্ধ', 'Feature Toggles')}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {FEATS.map((f) => {
                  const enabled = (settingsDraft.features || {})[f.k] !== false;
                  return (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() =>
                        setSettingsDraft((s) => ({
                          ...s,
                          features: { ...(s.features || {}), [f.k]: !enabled },
                        }))
                      }
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                        enabled
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                      }`}
                    >
                      <span>{getFeatTitle(f.k, lang)}</span>
                      <span>{enabled ? tr('চালু', 'ON') : tr('বন্ধ', 'OFF')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full min-h-[46px] rounded-2xl font-bold text-white shadow-lg"
              style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
            >
              {savingSettings ? tr('সেভ হচ্ছে...', 'Saving...') : tr('সব সেটিংস সেভ করুন', 'Save All Settings')}
            </button>
          </form>
        )}

        {/* SUPPORT SCREENSHOT & ISSUE ANALYSIS */}
        {tab === 'support' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'pending', label: tr('নতুন / পেন্ডিং', 'Pending') },
                  { id: 'analyzing', label: tr('এনালাইসিস চলছে', 'Analyzing') },
                  { id: 'resolved', label: tr('সমাধান হয়েছে', 'Resolved') },
                  { id: 'rejected', label: tr('বাতিল', 'Rejected') },
                  { id: 'all', label: tr('সবগুলো', 'All') },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSupportFilter(f.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                    supportFilter === f.id
                      ? 'bg-[var(--p)] text-white border-[var(--p)]'
                      : 'bg-[var(--card)] border-[var(--line)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredSupportTickets.length === 0 ? (
              <div className="rounded-3xl bg-[var(--card)] border border-[var(--line)] py-14 text-center text-sm text-[var(--muted)]">
                {tr('এই ক্যাটাগরিতে কোনো সাপোর্ট রিকোয়েস্ট নেই', 'No support tickets in this filter')}
              </div>
            ) : (
              filteredSupportTickets.map((t) => {
                const u = userMap.get(t.uid);
                const recentUserOrders = allOrders
                  .filter((o) => o.uid === t.uid)
                  .slice(0, 3);
                const recentUserDeposits = allDeposits
                  .filter((d) => d.uid === t.uid)
                  .slice(0, 2);

                return (
                  <div
                    key={t.id}
                    className="rounded-3xl bg-[var(--card)] border border-[var(--line)] p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-[var(--text)]">
                            {u?.name || t.userName}
                          </span>
                          <span className="font-num text-xs text-[var(--muted)]">
                            ({u?.phone || t.userPhone})
                          </span>
                          <span className="rounded-lg bg-[var(--bg)] border border-[var(--line)] px-2 py-0.5 text-[11px] font-bold">
                            {t.category}
                          </span>
                        </div>
                        {t.subject && (
                          <div className="mt-1 font-bold text-sm text-[var(--p)]">
                            {t.subject}
                          </div>
                        )}
                        <div className="font-num text-[11px] text-[var(--muted)] mt-0.5 [overflow-wrap:anywhere]">
                          {tr('জমা:', 'Submitted:')} {formatDate(t.createdAt, lang)} ·{' '}
                          {tr('মেইন ব্যালেন্স:', 'Main:')} {formatTk(u?.balance || 0)} ·{' '}
                          {tr('বোনাস:', 'Bonus:')} {formatTk(u?.bonus || 0)}
                        </div>
                      </div>

                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          t.status === 'resolved'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : t.status === 'analyzing'
                            ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                            : t.status === 'rejected'
                            ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {t.status === 'analyzing'
                          ? tr('এনালাইসিস চলছে', 'Analyzing')
                          : t.status === 'resolved'
                          ? tr('সমাধান হয়েছে', 'Resolved')
                          : t.status === 'rejected'
                          ? tr('বাতিল', 'Rejected')
                          : tr('পেন্ডিং', 'Pending')}
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[var(--bg)] border border-[var(--line)] p-3 text-xs sm:text-sm text-[var(--text)] whitespace-pre-wrap leading-relaxed">
                      {t.message}
                    </div>

                    {/* Screenshot Preview */}
                    {t.screenshotData && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-[var(--muted)]">
                          {tr(
                            'ইউজারের পাঠানো স্ক্রিনশট (জুম করতে ক্লিক করুন):',
                            'User Screenshot (click to zoom):'
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setZoomScreenshot(t.screenshotData || null)}
                          className="relative block w-full max-w-md overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg)]"
                        >
                          <ScreenshotImage
                            src={t.screenshotData}
                            alt={tr('ইউজার স্ক্রিনশট', 'User Screenshot')}
                            className="max-h-64 w-full object-contain"
                          />
                          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white">
                            <ZoomIn className="h-3.5 w-3.5" />
                            <span>{tr('বড় করে দেখুন', 'Zoom In')}</span>
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Quick User Transaction Context for Admin Analysis */}
                    {(recentUserOrders.length > 0 || recentUserDeposits.length > 0) && (
                      <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 space-y-1.5 text-[11px]">
                        <div className="font-bold text-[var(--muted)]">
                          {tr(
                            'এনালাইসিস সহায়তা — এই ইউজারের সাম্প্রতিক লেনদেন:',
                            'Analysis Context — Recent User Transactions:'
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {recentUserOrders.map((ro) => (
                            <span
                              key={ro.id}
                              className="font-num rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1"
                            >
                              {ro.title || ro.type}: {formatTk(ro.amount)} ({statusLabel(ro.status, lang)})
                            </span>
                          ))}
                          {recentUserDeposits.map((rd) => (
                            <span
                              key={rd.id}
                              className="font-num rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1"
                            >
                              {tr('ডিপোজিট', 'Deposit')} {rd.method}: {formatTk(rd.amount)} ({rd.trxId}) [{statusLabel(rd.status, lang)}]
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(t.adminAnalysis || t.adminReply) && (
                      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs space-y-1">
                        <div className="flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>{tr('আপনার এনালাইসিস ও উত্তর', 'Your Analysis & Reply')}</span>
                        </div>
                        <p className="text-[var(--text)] whitespace-pre-wrap">
                          {t.adminAnalysis || t.adminReply}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openTicketAnalysis(t)}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-xs"
                        style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                        <span>
                          {t.adminAnalysis
                            ? tr('এনালাইসিস আপডেট করুন', 'Update Analysis')
                            : tr('এনালাইসিস ও সমাধান লিখুন', 'Analyze & Reply')}
                        </span>
                      </button>
                      {u && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              openBalanceModal(
                                u,
                                'add',
                                tr(
                                  `সাপোর্ট টিকিট (${t.category}) সমাধান`,
                                  `Support ticket (${t.category}) resolution`
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{tr('টাকা দিন', 'Add Money')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openBalanceModal(
                                u,
                                'deduct',
                                tr(
                                  `সাপোর্ট টিকিট (${t.category}) সমন্বয়`,
                                  `Support ticket (${t.category}) deduction`
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                            <span>{tr('টাকা কাটুন', 'Deduct Money')}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Support Ticket Analysis Modal */}
      {activeTicket && (
        <div
          onClick={() => setActiveTicket(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col max-h-[86vh] overflow-hidden"
          >
            <div className="shrink-0 px-5 py-3.5 border-b border-[var(--line)] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">
                  {tr('এডমিন এনালাইসিস ও সমাধান', 'Admin Analysis & Resolution')}
                </h3>
                <p className="font-num text-xs text-[var(--muted)]">
                  {activeTicket.userName} ({activeTicket.userPhone}) · {activeTicket.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              id="admin-ticket-analysis-form"
              onSubmit={handleSaveTicketAnalysis}
              className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3.5"
            >
              {activeTicket.screenshotData && (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-2">
                  <ScreenshotImage
                    src={activeTicket.screenshotData}
                    alt={tr('স্ক্রিনশট প্রিভিউ', 'Screenshot Preview')}
                    className="max-h-52 w-full object-contain rounded-xl"
                  />
                </div>
              )}

              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs whitespace-pre-wrap">
                {activeTicket.message}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1.5">
                  {tr('স্ট্যাটাস নির্বাচন করুন', 'Select Status')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'analyzing', label: tr('এনালাইসিস চলছে', 'Analyzing') },
                      { id: 'resolved', label: tr('সমাধান হয়েছে', 'Resolved') },
                      { id: 'rejected', label: tr('বাতিল', 'Rejected') },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setTicketStatusDraft(st.id)}
                      className={`min-h-[38px] rounded-xl border text-xs font-bold ${
                        ticketStatusDraft === st.id
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_12%,var(--card))] text-[var(--p)]'
                          : 'border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('দ্রুত এনালাইসিস টেমপ্লেট', 'Quick Analysis Templates')}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(lang === 'en'
                    ? [
                        'Screenshot verified and the issue has been resolved.',
                        'Your balance has been credited to your wallet. Please check.',
                        'Screenshot/TrxID appears invalid. Please resubmit with accurate details.',
                      ]
                    : [
                        'স্ক্রিনশট যাচাই করা হয়েছে, সমস্যাটি সমাধান করা হয়েছে।',
                        'আপনার ব্যালেন্স ওয়ালেটে অ্যাড করা হয়েছে, অনুগ্রহ করে চেক করুন।',
                        'স্ক্রিনশট/TrxID সঠিক নয়, অনুগ্রহ করে সঠিক তথ্যসহ আবার পাঠান।',
                      ]
                  ).map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setTicketAnalysisDraft(tpl)}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-semibold hover:border-[var(--p)] text-left"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">
                  {tr('বিস্তারিত এনালাইসিস ও সমাধান লিখুন *', 'Detailed Analysis & Reply *')}
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={1000}
                  value={ticketAnalysisDraft}
                  onChange={(e) => setTicketAnalysisDraft(e.target.value)}
                  placeholder={tr(
                    'স্ক্রিনশট পরীক্ষা করে কী পাওয়া গেল ও সমাধান লিখুন...',
                    'Write your findings from the screenshot and resolution...'
                  )}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--p)]"
                />
              </div>
            </form>

            <div className="shrink-0 border-t border-[var(--line)] px-5 py-3.5">
              <button
                type="submit"
                form="admin-ticket-analysis-form"
                disabled={busyId === activeTicket.id}
                className="w-full min-h-[44px] rounded-2xl font-bold text-white shadow-md"
                style={{ background: 'linear-gradient(135deg, var(--p), var(--p2))' }}
              >
                {busyId === activeTicket.id
                  ? tr('সেভ হচ্ছে...', 'Saving...')
                  : tr('এনালাইসিস সেভ ও ইউজারকে পাঠান', 'Save & Notify User')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Screenshot Lightbox for Admin */}
      {zoomScreenshot && (
        <div
          onClick={() => setZoomScreenshot(null)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setZoomScreenshot(null)}
            aria-label={tr('বন্ধ করুন', 'Close')}
            className="fixed top-4 right-4 h-10 w-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg"
          >
            <X className="h-5 w-5" />
          </button>
          <div onClick={(e) => e.stopPropagation()} className="max-w-3xl w-full">
            <ScreenshotImage
              src={zoomScreenshot}
              alt={tr('জুম স্ক্রিনশট', 'Zoomed Screenshot')}
              className="max-h-[88vh] w-full object-contain rounded-2xl"
            />
          </div>
        </div>
      )}

      {/* Add / Deduct Balance Modal */}
      {adjustUser && (() => {
        const walletBalance =
          adjustWallet === 'balance'
            ? Number(adjustUser.balance) || 0
            : adjustWallet === 'bonus'
            ? Number(adjustUser.bonus) || 0
            : Number(adjustUser.savingsBalance) || 0;
        const parsedAmt = Math.abs(Number(adjustAmount) || 0);
        const isInsufficient = adjustMode === 'deduct' && parsedAmt > walletBalance;
        const previewBalance =
          adjustMode === 'add'
            ? Math.round((walletBalance + parsedAmt) * 100) / 100
            : Math.max(0, Math.round((walletBalance - parsedAmt) * 100) / 100);
        const quickReasons =
          adjustMode === 'deduct'
            ? lang === 'bn'
              ? ['ভুল ব্যালেন্স ফেরত', 'সার্ভিস চার্জ / ফি', 'পেনাল্টি কর্তন', 'এডমিন সমন্বয়']
              : ['Incorrect credit reversal', 'Service fee / charge', 'Penalty deduction', 'Admin adjustment']
            : lang === 'bn'
            ? ['ম্যানুয়াল ডিপোজিট', 'এডমিন বোনাস', 'রিফান্ড', 'এডমিন সমন্বয়']
            : ['Manual deposit', 'Admin bonus', 'Refund', 'Admin adjustment'];

        return (
          <div
            onClick={() => setAdjustUser(null)}
            className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--card)] border border-[var(--line)] flex flex-col max-h-[88dvh] overflow-hidden shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-b border-[var(--line)]">
                <div className="min-w-0">
                  <h3 className="font-bold text-base truncate flex items-center gap-1.5">
                    {adjustMode === 'add' ? (
                      <Plus className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Minus className="h-4.5 w-4.5 text-rose-600 shrink-0" />
                    )}
                    <span>
                      {adjustMode === 'add'
                        ? tr(`টাকা দিন (${adjustUser.name})`, `Add Money (${adjustUser.name})`)
                        : tr(`টাকা কাটুন (${adjustUser.name})`, `Deduct Money (${adjustUser.name})`)}
                    </span>
                  </h3>
                  <p className="font-num text-[11px] text-[var(--muted)]">{adjustUser.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustUser(null)}
                  className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-[var(--bg)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                onSubmit={handleAdjustBalance}
                className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3.5"
              >
                {/* Mode Toggle: Add vs Deduct */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg)] p-1 border border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => setAdjustMode('add')}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl text-xs font-bold transition-colors ${
                      adjustMode === 'add'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{tr('টাকা দিন (+)', 'Add Money (+)')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustMode('deduct')}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl text-xs font-bold transition-colors ${
                      adjustMode === 'deduct'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Minus className="h-4 w-4" />
                    <span>{tr('টাকা কাটুন (-)', 'Deduct Money (-)')}</span>
                  </button>
                </div>

                {/* Wallet Selection */}
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--muted)] mb-1.5">
                    {tr('ওয়ালেট নির্বাচন করুন', 'Select Wallet')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setAdjustWallet('balance')}
                      className={`min-w-0 overflow-hidden min-h-[48px] rounded-xl border px-1.5 py-1.5 text-center transition-colors flex flex-col items-center justify-center ${
                        adjustWallet === 'balance'
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                          : 'border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{tr('মেইন', 'Main')}</div>
                      {(() => {
                        const s = formatTk(adjustUser.balance);
                        return (
                          <div className={`w-full font-num ${getAdaptiveAmtClass(s, 'compact')} font-semibold [overflow-wrap:anywhere] leading-tight`}>
                            {s}
                          </div>
                        );
                      })()}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustWallet('bonus')}
                      className={`min-w-0 overflow-hidden min-h-[48px] rounded-xl border px-1.5 py-1.5 text-center transition-colors flex flex-col items-center justify-center ${
                        adjustWallet === 'bonus'
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                          : 'border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{tr('বোনাস', 'Bonus')}</div>
                      {(() => {
                        const s = formatTk(adjustUser.bonus);
                        return (
                          <div className={`w-full font-num ${getAdaptiveAmtClass(s, 'compact')} font-semibold [overflow-wrap:anywhere] leading-tight`}>
                            {s}
                          </div>
                        );
                      })()}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdjustWallet('savingsBalance')}
                      className={`min-w-0 overflow-hidden min-h-[48px] rounded-xl border px-1.5 py-1.5 text-center transition-colors flex flex-col items-center justify-center ${
                        adjustWallet === 'savingsBalance'
                          ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                          : 'border-[var(--line)] bg-[var(--bg)]'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{tr('সেভিংস', 'Savings')}</div>
                      {(() => {
                        const s = formatTk(adjustUser.savingsBalance || 0);
                        return (
                          <div className={`w-full font-num ${getAdaptiveAmtClass(s, 'compact')} font-semibold [overflow-wrap:anywhere] leading-tight`}>
                            {s}
                          </div>
                        );
                      })()}
                    </button>
                  </div>
                </div>

                {/* Amount Input + Quick Fill */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-[var(--muted)]">
                      {adjustMode === 'add'
                        ? tr('কত টাকা দেবেন (৳) *', 'Amount to Add (৳) *')
                        : tr('কত টাকা কাটবেন (৳) *', 'Amount to Deduct (৳) *')}
                    </label>
                    {adjustMode === 'deduct' && walletBalance > 0 && (
                      <button
                        type="button"
                        onClick={() => setAdjustAmount(String(walletBalance))}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline max-w-full text-right [overflow-wrap:anywhere]"
                      >
                        {tr(`পুরোটা কাটুন (${formatTk(walletBalance)})`, `Deduct All (${formatTk(walletBalance)})`)}
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    inputMode="decimal"
                    required
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    placeholder={
                      adjustMode === 'add'
                        ? tr('টাকার পরিমাণ লিখুন (যেমন: 500)', 'Enter amount to add (e.g. 500)')
                        : tr('কাটার পরিমাণ লিখুন (যেমন: 500)', 'Enter amount to deduct (e.g. 500)')
                    }
                    className="font-num w-full min-h-[46px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 text-sm font-bold outline-none focus:border-[var(--p)]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[100, 500, 1000, 5000].map((presetAmt) => (
                      <button
                        key={presetAmt}
                        type="button"
                        onClick={() => setAdjustAmount(String(presetAmt))}
                        className="font-num rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-bold hover:border-[var(--p)]"
                      >
                        {adjustMode === 'add' ? '+' : '-'}
                        {formatTk(presetAmt)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Balance Preview */}
                {parsedAmt > 0 && (
                  <div
                    className={`rounded-xl border px-3 py-2.5 text-xs ${
                      isInsufficient
                        ? 'border-red-500/45 bg-red-500/10 text-red-700 dark:text-red-300'
                        : adjustMode === 'add'
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {isInsufficient ? (
                      <span className="font-semibold [overflow-wrap:anywhere]">
                        {tr(
                          `পর্যাপ্ত ব্যালেন্স নেই! এই ওয়ালেট থেকে সর্বোচ্চ ${formatTk(walletBalance)} কাটা যাবে।`,
                          `Insufficient balance! Maximum deductible from this wallet is ${formatTk(walletBalance)}.`
                        )}
                      </span>
                    ) : (
                      <div className="font-num flex flex-wrap items-center justify-between gap-1.5 font-bold overflow-hidden">
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {tr('বর্তমান:', 'Current:')} {formatTk(walletBalance)}
                        </span>
                        <span className="shrink-0">→</span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {tr('আপডেটের পর:', 'After:')}{' '}
                          {formatTk(previewBalance)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Reason / Note */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-[var(--muted)]">
                    {tr('কারণ / নোট (ঐচ্ছিক)', 'Reason / Note (Optional)')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {quickReasons.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setAdjustNote(reason)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          adjustNote === reason
                            ? 'border-[var(--p)] bg-[color-mix(in_srgb,var(--p)_10%,var(--card))] text-[var(--p)]'
                            : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)]'
                        }`}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={adjustNote}
                    onChange={(e) => setAdjustNote(e.target.value)}
                    placeholder={
                      adjustMode === 'add'
                        ? tr('যেমন: ম্যানুয়াল ব্যালেন্স অ্যাড', 'e.g. Manual balance credit')
                        : tr('যেমন: ভুল ব্যালেন্স ফেরত / ফি কর্তন', 'e.g. Erroneous credit reversal / fee')
                    }
                    className="w-full min-h-[42px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 text-sm outline-none focus:border-[var(--p)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyId === adjustUser.id || parsedAmt <= 0 || isInsufficient}
                  className={`w-full min-h-[46px] rounded-2xl font-bold text-white shadow-md disabled:opacity-50 ${
                    adjustMode === 'add' ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                >
                  {busyId === adjustUser.id
                    ? tr('প্রসেস হচ্ছে...', 'Processing...')
                    : adjustMode === 'add'
                    ? tr(
                        parsedAmt > 0 ? `+ ${formatTk(parsedAmt)} টাকা দিন` : 'টাকা দিন (+)',
                        parsedAmt > 0 ? `+ Add ${formatTk(parsedAmt)}` : 'Add Money (+)'
                      )
                    : tr(
                        parsedAmt > 0 ? `- ${formatTk(parsedAmt)} টাকা কাটুন` : 'টাকা কাটুন (-)',
                        parsedAmt > 0 ? `- Deduct ${formatTk(parsedAmt)}` : 'Deduct Money (-)'
                      )}
                </button>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
