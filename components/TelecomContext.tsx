'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  onValue,
  push,
  ref,
  serverTimestamp,
} from 'firebase/database';
import {
  auth,
  buildDatabaseErrorInfo,
  EMAIL_DOMAIN,
  flushOfflineQueue,
  getOfflineQueue,
  isFirebaseConnectedNow,
  OperationType,
  rtdb,
  rtdbReadOnce,
  rtdbWriteRemove,
  rtdbWriteSet,
  rtdbWriteUpdate,
  saveOfflineCache,
  subscribeFirebaseConnection,
  testConnection,
} from '@/lib/firebase';
import {
  calcSavingsAccrued,
  DEFAULT_TEXTS_EN,
  DEF_SETTINGS,
  formatTk,
  isCashPaymentMethodName,
  isValidGlobalPhone,
  normalizeP2pPaymentAccounts,
  normalizePhoneId,
  resolveUserP2pAccounts,
  STARTER_OFFERS,
  STARTER_OPERATORS,
} from '@/lib/constants';
import type {
  AppLang,
  AppNotification,
  AppSettings,
  Banner,
  Campaign,
  DepositRecord,
  GigCategory,
  GigOrder,
  LedgerRecord,
  Offer,
  Operator,
  OrderRecord,
  P2pChatPartner,
  P2pChatThread,
  P2pMessageRecord,
  P2pPaymentAccount,
  P2pTradeRecord,
  P2pUserSummary,
  RecipientLookup,
  ReferralRecord,
  RoutePath,
  ShareFeedItem,
  SupportTicketRecord,
  UserGig,
  UserProfile,
} from '@/lib/types';

const langListeners = new Set<() => void>();
function subscribeLang(listener: () => void) {
  langListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === 'nottpay_lang') listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    langListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}
function getLangSnapshot(): AppLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = localStorage.getItem('nottpay_lang');
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'en';
}
function getLangServerSnapshot(): AppLang {
  return 'en';
}
function writeLangPref(next: AppLang) {
  try {
    localStorage.setItem('nottpay_lang', next);
  } catch {
    // ignore
  }
  langListeners.forEach((l) => l());
}

export type AppCurrency = 'BDT' | 'USD';

const currencyListeners = new Set<() => void>();
function subscribeCurrency(listener: () => void) {
  currencyListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === 'nottpay_currency') listener();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    currencyListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}
function getCurrencySnapshot(): AppCurrency {
  if (typeof window === 'undefined') return 'BDT';
  try {
    const saved = localStorage.getItem('nottpay_currency');
    if (saved === 'USD' || saved === 'BDT') return saved;
  } catch {
    // ignore
  }
  return 'BDT';
}
function getCurrencyServerSnapshot(): AppCurrency {
  return 'BDT';
}
function writeCurrencyPref(next: AppCurrency) {
  try {
    localStorage.setItem('nottpay_currency', next);
  } catch {
    // ignore
  }
  currencyListeners.forEach((l) => l());
}

export function loadLocalSnapshot<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const val = JSON.parse(raw);
    return val !== null && val !== undefined ? (val as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveLocalSnapshot(key: string, val: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export function buildP2pChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

function playNotifChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };
    playTone(784, now, 0.14);
    playTone(1046.5, now + 0.12, 0.22);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // ignore audio restrictions
  }
}

export interface ToastItem {
  id: number;
  message: string;
  type: '' | 'ok' | 'err';
}

export interface SuccessModalData {
  title: string;
  text: string;
}

interface PlaceOrderPayload {
  amount: number;
  fee?: number;
  data: {
    type: string;
    title: string;
    operator?: string;
    number?: string;
    offerId?: string;
    sub?: string;
    method?: string;
    note?: string;
    agentCommission?: number;
    buyerRole?: string;
  };
}

interface TelecomContextValue {
  cfg: AppSettings;
  C: <K extends keyof typeof DEF_SETTINGS>(key: K) => (typeof DEF_SETTINGS)[K];
  featOn: (key: string) => boolean;
  ops: Operator[];
  offers: Offer[];
  banners: Banner[];
  camps: Campaign[];
  uid: string | null;
  me: UserProfile | null;
  orders: OrderRecord[];
  deposits: DepositRecord[];
  ledger: LedgerRecord[];
  refs: ReferralRecord[];
  p2pUsers: P2pUserSummary[];
  p2pTrades: P2pTradeRecord[];
  p2pChats: P2pChatThread[];
  activeP2pChatPartner: P2pChatPartner | null;
  activeP2pMessages: P2pMessageRecord[];
  p2pInboxOpen: boolean;
  setP2pInboxOpen: (open: boolean) => void;
  openP2pChatWith: (partner: P2pChatPartner) => void;
  closeP2pChat: () => void;
  sendP2pMessage: (receiverUid: string, text: string, tradeId?: string) => Promise<boolean>;
  p2pNotifications: AppNotification[];
  unreadP2pChatCount: number;
  unreadNotifCount: number;
  liveNotifBanner: AppNotification | null;
  dismissLiveNotifBanner: () => void;
  markAllNotifsRead: () => Promise<void>;
  markNotifRead: (notifId: string) => Promise<void>;
  notifSoundEnabled: boolean;
  toggleNotifSound: () => void;
  notifPermission: 'default' | 'granted' | 'denied' | 'unsupported';
  requestBrowserNotifs: () => Promise<boolean>;
  supportTickets: SupportTicketRecord[];
  submitSupportTicket: (payload: {
    category: string;
    subject?: string;
    message: string;
    screenshotData?: string;
  }) => Promise<boolean>;
  authReady: boolean;
  cfgReady: boolean;
  isFirebaseConnected: boolean;
  offlineQueueCount: number;
  syncOfflineQueueNow: () => Promise<number>;
  lang: AppLang;
  setLang: (next: AppLang) => void;
  toggleLang: () => void;
  currency: AppCurrency;
  setCurrency: (next: AppCurrency) => void;
  toggleCurrency: () => void;
  formatCurr: (n: number | string | undefined | null) => string;
  tr: (bn: string, en: string) => string;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  route: RoutePath;
  hash: string;
  navigate: (hashPath: string) => void;
  toast: (message: string, type?: '' | 'ok' | 'err') => void;
  toasts: ToastItem[];
  copyText: (text: string) => void;
  successModal: SuccessModalData | null;
  setSuccessModal: (data: SuccessModalData | null) => void;
  qrModalOpen: boolean;
  setQrModalOpen: (open: boolean) => void;
  shareModalOpen: boolean;
  setShareModalOpen: (open: boolean) => void;
  shareFeed: ShareFeedItem[];
  postToShareFeed: (payload?: { message?: string; channel?: string; silent?: boolean }) => Promise<boolean>;
  deleteShareFeedPost: (postId: string) => Promise<boolean>;
  adminPassModalOpen: boolean;
  setAdminPassModalOpen: (open: boolean) => void;
  handleProfileAvatarClick: () => void;
  verifyAdminPassword: (pass: string) => boolean;
  prefillNumber: string;
  setPrefillNumber: (num: string) => void;
  prefillAmount: string;
  setPrefillAmount: (amt: string) => void;
  placeOrder: (payload: PlaceOrderPayload) => Promise<string | null>;
  lookupUserByPhone: (rawPhone: string) => Promise<RecipientLookup | null>;
  transferToUser: (payload: {
    recipientPhone: string;
    amount: number;
    note?: string;
    txType?: 'sendmoney' | 'cashout';
  }) => Promise<{ orderId: string; recipientName: string } | null>;
  submitDeposit: (payload: {
    amount: number;
    method: string;
    from: string;
    trxId: string;
    isAgentPurchase?: boolean;
    note?: string;
  }) => Promise<boolean>;
  updateP2pListing: (payload: {
    p2pBuyOpen: boolean;
    p2pSellOpen: boolean;
    p2pRate: number;
    p2pWalletPackage?: number;
    p2pRealPrice?: number;
    p2pTotalStock?: number;
    p2pMin: number;
    p2pMax: number;
    p2pMethods: string[];
    p2pAccountType?: string;
    p2pPayNumber: string;
    p2pPaymentAccounts?: P2pPaymentAccount[];
    p2pDeliveryTime?: string;
    p2pContactLink?: string;
    p2pNote: string;
  }) => Promise<boolean>;
  saveP2pPaymentAccounts: (accounts: P2pPaymentAccount[]) => Promise<boolean>;
  createP2pTrade: (payload: {
    side: 'buy' | 'sell';
    counterpartyUid: string;
    amount: number;
    realAmount?: number;
    payMethod: string;
    payNumber?: string;
    trxId?: string;
    note?: string;
    instantSend?: boolean;
  }) => Promise<boolean>;
  resolveP2pTrade: (tradeId: string, action: 'accept' | 'reject') => Promise<boolean>;
  upgradeToAgent: (payload: {
    fullName: string;
    fullAddress: string;
    shopName?: string;
  }) => Promise<boolean>;
  depositToSavings: (amount: number) => Promise<boolean>;
  claimSavingsProfit: () => Promise<number>;
  withdrawFromSavings: (amount: number, includeProfit?: boolean) => Promise<boolean>;
  userGigs: UserGig[];
  gigOrders: GigOrder[];
  pendingGigSellerOrdersCount: number;
  createUserGig: (payload: {
    category: GigCategory;
    subBrand: string;
    title: string;
    description?: string;
    price: number;
    realCashAmount?: number;
    regularPrice?: number;
    deliveryTime: string;
    inputLabel: string;
    tag?: string;
  }) => Promise<string | null>;
  updateUserGig: (
    gigId: string,
    patch: Partial<Pick<UserGig, 'title' | 'description' | 'price' | 'realCashAmount' | 'regularPrice' | 'deliveryTime' | 'inputLabel' | 'subBrand' | 'tag' | 'active' | 'category'>>
  ) => Promise<boolean>;
  deleteUserGig: (gigId: string) => Promise<boolean>;
  orderUserGig: (payload: {
    gigId: string;
    targetInput: string;
    buyerNote?: string;
  }) => Promise<string | null>;
  resolveGigOrder: (
    gigOrderId: string,
    action: 'done' | 'rejected',
    deliveryProof?: string
  ) => Promise<boolean>;
  seedStarterCatalog: () => Promise<void>;
  loginUser: (phone: string, pass: string) => Promise<void>;
  registerUser: (
    name: string,
    phone: string,
    pass: string,
    refCode: string,
    options?: { applyAgent?: boolean; fullAddress?: string; shopName?: string }
  ) => Promise<void>;
  logoutUser: () => Promise<void>;
  updateUserName: (name: string) => Promise<void>;
  changeUserPassword: (currentPass: string, newPass: string) => Promise<void>;
}

const TelecomContext = createContext<TelecomContextValue | null>(null);

function parseHashToRoute(rawHash: string): RoutePath {
  const [pathOnly] = (rawHash || '#/').replace(/^#/, '').split('?');
  const seg = pathOnly.split('/').filter(Boolean);
  const head = seg[0] || '';
  if (head === '') return { page: 'home' };
  if (head === 'offers') return { page: 'offers', operatorId: seg[1] };
  if (head === 'agent-offers') return { page: 'agentOffers' };
  if (head === 'agent-buy') return { page: 'agentBuy' };
  if (head === 'recharge') return { page: 'recharge' };
  if (head === 'send') return { page: 'send' };
  if (head === 'cashout') return { page: 'cashout' };
  if (head === 'deposit') return { page: 'deposit' };
  if (head === 'savings') return { page: 'savings' };
  if (head === 'gigs') {
    const sub = seg[1];
    if (sub === 'recharge' || sub === 'offer' || sub === 'game' || sub === 'gift') {
      return { page: 'gigs', category: sub };
    }
    return { page: 'gigs', category: 'all' };
  }
  if (head === 'smm') return { page: 'smm' };
  if (head === 'svc') {
    const k = seg[1];
    if (k === 'bill' || k === 'game' || k === 'gift') {
      return { page: 'svc', serviceKey: k };
    }
  }
  if (head === 'statement') return { page: 'statement' };
  if (head === 'support') return { page: 'support' };
  if (head === 'refer') return { page: 'refer' };
  if (head === 'myusers') return { page: 'myusers' };
  if (head === 'profile') return { page: 'profile' };
  if (head === 'admin') return { page: 'admin' };
  return { page: 'home' };
}

export function TelecomProvider({
  children,
  initialHash = '#/',
}: {
  children: React.ReactNode;
  initialHash?: string;
}) {
  const [cfg, setCfg] = useState<AppSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = JSON.parse(localStorage.getItem('cfgCache') || 'null');
        if (cached && typeof cached === 'object') return cached;
      } catch {
        // ignore cache parse errors
      }
    }
    return {};
  });

  const [ops, setOps] = useState<Operator[]>(() => loadLocalSnapshot('nottpay_cached_ops', []));
  const [offers, setOffers] = useState<Offer[]>(() => loadLocalSnapshot('nottpay_cached_offers', []));
  const [banners, setBanners] = useState<Banner[]>(() => loadLocalSnapshot('nottpay_cached_banners', []));
  const [camps, setCamps] = useState<Campaign[]>(() => loadLocalSnapshot('nottpay_cached_camps', []));

  const [me, setMe] = useState<UserProfile | null>(() => loadLocalSnapshot('nottpay_cached_last_me', null));
  const [uid, setUid] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const last = loadLocalSnapshot<UserProfile | null>('nottpay_cached_last_me', null);
        return last?.id || null;
      } catch {}
    }
    return null;
  });
  const [orders, setOrders] = useState<OrderRecord[]>(() => loadLocalSnapshot('nottpay_cached_last_orders', []));
  const [deposits, setDeposits] = useState<DepositRecord[]>(() => loadLocalSnapshot('nottpay_cached_last_deposits', []));
  const [ledger, setLedger] = useState<LedgerRecord[]>(() => loadLocalSnapshot('nottpay_cached_last_ledger', []));
  const [refs, setRefs] = useState<ReferralRecord[]>(() => loadLocalSnapshot('nottpay_cached_last_refs', []));
  const [p2pUsers, setP2pUsers] = useState<P2pUserSummary[]>(() => loadLocalSnapshot('nottpay_cached_p2p_users', []));
  const [p2pTrades, setP2pTrades] = useState<P2pTradeRecord[]>(() => loadLocalSnapshot('nottpay_cached_last_trades', []));
  const [p2pChats, setP2pChats] = useState<P2pChatThread[]>(() => loadLocalSnapshot('nottpay_cached_last_chats', []));
  const [activeP2pChatPartner, setActiveP2pChatPartner] = useState<P2pChatPartner | null>(null);
  const [activeP2pMessages, setActiveP2pMessages] = useState<P2pMessageRecord[]>([]);
  const [p2pInboxOpen, setP2pInboxOpen] = useState<boolean>(false);
  const [p2pNotifications, setP2pNotifications] = useState<AppNotification[]>([]);
  const [liveNotifBanner, setLiveNotifBanner] = useState<AppNotification | null>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>(() => loadLocalSnapshot('nottpay_cached_last_tickets', []));
  const [userGigs, setUserGigs] = useState<UserGig[]>(() => loadLocalSnapshot('nottpay_cached_user_gigs', []));
  const [gigOrders, setGigOrders] = useState<GigOrder[]>(() => loadLocalSnapshot('nottpay_cached_last_gig_orders', []));
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(isFirebaseConnectedNow);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => getOfflineQueue().length);
  const [notifSoundEnabled, setNotifSoundEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('nottpay_notif_sound') !== 'off';
      } catch {
        return true;
      }
    }
    return true;
  });
  const [notifPermission, setNotifPermission] = useState<'default' | 'granted' | 'denied' | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const [authReady, setAuthReady] = useState(false);
  const [cfgReady, setCfgReady] = useState(true);
  const [adminPassModalOpen, setAdminPassModalOpen] = useState(false);
  const profileClickCountRef = useRef(0);
  const profileClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);


  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('theme');
        if (saved === 'dark' || saved === 'light') return saved;
      } catch {
        // ignore
      }
    }
    return 'light';
  });
  const [hash, setHash] = useState<string>(initialHash);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [successModal, setSuccessModal] = useState<SuccessModalData | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState<boolean>(false);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [shareFeed, setShareFeed] = useState<ShareFeedItem[]>(() =>
    loadLocalSnapshot('nottpay_cached_share_feed', [])
  );
  const [prefillNumber, setPrefillNumber] = useState<string>('');
  const [prefillAmount, setPrefillAmount] = useState<string>('');

  const pendingRegRef = useRef<{
    name: string;
    refBy: string;
    applyAgent: boolean;
    fullAddress?: string;
    shopName?: string;
  } | null>(null);
  const ensuringUsersRef = useRef<Map<string, Promise<void>>>(new Map());
  const starterSeededRef = useRef(false);
  const initialHashRef = useRef(initialHash);
  const toastIdRef = useRef(0);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifHydratedRef = useRef(false);
  const liveBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePartnerUidRef = useRef<string | null>(null);
  const notifSoundRef = useRef(notifSoundEnabled);

  useEffect(() => {
    activePartnerUidRef.current = activeP2pChatPartner?.uid || null;
  }, [activeP2pChatPartner?.uid]);

  useEffect(() => {
    notifSoundRef.current = notifSoundEnabled;
  }, [notifSoundEnabled]);

  const lang = useSyncExternalStore(subscribeLang, getLangSnapshot, getLangServerSnapshot);

  const setLang = useCallback((next: AppLang) => {
    writeLangPref(next);
  }, []);

  const toggleLang = useCallback(() => {
    writeLangPref(getLangSnapshot() === 'en' ? 'bn' : 'en');
  }, []);

  const currency = useSyncExternalStore(
    subscribeCurrency,
    getCurrencySnapshot,
    getCurrencyServerSnapshot
  );

  const setCurrency = useCallback((next: AppCurrency) => {
    writeCurrencyPref(next);
  }, []);

  const toggleCurrency = useCallback(() => {
    writeCurrencyPref(currency === 'BDT' ? 'USD' : 'BDT');
  }, [currency]);

  const formatCurr = useCallback(
    (n: number | string | undefined | null): string => {
      const num = Number(n) || 0;
      if (currency === 'USD') {
        const usd = num / 120;
        return '$' + usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      }
      return '৳' + num.toLocaleString('en-US', { maximumFractionDigits: 2 });
    },
    [currency]
  );

  const tr = useCallback((bn: string, en: string) => (lang === 'bn' ? bn : en), [lang]);

  const C = useCallback(
    <K extends keyof typeof DEF_SETTINGS>(key: K): (typeof DEF_SETTINGS)[K] => {
      const val = cfg[key as keyof AppSettings];
      const isLegacyZeroSignup =
        key === 'signupBonus' &&
        val === 0 &&
        cfg.refSignupBonus === undefined &&
        cfg.referrerReward === undefined;
      let resolved: unknown =
        !isLegacyZeroSignup && val !== undefined && val !== null && val !== ''
          ? val
          : DEF_SETTINGS[key];
      if (key === 'siteName' && String(resolved).trim().toLowerCase() === 'mytelecom') {
        resolved = DEF_SETTINGS.siteName;
      }
      if (lang === 'en' && key in DEFAULT_TEXTS_EN) {
        const textKey = key as keyof typeof DEFAULT_TEXTS_EN;
        if (String(resolved).trim() === String(DEF_SETTINGS[textKey]).trim()) {
          resolved = DEFAULT_TEXTS_EN[textKey];
        }
      }
      return resolved as (typeof DEF_SETTINGS)[K];
    },
    [cfg, lang]
  );

  const featOn = useCallback(
    (key: string) => {
      return (cfg.features || {})[key] !== false;
    },
    [cfg]
  );

  const toast = useCallback((message: string, type: '' | 'ok' | 'err' = '') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2700);
  }, []);

  const copyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast(tr('কপি হয়েছে', 'Copied to clipboard'), 'ok');
      } catch {
        const input = document.createElement('input');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
        toast(tr('কপি হয়েছে', 'Copied to clipboard'), 'ok');
      }
    },
    [toast, tr]
  );

  const navigate = useCallback((hashPath: string) => {
    const target = hashPath.startsWith('#') ? hashPath : `#${hashPath}`;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      setHash(target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const unsub = subscribeFirebaseConnection((connected) => {
      setIsFirebaseConnected(connected);
      setOfflineQueueCount(getOfflineQueue().length);
    });
    const interval = setInterval(() => {
      setOfflineQueueCount(getOfflineQueue().length);
    }, 2500);
    return () => {
      unsub();
      clearInterval(interval);
    };
  }, []);

  const syncOfflineQueueNow = useCallback(async (): Promise<number> => {
    try {
      const res = await flushOfflineQueue();
      setOfflineQueueCount(res.remaining);
      if (res.synced > 0) {
        toast(
          tr(
            `${res.synced}টি অফলাইন ডাটা সফলভাবে ফায়ারবেসে সিঙ্ক হয়েছে!`,
            `Successfully synced ${res.synced} offline items to Firebase!`
          ),
          'ok'
        );
      } else if (res.remaining > 0) {
        toast(
          tr(
            `${res.remaining}টি আইটেম এখনো অফলাইন কিউতে রয়েছে`,
            `${res.remaining} items still pending in offline queue`
          ),
          ''
        );
      } else {
        toast(tr('সব তথ্য আপ-টু-ডেট আছে!', 'All data is up to date!'), 'ok');
      }
      return res.synced;
    } catch {
      return 0;
    }
  }, [toast, tr]);

  // Apply brand CSS variables, lang, dark class, title & favicon
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    const rawPrimary = C('primaryColor');
    const rawSecondary = C('secondaryColor');
    const resolvedPrimary =
      !rawPrimary || rawPrimary.toLowerCase() === '#e5126f' ? '#3500B8' : rawPrimary;
    const resolvedSecondary =
      !rawSecondary || rawSecondary.toLowerCase() === '#ff4d94' ? '#7000FF' : rawSecondary;
    root.style.setProperty('--p', resolvedPrimary);
    root.style.setProperty('--p2', resolvedSecondary);
    root.style.setProperty('--primary', resolvedPrimary);
    root.style.setProperty('--purple', resolvedSecondary);
    if (theme === 'dark') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
    }
    document.title = C('siteName');

    const iconHref = C('faviconUrl') || C('logoUrl');
    if (iconHref) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = iconHref;
    }

    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = resolvedPrimary;
    }
  }, [C, theme, lang]);

  // Hash routing sync
  useEffect(() => {
    const sync = () => {
      setHash(window.location.hash || initialHash);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [initialHash]);

  const cRef = useRef(C);
  const langRef = useRef(lang);
  const toastRef = useRef(toast);
  useEffect(() => {
    cRef.current = C;
    langRef.current = lang;
    toastRef.current = toast;
  }, [C, lang, toast]);

  // Connection validation & public Realtime Database subscriptions
  useEffect(() => {
    testConnection();

    let gotSettings = false;
    const unsubSettings = onValue(
      ref(rtdb, 'settings/app'),
      (snap) => {
        gotSettings = true;
        const val = snap.val();
        const data = val && typeof val === 'object' ? (val as AppSettings) : {};
        setCfg(data);
        setCfgReady(true);
        saveOfflineCache('settings/app', data);
        try {
          localStorage.setItem('cfgCache', JSON.stringify(data));
        } catch {
          // ignore
        }
      },
      (error) => {
        console.warn('settings/app listener:', buildDatabaseErrorInfo(error, OperationType.GET, 'settings/app'));
        setCfgReady(true);
      }
    );

    const subCol = <T extends { id: string; order?: number }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      sortByOrder = false
    ) => {
      let received = false;
      const unsub = onValue(
        ref(rtdb, colName),
        (snap) => {
          received = true;
          const val = snap.val();
          if (val && typeof val === 'object') {
            saveOfflineCache(colName, val);
          }
          const rows: T[] =
            val && typeof val === 'object'
              ? Object.entries(val as Record<string, Omit<T, 'id'>>)
                  .filter(([, item]) => item && typeof item === 'object')
                  .map(([id, item]) => ({ id, ...item } as T))
              : [];
          if (sortByOrder) {
            rows.sort((a, b) => (a.order || 0) - (b.order || 0));
          }
          setter(rows);
          saveLocalSnapshot(`nottpay_cached_${colName}`, rows);
        },
        (error) => {
          console.warn(`${colName} listener:`, buildDatabaseErrorInfo(error, OperationType.LIST, colName));
        }
      );

      const fallbackTimer = setTimeout(() => {
        if (received) return;
        void rtdbReadOnce<Record<string, Omit<T, 'id'>>>(colName)
          .then((val) => {
            if (received) return;
            const rows: T[] =
              val && typeof val === 'object'
                ? Object.entries(val)
                    .filter(([, item]) => item && typeof item === 'object')
                    .map(([id, item]) => ({ id, ...item } as T))
                : [];
            if (sortByOrder) {
              rows.sort((a, b) => (a.order || 0) - (b.order || 0));
            }
            setter(rows);
            saveLocalSnapshot(`nottpay_cached_${colName}`, rows);
          })
          .catch(() => {});
      }, 2000);

      return () => {
        clearTimeout(fallbackTimer);
        unsub();
      };
    };

    const settingsFallbackTimer = setTimeout(() => {
      if (gotSettings) return;
      void rtdbReadOnce<AppSettings>('settings/app')
        .then((val) => {
          if (gotSettings) return;
          const data = val && typeof val === 'object' ? val : {};
          setCfg(data);
          setCfgReady(true);
          try {
            localStorage.setItem('cfgCache', JSON.stringify(data));
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    }, 2000);

    const unsubOps = subCol<Operator>('operators', setOps, true);
    const unsubOffers = subCol<Offer>('offers', setOffers, true);
    const unsubBanners = subCol<Banner>('banners', setBanners, true);
    const unsubCamps = subCol<Campaign>('campaigns', setCamps, false);

    const ensureStarterCatalog = async () => {
      if (starterSeededRef.current) return;
      starterSeededRef.current = true;
      try {
        const [existingOps, existingOffers] = await Promise.all([
          rtdbReadOnce<Record<string, unknown>>('operators'),
          rtdbReadOnce<Record<string, unknown>>('offers'),
        ]);
        const updates: Record<string, unknown> = {};
        if (!existingOps || typeof existingOps !== 'object' || Object.keys(existingOps).length === 0) {
          STARTER_OPERATORS.forEach(({ id, ...rest }) => {
            updates[`operators/${id}`] = rest;
          });
        }
        if (!existingOffers || typeof existingOffers !== 'object' || Object.keys(existingOffers).length === 0) {
          STARTER_OFFERS.forEach(({ id, ...rest }) => {
            updates[`offers/${id}`] = rest;
          });
        }
        if (Object.keys(updates).length > 0) {
          await rtdbWriteUpdate('', updates);
        }
      } catch (err) {
        console.warn('starter catalog seed skipped:', err);
      }
    };
    void ensureStarterCatalog();

    return () => {
      clearTimeout(settingsFallbackTimer);
      unsubSettings();
      unsubOps();
      unsubOffers();
      unsubBanners();
      unsubCamps();
    };
  }, []);

  const ensureUserDoc = useCallback(
    async (
      userUid: string,
      email: string | null,
      extra: {
        name?: string;
        refBy?: string;
        applyAgent?: boolean;
        fullAddress?: string;
        shopName?: string;
      } = {}
    ) => {
      const existingPromise = ensuringUsersRef.current.get(userUid);
      if (existingPromise) {
        return existingPromise;
      }

      const task = (async () => {
        try {
          const existing = await rtdbReadOnce<UserProfile>(`users/${userUid}`);
          if (existing && typeof existing === 'object') {
            return;
          }

          const rawEmail = email || '';
          const phone = rawEmail.endsWith(EMAIL_DOMAIN)
            ? rawEmail.replace(EMAIL_DOMAIN, '')
            : rawEmail;
          const directBonus = Math.max(0, Number(cRef.current('signupBonus')) || 0);
          const refUserBonus = Math.max(0, Number(cRef.current('refSignupBonus')) || 0);
          const referrerRewardAmt = Math.max(0, Number(cRef.current('referrerReward')) || 0);
          const baseName =
            (extra.name || '').trim().slice(0, 60) ||
            (phone.includes('@') ? phone.split('@')[0] : `ইউজার ${phone.slice(-4)}`);
          const refBy = (extra.refBy || '').trim().toUpperCase().slice(0, 20);
          const applyAgent = Boolean(extra.applyAgent);
          const fullAddress = (extra.fullAddress || '').trim().slice(0, 220);
          const shopName = (extra.shopName || '').trim().slice(0, 80);
          const refCode = Math.random().toString(36).slice(2, 8).toUpperCase();

          let referrerId = '';
          let referrerDoc: Omit<UserProfile, 'id'> | null = null;
          if (refBy) {
            try {
              const allUsers = await rtdbReadOnce<Record<string, Omit<UserProfile, 'id'>>>('users');
              if (allUsers && typeof allUsers === 'object') {
                const match = Object.entries(allUsers).find(
                  ([id, u]) =>
                    id !== userUid &&
                    u &&
                    typeof u === 'object' &&
                    (u.refCode || '').trim().toUpperCase() === refBy
                );
                if (match) {
                  referrerId = match[0];
                  referrerDoc = match[1];
                }
              }
            } catch (err) {
              console.warn('referrer lookup failed:', err);
            }
          }

          const hasValidReferrer = Boolean(referrerId && referrerDoc);
          const appliedRefBy = hasValidReferrer ? refBy : '';
          const activationBonus = hasValidReferrer ? refUserBonus : directBonus;

          const newUserRtdb: Record<string, unknown> = {
            name: baseName,
            phone,
            role: 'user',
            agentStatus: applyAgent ? 'pending' : 'none',
            balance: activationBonus,
            bonus: 0,
            refCode,
            refBy: appliedRefBy,
            blocked: false,
            lastActiveAt: Date.now(),
            activityCount: 1,
            p2pTradesCount: 0,
            createdAt: serverTimestamp(),
          };
          if (fullAddress) newUserRtdb.fullAddress = fullAddress;
          if (shopName) newUserRtdb.shopName = shopName;
          if (applyAgent) newUserRtdb.agentAppliedAt = serverTimestamp();

          await rtdbWriteSet(`users/${userUid}`, newUserRtdb);

          const createdProfile: UserProfile = {
            id: userUid,
            name: baseName,
            phone,
            role: 'user',
            agentStatus: applyAgent ? 'pending' : 'none',
            ...(fullAddress ? { fullAddress } : {}),
            ...(shopName ? { shopName } : {}),
            balance: activationBonus,
            bonus: 0,
            refCode,
            refBy: appliedRefBy,
            blocked: false,
            lastActiveAt: Date.now(),
            activityCount: 1,
            p2pTradesCount: 0,
            createdAt: Date.now(),
          };
          setMe(createdProfile);
          saveLocalSnapshot(`nottpay_cached_me_${userUid}`, createdProfile);
          saveLocalSnapshot('nottpay_cached_last_me', createdProfile);

          const postUpdates: Record<string, unknown> = {};
          if (activationBonus > 0) {
            const userLedgerKey = push(ref(rtdb, 'ledger')).key;
            if (userLedgerKey) {
              postUpdates[`ledger/${userLedgerKey}`] = {
                uid: userUid,
                type: 'bonus',
                amount: activationBonus,
                note: hasValidReferrer
                  ? `রেফার কোড (${appliedRefBy}) অ্যাক্টিভেশন বোনাস`
                  : `অ্যাকাউন্ট অ্যাক্টিভেশন বোনাস`,
                createdAt: serverTimestamp(),
              };
            }
          }

          if (hasValidReferrer && referrerDoc) {
            postUpdates[`referrals/${userUid}`] = {
              uid: userUid,
              refCode: appliedRefBy,
              name: baseName,
              phone: `${phone.slice(0, 3)}****${phone.slice(-3)}`,
              rewardAmount: referrerRewardAmt,
              createdAt: serverTimestamp(),
            };

            if (referrerRewardAmt > 0) {
              postUpdates[`users/${referrerId}/balance`] =
                (Number(referrerDoc.balance) || 0) + referrerRewardAmt;

              const refLedgerKey = push(ref(rtdb, 'ledger')).key;
              if (refLedgerKey) {
                postUpdates[`ledger/${refLedgerKey}`] = {
                  uid: referrerId,
                  type: 'referral',
                  amount: referrerRewardAmt,
                  note: `রেফার শেয়ার পুরস্কার (${baseName})`,
                  createdAt: serverTimestamp(),
                };
              }

              const notifKey = push(ref(rtdb, `notifications/${referrerId}`)).key;
              if (notifKey) {
                postUpdates[`notifications/${referrerId}/${notifKey}`] = {
                  type: 'referral_reward',
                  title: 'রেফার বোনাস প্রাপ্তি!',
                  body: `${baseName} আপনার রেফার কোড দিয়ে একাউন্ট একটিভ করায় আপনি ${formatTk(referrerRewardAmt)} পেয়েছেন!`,
                  fromUid: userUid,
                  fromName: baseName,
                  read: false,
                  createdAt: Date.now(),
                };
              }
            }
          }

          if (Object.keys(postUpdates).length > 0) {
            try {
              await rtdbWriteUpdate('', postUpdates);
            } catch (error) {
              console.warn(
                'activation bonus/referral side-effects error:',
                buildDatabaseErrorInfo(error, OperationType.WRITE, `referrals/${userUid}`)
              );
            }
          }

          const isBn = langRef.current === 'bn';
          if (hasValidReferrer && activationBonus > 0) {
            toastRef.current(
              isBn
                ? `অভিনন্দন! রেফার কোড ব্যবহারে মূল ব্যালেন্সে ${formatTk(activationBonus)} যোগ হয়েছে!`
                : `Welcome! ${formatTk(activationBonus)} added to your main balance!`,
              'ok'
            );
          } else if (refBy && !hasValidReferrer) {
            toastRef.current(
              isBn
                ? `রেফার কোড মেলেনি, মূল ব্যালেন্সে ${formatTk(activationBonus)} যোগ হয়েছে!`
                : `Referral code not matched; ${formatTk(activationBonus)} added to main balance!`,
              'ok'
            );
          } else if (activationBonus > 0) {
            toastRef.current(
              isBn
                ? `অভিনন্দন! অ্যাকাউন্ট একটিভ করায় মূল ব্যালেন্সে ${formatTk(activationBonus)} যোগ হয়েছে!`
                : `Welcome! ${formatTk(activationBonus)} added to your main balance!`,
              'ok'
            );
          }
        } catch (error) {
          console.warn(
            'user creation error:',
            buildDatabaseErrorInfo(error, OperationType.CREATE, `users/${userUid}`)
          );
        } finally {
          ensuringUsersRef.current.delete(userUid);
        }
      })();

      ensuringUsersRef.current.set(userUid, task);
      return task;
    },
    []
  );

  // Auth & User-scoped real-time subscriptions (runs once on mount)
  useEffect(() => {
    let userUnsubs: Array<() => void> = [];
    const authFallbackTimer = setTimeout(() => {
      setAuthReady(true);
    }, 4500);

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      clearTimeout(authFallbackTimer);
      userUnsubs.forEach((fn) => fn());
      userUnsubs = [];

      if (!user) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          // If browser is offline, keep cached data so user is not locked out or blanked
          setAuthReady(true);
          return;
        }
        setOrders([]);
        setDeposits([]);
        setLedger([]);
        setRefs([]);
        setP2pUsers([]);
        setP2pTrades([]);
        setP2pChats([]);
        setP2pNotifications([]);
        setSupportTickets([]);
        setActiveP2pChatPartner(null);
        setActiveP2pMessages([]);
        setLiveNotifBanner(null);
        seenNotifIdsRef.current.clear();
        notifHydratedRef.current = false;
        setUid(null);
        setMe(null);
        setAuthReady(true);
        return;
      }

      setUid(user.uid);
      setAuthReady(true);

      // Hydrate all user data immediately from local cache so there is NO blank screen or data loss
      const cachedMe =
        loadLocalSnapshot<UserProfile | null>(`nottpay_cached_me_${user.uid}`, null) ||
        loadLocalSnapshot<UserProfile | null>('nottpay_cached_last_me', null);
      if (cachedMe && cachedMe.id === user.uid) {
        setMe(cachedMe);
      }
      const cachedOrders =
        loadLocalSnapshot<OrderRecord[]>(`nottpay_cached_orders_${user.uid}`, []) ||
        loadLocalSnapshot<OrderRecord[]>('nottpay_cached_last_orders', []);
      if (cachedOrders.length > 0) setOrders(cachedOrders);

      const cachedDeposits =
        loadLocalSnapshot<DepositRecord[]>(`nottpay_cached_deposits_${user.uid}`, []) ||
        loadLocalSnapshot<DepositRecord[]>('nottpay_cached_last_deposits', []);
      if (cachedDeposits.length > 0) setDeposits(cachedDeposits);

      const cachedLedger =
        loadLocalSnapshot<LedgerRecord[]>(`nottpay_cached_ledger_${user.uid}`, []) ||
        loadLocalSnapshot<LedgerRecord[]>('nottpay_cached_last_ledger', []);
      if (cachedLedger.length > 0) setLedger(cachedLedger);

      const cachedTickets =
        loadLocalSnapshot<SupportTicketRecord[]>(`nottpay_cached_tickets_${user.uid}`, []) ||
        loadLocalSnapshot<SupportTicketRecord[]>('nottpay_cached_last_tickets', []);
      if (cachedTickets.length > 0) setSupportTickets(cachedTickets);

      const cachedTrades =
        loadLocalSnapshot<P2pTradeRecord[]>(`nottpay_cached_trades_${user.uid}`, []) ||
        loadLocalSnapshot<P2pTradeRecord[]>('nottpay_cached_last_trades', []);
      if (cachedTrades.length > 0) setP2pTrades(cachedTrades);

      const cachedChats =
        loadLocalSnapshot<P2pChatThread[]>(`nottpay_cached_chats_${user.uid}`, []) ||
        loadLocalSnapshot<P2pChatThread[]>('nottpay_cached_last_chats', []);
      if (cachedChats.length > 0) setP2pChats(cachedChats);

      const rawEmail = user.email || '';
      const phone = rawEmail.endsWith(EMAIL_DOMAIN)
        ? rawEmail.replace(EMAIL_DOMAIN, '')
        : rawEmail;
      const provisionalName =
        pendingRegRef.current?.name ||
        cachedMe?.name ||
        (phone.includes('@') ? phone.split('@')[0] : `ইউজার ${phone.slice(-4) || '0000'}`);
      if (!cachedMe || cachedMe.id !== user.uid) {
        setMe({
          id: user.uid,
          name: provisionalName,
          phone,
          role: 'user',
          agentStatus: pendingRegRef.current?.applyAgent ? 'pending' : 'none',
          fullAddress: pendingRegRef.current?.fullAddress,
          shopName: pendingRegRef.current?.shopName,
          balance: 0,
          bonus: 0,
          refCode: user.uid.slice(0, 6).toUpperCase(),
          blocked: false,
        });
      }

      const pendingSnapshot = pendingRegRef.current || {};
      pendingRegRef.current = null;

      void ensureUserDoc(user.uid, user.email, pendingSnapshot);

      let gotUserDoc = false;
      const unsubUserDoc = onValue(
        ref(rtdb, `users/${user.uid}`),
        async (snap) => {
          gotUserDoc = true;
          if (!snap.exists()) {
            await ensureUserDoc(user.uid, user.email, pendingSnapshot);
            return;
          }
          const val = snap.val();
          if (val && typeof val === 'object') {
            saveOfflineCache(`users/${user.uid}`, val);
            const raw = val as Omit<UserProfile, 'id'>;
            const updatedProfile: UserProfile = {
              id: user.uid,
              ...raw,
              p2pPaymentAccounts: resolveUserP2pAccounts(raw),
            };
            setMe(updatedProfile);
            saveLocalSnapshot(`nottpay_cached_me_${user.uid}`, updatedProfile);
            saveLocalSnapshot('nottpay_cached_last_me', updatedProfile);
          }
        },
        (error) => {
          console.warn('users doc listener:', buildDatabaseErrorInfo(error, OperationType.GET, `users/${user.uid}`));
        }
      );
      userUnsubs.push(unsubUserDoc);

      const userFallbackTimer = setTimeout(() => {
        if (gotUserDoc) return;
        void rtdbReadOnce<Omit<UserProfile, 'id'>>(`users/${user.uid}`)
          .then((val) => {
            if (gotUserDoc || !val || typeof val !== 'object') return;
            const updatedProfile: UserProfile = {
              id: user.uid,
              ...val,
              p2pPaymentAccounts: resolveUserP2pAccounts(val),
            };
            setMe(updatedProfile);
            saveLocalSnapshot(`nottpay_cached_me_${user.uid}`, updatedProfile);
            saveLocalSnapshot('nottpay_cached_last_me', updatedProfile);
          })
          .catch(() => {});
      }, 2000);
      userUnsubs.push(() => clearTimeout(userFallbackTimer));

      const subOwned = <T extends { id: string; uid?: string; createdAt?: unknown }>(
        colName: string,
        setter: React.Dispatch<React.SetStateAction<T[]>>
      ) => {
        let received = false;
        const applyVal = (val: unknown) => {
          const list: T[] =
            val && typeof val === 'object'
              ? Object.entries(val as Record<string, Omit<T, 'id'>>)
                  .filter(([, item]) => item && typeof item === 'object' && item.uid === user.uid)
                  .map(([id, item]) => ({ id, ...item } as T))
              : [];
          list.sort((a, b) => {
            const ms = (v: unknown) =>
              typeof v === 'number'
                ? v
                : v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function'
                ? (v as { toMillis: () => number }).toMillis()
                : 0;
            return ms(b.createdAt) - ms(a.createdAt);
          });
          setter(list);
          saveLocalSnapshot(`nottpay_cached_${colName}_${user.uid}`, list);
          saveLocalSnapshot(`nottpay_cached_last_${colName}`, list);
        };

        const unsub = onValue(
          ref(rtdb, colName),
          (snap) => {
            received = true;
            const rawVal = snap.val();
            if (rawVal && typeof rawVal === 'object') {
              saveOfflineCache(colName, rawVal);
            }
            applyVal(rawVal);
          },
          (error) => {
            console.warn(`${colName} query listener:`, buildDatabaseErrorInfo(error, OperationType.LIST, colName));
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

      userUnsubs.push(subOwned<OrderRecord>('orders', setOrders));
      userUnsubs.push(subOwned<DepositRecord>('deposits', setDeposits));
      userUnsubs.push(subOwned<LedgerRecord>('ledger', setLedger));
      userUnsubs.push(subOwned<SupportTicketRecord>('supportTickets', setSupportTickets));

      // Subscribe to active users summary for P2P Buy & Sell ranking
      const applyP2pUsers = (val: unknown) => {
        const list: P2pUserSummary[] =
          val && typeof val === 'object'
            ? Object.entries(val as Record<string, Omit<UserProfile, 'id'>>)
                .filter(([, u]) => u && typeof u === 'object' && !u.blocked)
                .map(([id, u]) => ({
                  id,
                  name: u.name || `ইউজার ${(u.phone || '').slice(-4) || '0000'}`,
                  phone: u.phone || '',
                  role: u.role,
                  agentStatus: u.agentStatus,
                  shopName: u.shopName,
                  fullAddress: u.fullAddress,
                  blocked: u.blocked,
                  lastActiveAt: u.lastActiveAt,
                  activityCount: u.activityCount,
                  p2pTradesCount: u.p2pTradesCount,
                  p2pBuyOpen: u.p2pBuyOpen,
                  p2pSellOpen: u.p2pSellOpen,
                  p2pRate: u.p2pRate,
                  p2pWalletPackage: u.p2pWalletPackage,
                  p2pRealPrice: u.p2pRealPrice,
                  p2pTotalStock: u.p2pTotalStock,
                  p2pMin: u.p2pMin,
                  p2pMax: u.p2pMax,
                  p2pMethods: u.p2pMethods,
                  p2pAccountType: u.p2pAccountType,
                  p2pPayNumber: u.p2pPayNumber,
                  p2pPaymentAccounts: resolveUserP2pAccounts(u),
                  p2pDeliveryTime: u.p2pDeliveryTime,
                  p2pContactLink: u.p2pContactLink,
                  p2pNote: u.p2pNote,
                  p2pActiveAt: u.p2pActiveAt,
                  createdAt: u.createdAt,
                }))
            : [];
        setP2pUsers(list);
        saveLocalSnapshot('nottpay_cached_p2p_users', list);
      };
      let usersReceived = false;
      const unsubP2pUsers = onValue(
        ref(rtdb, 'users'),
        (snap) => {
          usersReceived = true;
          const rawVal = snap.val();
          if (rawVal && typeof rawVal === 'object') {
            saveOfflineCache('users', rawVal);
          }
          applyP2pUsers(rawVal);
        },
        (error) => {
          console.warn('p2p users listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'users'));
        }
      );
      const usersFbTimer = setTimeout(() => {
        if (usersReceived) return;
        void rtdbReadOnce('users').then((val) => {
          if (!usersReceived) applyP2pUsers(val);
        }).catch(() => {});
      }, 2000);
      userUnsubs.push(() => {
        clearTimeout(usersFbTimer);
        unsubP2pUsers();
      });

      // Subscribe to user's P2P trades (incoming + outgoing)
      const applyP2pTrades = (val: unknown) => {
        const list: P2pTradeRecord[] =
          val && typeof val === 'object'
            ? Object.entries(val as Record<string, Omit<P2pTradeRecord, 'id'>>)
                .filter(
                  ([, item]) =>
                    item &&
                    typeof item === 'object' &&
                    (item.requesterUid === user.uid || item.counterpartyUid === user.uid)
                )
                .map(([id, item]) => ({ id, ...item } as P2pTradeRecord))
            : [];
        list.sort((a, b) => {
          const ms = (v: unknown) =>
            typeof v === 'number'
              ? v
              : v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function'
              ? (v as { toMillis: () => number }).toMillis()
              : 0;
          return ms(b.createdAt) - ms(a.createdAt);
        });
        setP2pTrades(list);
        saveLocalSnapshot(`nottpay_cached_trades_${user.uid}`, list);
        saveLocalSnapshot('nottpay_cached_last_trades', list);
      };
      let tradesReceived = false;
      const unsubP2pTrades = onValue(
        ref(rtdb, 'p2pTrades'),
        (snap) => {
          tradesReceived = true;
          const rawVal = snap.val();
          if (rawVal && typeof rawVal === 'object') {
            saveOfflineCache('p2pTrades', rawVal);
          }
          applyP2pTrades(rawVal);
        },
        (error) => {
          console.warn('p2pTrades listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'p2pTrades'));
        }
      );
      const tradesFbTimer = setTimeout(() => {
        if (tradesReceived) return;
        void rtdbReadOnce('p2pTrades').then((val) => {
          if (!tradesReceived) applyP2pTrades(val);
        }).catch(() => {});
      }, 2000);
      userUnsubs.push(() => {
        clearTimeout(tradesFbTimer);
        unsubP2pTrades();
      });

      // Subscribe to user's P2P Chat Threads
      const applyP2pChats = (val: unknown) => {
        const threads: P2pChatThread[] = [];
        if (val && typeof val === 'object') {
          for (const [chatId, rawThread] of Object.entries(
            val as Record<
              string,
              {
                meta?: {
                  participants?: Record<string, { name?: string; phone?: string; lastReadAt?: number }>;
                  lastMessage?: string;
                  lastSenderUid?: string;
                  lastSenderName?: string;
                  lastMessageAt?: number;
                  tradeId?: string;
                };
                messages?: Record<string, Omit<P2pMessageRecord, 'id'>>;
              }
            >
          )) {
            if (!rawThread || typeof rawThread !== 'object') continue;
            const meta = rawThread.meta;
            const hasAccess =
              Boolean(meta?.participants?.[user.uid]) || chatId.split('_').includes(user.uid);
            if (!hasAccess) continue;

            const msgs = rawThread.messages && typeof rawThread.messages === 'object' ? rawThread.messages : {};
            const unreadCount = Object.values(msgs).filter(
              (m) => m && typeof m === 'object' && m.receiverUid === user.uid && !m.read
            ).length;

            threads.push({
              chatId,
              participants: (meta?.participants || {}) as Record<
                string,
                { name: string; phone: string; lastReadAt?: number }
              >,
              lastMessage: meta?.lastMessage || '',
              lastSenderUid: meta?.lastSenderUid,
              lastSenderName: meta?.lastSenderName,
              lastMessageAt: Number(meta?.lastMessageAt) || 0,
              unreadCount,
              tradeId: meta?.tradeId,
            });
          }
        }
        threads.sort((a, b) => (Number(b.lastMessageAt) || 0) - (Number(a.lastMessageAt) || 0));
        setP2pChats(threads);
        saveLocalSnapshot(`nottpay_cached_chats_${user.uid}`, threads);
        saveLocalSnapshot('nottpay_cached_last_chats', threads);
      };

      let chatsReceived = false;
      const unsubP2pChats = onValue(
        ref(rtdb, 'p2pChats'),
        (snap) => {
          chatsReceived = true;
          const rawVal = snap.val();
          if (rawVal && typeof rawVal === 'object') {
            saveOfflineCache('p2pChats', rawVal);
          }
          applyP2pChats(rawVal);
        },
        (error) => {
          console.warn('p2pChats listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'p2pChats'));
        }
      );
      const chatsFbTimer = setTimeout(() => {
        if (chatsReceived) return;
        void rtdbReadOnce('p2pChats')
          .then((val) => {
            if (!chatsReceived) applyP2pChats(val);
          })
          .catch(() => {});
      }, 2000);
      userUnsubs.push(() => {
        clearTimeout(chatsFbTimer);
        unsubP2pChats();
      });

      // Subscribe to real-time P2P Notifications for this user
      const applyNotifs = (val: unknown) => {
        const list: AppNotification[] =
          val && typeof val === 'object'
            ? Object.entries(val as Record<string, Omit<AppNotification, 'id'>>)
                .filter(([, item]) => item && typeof item === 'object')
                .map(([id, item]) => ({
                  id,
                  ...item,
                  createdAt: Number(item.createdAt) || 0,
                }))
            : [];
        list.sort((a, b) => b.createdAt - a.createdAt);

        if (!notifHydratedRef.current) {
          list.forEach((n) => seenNotifIdsRef.current.add(n.id));
          notifHydratedRef.current = true;
        } else {
          const newlyArrived = list.filter(
            (n) => !n.read && !seenNotifIdsRef.current.has(n.id) && n.fromUid !== user.uid
          );
          newlyArrived.forEach((n) => seenNotifIdsRef.current.add(n.id));
          if (newlyArrived.length > 0) {
            const latest = newlyArrived[0];
            const talkingNow =
              latest.type === 'p2p_message' && activePartnerUidRef.current === latest.fromUid;
            if (!talkingNow) {
              setLiveNotifBanner(latest);
              if (liveBannerTimerRef.current) clearTimeout(liveBannerTimerRef.current);
              liveBannerTimerRef.current = setTimeout(() => {
                setLiveNotifBanner(null);
              }, 7000);
              if (notifSoundRef.current) {
                playNotifChime();
              }
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                Notification.permission === 'granted'
              ) {
                try {
                  new Notification(latest.title, {
                    body: latest.body,
                    tag: latest.id,
                  });
                } catch {
                  // ignore browser notification error inside sandboxed frames
                }
              }
            }
          }
        }
        setP2pNotifications(list);
      };

      let notifsReceived = false;
      const unsubNotifs = onValue(
        ref(rtdb, `notifications/${user.uid}`),
        (snap) => {
          notifsReceived = true;
          const rawVal = snap.val();
          if (rawVal && typeof rawVal === 'object') {
            saveOfflineCache(`notifications/${user.uid}`, rawVal);
          }
          applyNotifs(rawVal);
        },
        (error) => {
          console.warn(
            'notifications listener:',
            buildDatabaseErrorInfo(error, OperationType.LIST, `notifications/${user.uid}`)
          );
        }
      );
      const notifsFbTimer = setTimeout(() => {
        if (notifsReceived) return;
        void rtdbReadOnce(`notifications/${user.uid}`)
          .then((val) => {
            if (!notifsReceived) applyNotifs(val);
          })
          .catch(() => {});
      }, 2000);
      userUnsubs.push(() => {
        clearTimeout(notifsFbTimer);
        unsubNotifs();
      });

      if (!window.location.hash) {
        window.location.hash = initialHashRef.current;
      }
    });

    return () => {
      clearTimeout(authFallbackTimer);
      userUnsubs.forEach((fn) => fn());
      unsubAuth();
    };
  }, [ensureUserDoc]);

  // Keep user's lastActiveAt fresh for P2P active ranking
  const meActivityRef = useRef<{ activityCount: number; exists: boolean }>({
    activityCount: 0,
    exists: false,
  });
  useEffect(() => {
    meActivityRef.current = {
      activityCount: Number(me?.activityCount) || 0,
      exists: Boolean(me && me.id === uid),
    };
  }, [me, uid]);

  useEffect(() => {
    if (!uid) return;
    let sessionBumped = false;

    const pingActive = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const updates: Record<string, unknown> = {
          lastActiveAt: Date.now(),
        };
        if (!sessionBumped && meActivityRef.current.exists) {
          sessionBumped = true;
          updates.activityCount = meActivityRef.current.activityCount + 1;
        }
        await rtdbWriteUpdate(`users/${uid}`, updates);
      } catch {
        // ignore heartbeat failures
      }
    };

    const initialTimer = setTimeout(() => {
      void pingActive();
    }, 1500);
    const interval = setInterval(() => {
      void pingActive();
    }, 45000);
    const onFocus = () => {
      void pingActive();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [uid]);

  // Referral real-time subscription when me.refCode is ready
  useEffect(() => {
    if (!uid || !me?.refCode) return;
    const unsub = onValue(
      ref(rtdb, 'referrals'),
      (snap) => {
        const val = snap.val();
        const list: ReferralRecord[] =
          val && typeof val === 'object'
            ? Object.entries(val as Record<string, Omit<ReferralRecord, 'id'>>)
                .filter(([, item]) => item && typeof item === 'object' && item.refCode === me.refCode)
                .map(([id, item]) => ({ id, ...item } as ReferralRecord))
            : [];
        setRefs(list);
        saveLocalSnapshot('nottpay_cached_last_refs', list);
      },
      (error) => {
        console.warn('referrals listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'referrals'));
      }
    );
    return () => unsub();
  }, [uid, me?.refCode]);

  // Share Feed real-time subscription (when signed in)
  useEffect(() => {
    if (!uid) return;
    let received = false;
    const applyShareFeed = (val: unknown) => {
      const list: ShareFeedItem[] =
        val && typeof val === 'object'
          ? Object.entries(val as Record<string, Omit<ShareFeedItem, 'id'>>)
              .filter(([, item]) => item && typeof item === 'object')
              .map(([id, item]) => ({ id, ...item } as ShareFeedItem))
          : [];
      list.sort((a, b) => {
        const ms = (v: unknown) =>
          typeof v === 'number'
            ? v
            : v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function'
            ? (v as { toMillis: () => number }).toMillis()
            : 0;
        return ms(b.createdAt) - ms(a.createdAt);
      });
      const sliced = list.slice(0, 60);
      setShareFeed(sliced);
      saveLocalSnapshot('nottpay_cached_share_feed', sliced);
    };

    const unsub = onValue(
      ref(rtdb, 'shareFeed'),
      (snap) => {
        received = true;
        const rawVal = snap.val();
        if (rawVal && typeof rawVal === 'object') {
          saveOfflineCache('shareFeed', rawVal);
        }
        applyShareFeed(rawVal);
      },
      (error) => {
        console.warn('shareFeed listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'shareFeed'));
      }
    );

    const fbTimer = setTimeout(() => {
      if (received) return;
      void rtdbReadOnce('shareFeed')
        .then((val) => {
          if (!received) applyShareFeed(val);
        })
        .catch(() => {});
    }, 2000);

    return () => {
      clearTimeout(fbTimer);
      unsub();
    };
  }, [uid]);

  // User Service Gigs & Gig Orders real-time subscriptions
  useEffect(() => {
    if (!uid) return;
    let gigsReceived = false;
    const msOf = (v: unknown) =>
      typeof v === 'number'
        ? v
        : v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function'
        ? (v as { toMillis: () => number }).toMillis()
        : 0;

    const applyGigs = (val: unknown) => {
      const list: UserGig[] =
        val && typeof val === 'object'
          ? Object.entries(val as Record<string, Omit<UserGig, 'id'>>)
              .filter(([, item]) => item && typeof item === 'object' && Boolean(item.title))
              .map(([id, item]) => ({ id, ...item } as UserGig))
          : [];
      list.sort((a, b) => msOf(b.createdAt) - msOf(a.createdAt));
      setUserGigs(list);
      saveLocalSnapshot('nottpay_cached_user_gigs', list);
    };

    const unsubGigs = onValue(
      ref(rtdb, 'userGigs'),
      (snap) => {
        gigsReceived = true;
        const rawVal = snap.val();
        if (rawVal && typeof rawVal === 'object') {
          saveOfflineCache('userGigs', rawVal);
        }
        applyGigs(rawVal);
      },
      (error) => {
        console.warn('userGigs listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'userGigs'));
      }
    );

    const gigsFbTimer = setTimeout(() => {
      if (gigsReceived) return;
      void rtdbReadOnce('userGigs')
        .then((val) => {
          if (!gigsReceived) applyGigs(val);
        })
        .catch(() => {});
    }, 2000);

    let gigOrdersReceived = false;
    const applyGigOrders = (val: unknown) => {
      const list: GigOrder[] =
        val && typeof val === 'object'
          ? Object.entries(val as Record<string, Omit<GigOrder, 'id'>>)
              .filter(
                ([, item]) =>
                  item &&
                  typeof item === 'object' &&
                  (item.buyerUid === uid || item.sellerUid === uid)
              )
              .map(([id, item]) => ({ id, ...item } as GigOrder))
          : [];
      list.sort((a, b) => msOf(b.createdAt) - msOf(a.createdAt));
      setGigOrders(list);
      saveLocalSnapshot(`nottpay_cached_gig_orders_${uid}`, list);
      saveLocalSnapshot('nottpay_cached_last_gig_orders', list);
    };

    const unsubGigOrders = onValue(
      ref(rtdb, 'gigOrders'),
      (snap) => {
        gigOrdersReceived = true;
        const rawVal = snap.val();
        if (rawVal && typeof rawVal === 'object') {
          saveOfflineCache('gigOrders', rawVal);
        }
        applyGigOrders(rawVal);
      },
      (error) => {
        console.warn('gigOrders listener:', buildDatabaseErrorInfo(error, OperationType.LIST, 'gigOrders'));
      }
    );

    const gigOrdersFbTimer = setTimeout(() => {
      if (gigOrdersReceived) return;
      void rtdbReadOnce('gigOrders')
        .then((val) => {
          if (!gigOrdersReceived) applyGigOrders(val);
        })
        .catch(() => {});
    }, 2000);

    return () => {
      clearTimeout(gigsFbTimer);
      clearTimeout(gigOrdersFbTimer);
      unsubGigs();
      unsubGigOrders();
    };
  }, [uid]);

  const postToShareFeed = useCallback(
    async (payload?: { message?: string; channel?: string; silent?: boolean }): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      const postKey = push(ref(rtdb, 'shareFeed')).key;
      if (!postKey) return false;
      const cleanChannel = (payload?.channel || 'feed').trim().slice(0, 30);
      const refBonusAmt = Number(cRef.current('refSignupBonus')) || 100000;
      const defaultMsg = tr(
        `NOTTPAY-তে আমার রেফার কোড (${me.refCode}) দিয়ে একাউন্ট খুললেই পাবেন ${formatTk(refBonusAmt)} বোনাস!`,
        `Activate your NOTTPAY account with my referral code (${me.refCode}) and get ${formatTk(refBonusAmt)} bonus!`
      );
      const cleanMessage = (payload?.message || defaultMsg).trim().slice(0, 320);
      if (!cleanMessage) return false;

      const optimisticItem: ShareFeedItem = {
        id: postKey,
        uid,
        userName: me.name || `User ${(me.phone || '').slice(-4)}`,
        refCode: me.refCode || '',
        message: cleanMessage,
        channel: cleanChannel,
        createdAt: Date.now(),
      };

      setShareFeed((prev) => {
        const next = [optimisticItem, ...prev.filter((item) => item.id !== postKey)].slice(0, 60);
        saveLocalSnapshot('nottpay_cached_share_feed', next);
        return next;
      });

      try {
        await rtdbWriteUpdate('', {
          [`shareFeed/${postKey}`]: {
            uid,
            userName: me.name || `User ${(me.phone || '').slice(-4)}`,
            refCode: me.refCode || '',
            message: cleanMessage,
            channel: cleanChannel,
            createdAt: serverTimestamp(),
          },
          [`users/${uid}/lastActiveAt`]: Date.now(),
        });
        if (!payload?.silent) {
          toast(tr('শেয়ার ফিডে পোস্ট হয়েছে!', 'Posted to Share Feed!'), 'ok');
        }
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('পোস্ট ব্যর্থ: ', 'Post failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const deleteShareFeedPost = useCallback(
    async (postId: string): Promise<boolean> => {
      if (!uid || !postId) return false;
      setShareFeed((prev) => {
        const next = prev.filter((item) => item.id !== postId);
        saveLocalSnapshot('nottpay_cached_share_feed', next);
        return next;
      });
      try {
        await rtdbWriteRemove(`shareFeed/${postId}`);
        toast(tr('পোস্ট মুছে ফেলা হয়েছে', 'Post deleted'), 'ok');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('মুছতে ব্যর্থ: ', 'Delete failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, toast, tr]
  );

  const placeOrder = useCallback(
    async (payload: PlaceOrderPayload): Promise<string | null> => {
      if (!me || !uid) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return null;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return null;
      }
      const amount = Number(payload.amount);
      const fee = Number(payload.fee || 0);
      const total = amount + fee;
      if (!(total > 0)) {
        toast(tr('সঠিক পরিমাণ দিন', 'Enter a valid amount'), 'err');
        return null;
      }
      if ((me.balance || 0) + (me.bonus || 0) < total) {
        toast(tr('ব্যালেন্স যথেষ্ট নয়। আগে অ্যাড মানি করুন।', 'Insufficient balance. Please add money first.'), 'err');
        return null;
      }

      const useBonus = Math.min(me.bonus || 0, total);
      const useMain = total - useBonus;
      const orderRef = push(ref(rtdb, 'orders'));
      const orderId = orderRef.key;
      if (!orderId) {
        toast(tr('অর্ডার আইডি তৈরি করা যায়নি', 'Could not create order ID'), 'err');
        return null;
      }

      const orderDoc: Record<string, unknown> = {
        uid,
        status: 'pending',
        amount,
        fee,
        total,
        paidBonus: useBonus,
        paidMain: useMain,
        createdAt: serverTimestamp(),
        type: String(payload.data.type).slice(0, 40),
        title: String(payload.data.title).slice(0, 140),
      };
      if (payload.data.operator) orderDoc.operator = String(payload.data.operator).slice(0, 60);
      if (payload.data.number) orderDoc.number = String(payload.data.number).slice(0, 60);
      if (payload.data.offerId) orderDoc.offerId = String(payload.data.offerId).slice(0, 128);
      if (payload.data.sub) orderDoc.sub = String(payload.data.sub).slice(0, 40);
      if (payload.data.method) orderDoc.method = String(payload.data.method).slice(0, 40);
      if (payload.data.note) orderDoc.note = String(payload.data.note).slice(0, 200);
      if (payload.data.agentCommission && Number(payload.data.agentCommission) > 0) {
        orderDoc.agentCommission = Number(payload.data.agentCommission);
      }
      if (payload.data.buyerRole) orderDoc.buyerRole = String(payload.data.buyerRole).slice(0, 20);

      // Optimistic local state update so user sees order instantly even if offline
      const newOrder: OrderRecord = {
        id: orderId,
        uid,
        status: 'pending',
        amount,
        fee,
        total,
        paidBonus: useBonus,
        paidMain: useMain,
        createdAt: Date.now(),
        type: String(payload.data.type).slice(0, 40),
        title: String(payload.data.title).slice(0, 140),
        operator: payload.data.operator,
        number: payload.data.number,
        offerId: payload.data.offerId,
        sub: payload.data.sub,
        method: payload.data.method,
        note: payload.data.note,
        agentCommission: payload.data.agentCommission,
        buyerRole: payload.data.buyerRole,
      };

      setOrders((prev) => {
        const next = [newOrder, ...prev.filter((o) => o.id !== orderId)];
        saveLocalSnapshot(`nottpay_cached_orders_${uid}`, next);
        saveLocalSnapshot('nottpay_cached_last_orders', next);
        return next;
      });

      setMe((prev) => {
        if (!prev) return prev;
        const nextMe = {
          ...prev,
          balance: Math.max(0, (prev.balance || 0) - useMain),
          bonus: Math.max(0, (prev.bonus || 0) - useBonus),
          lastTx: orderId,
        };
        saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
        saveLocalSnapshot('nottpay_cached_last_me', nextMe);
        return nextMe;
      });

      if (!isFirebaseConnectedNow()) {
        toast(
          tr(
            'অফলাইন মোড: অর্ডার সংরক্ষিত হয়েছে! ইন্টারনেট কানেকশন পাওয়া মাত্র সিঙ্ক হবে।',
            'Offline mode: Order saved locally! Will sync when reconnected.'
          ),
          'ok'
        );
      }

      try {
        await rtdbWriteUpdate('', {
          [`orders/${orderId}`]: orderDoc,
          [`users/${uid}/balance`]: (me.balance || 0) - useMain,
          [`users/${uid}/bonus`]: (me.bonus || 0) - useBonus,
          [`users/${uid}/lastTx`]: orderId,
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(me.activityCount) || 0) + 1,
        });
        return orderId;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn('placeOrder error:', buildDatabaseErrorInfo(error, OperationType.WRITE, `orders/${orderId}`));
        toast(
          /permission|denied/i.test(msg)
            ? tr('ডাটাবেস অনুমতি নেই, আবার চেষ্টা করুন', 'Database permission denied, please try again')
            : tr('ব্যর্থ হয়েছে: ', 'Failed: ') + msg,
          'err'
        );
        return null;
      }
    },
    [me, uid, toast, tr]
  );

  const lookupUserByPhone = useCallback(async (rawPhone: string): Promise<RecipientLookup | null> => {
    const clean = normalizePhoneId(rawPhone);
    if (!isValidGlobalPhone(clean)) return null;
    try {
      const usersObj = await rtdbReadOnce<Record<string, Omit<UserProfile, 'id'>>>('users');
      if (!usersObj || typeof usersObj !== 'object') return null;
      for (const [id, u] of Object.entries(usersObj)) {
        if (!u || typeof u !== 'object') continue;
        const uPhone = normalizePhoneId(String(u.phone || ''));
        if (uPhone === clean) {
          return {
            id,
            name: u.name || `User ${clean.slice(-4)}`,
            phone: clean,
            blocked: Boolean(u.blocked),
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const transferToUser = useCallback(
    async (payload: {
      recipientPhone: string;
      amount: number;
      note?: string;
      txType?: 'sendmoney' | 'cashout';
    }): Promise<{ orderId: string; recipientName: string } | null> => {
      if (!me || !uid) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return null;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return null;
      }
      const cleanPhone = normalizePhoneId(payload.recipientPhone);
      const amount = Number(payload.amount);
      const txType = payload.txType === 'cashout' ? 'cashout' : 'sendmoney';
      if (!isValidGlobalPhone(cleanPhone)) {
        toast(tr('সঠিক মোবাইল নম্বর দিন (৭-১৫ সংখ্যা)', 'Enter a valid mobile/account number (7–15 digits)'), 'err');
        return null;
      }
      if (!(amount > 0)) {
        toast(tr('সঠিক পরিমাণ দিন', 'Enter a valid amount'), 'err');
        return null;
      }

      try {
        const usersObj = await rtdbReadOnce<Record<string, Omit<UserProfile, 'id'>>>('users');
        if (!usersObj || typeof usersObj !== 'object') {
          toast(tr('প্রাপক খুঁজে পাওয়া যায়নি', 'Recipient not found'), 'err');
          return null;
        }

        const freshSender = usersObj[uid];
        if (!freshSender) {
          toast(tr('আপনার অ্যাকাউন্ট তথ্য লোড হয়নি', 'Account data not loaded'), 'err');
          return null;
        }
        if (freshSender.blocked) {
          toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
          return null;
        }

        let recipientId = '';
        let recipientData: Omit<UserProfile, 'id'> | null = null;
        for (const [id, u] of Object.entries(usersObj)) {
          if (!u || typeof u !== 'object') continue;
          const uPhone = normalizePhoneId(String(u.phone || ''));
          if (uPhone === cleanPhone) {
            recipientId = id;
            recipientData = u;
            break;
          }
        }

        if (!recipientId || !recipientData) {
          toast(tr('এই নম্বরে কোনো নিবন্ধিত অ্যাকাউন্ট পাওয়া যায়নি', 'No registered account found for this number'), 'err');
          return null;
        }
        if (recipientId === uid) {
          toast(tr('নিজের নম্বরে সেন্ড মানি করা যাবে না', 'You cannot transfer to your own account'), 'err');
          return null;
        }
        if (recipientData.blocked) {
          toast(tr('প্রাপকের অ্যাকাউন্টটি ব্লক করা আছে', 'Recipient account is blocked'), 'err');
          return null;
        }

        const senderBal = Number(freshSender.balance) || 0;
        const senderBonus = Number(freshSender.bonus) || 0;
        if (senderBal + senderBonus < amount) {
          toast(tr('ব্যালেন্স যথেষ্ট নয়। আগে অ্যাড মানি করুন।', 'Insufficient balance. Please add money first.'), 'err');
          return null;
        }

        const useBonus = Math.min(senderBonus, amount);
        const useMain = amount - useBonus;
        const orderId = push(ref(rtdb, 'orders')).key;
        const ledgerId = push(ref(rtdb, 'ledger')).key;
        if (!orderId || !ledgerId) {
          toast(tr('ট্রানজ্যাকশন আইডি তৈরি করা যায়নি', 'Could not create transaction ID'), 'err');
          return null;
        }

        const recipientName = recipientData.name || `User ${cleanPhone.slice(-4)}`;
        const senderName = freshSender.name || me.name || `User ${(freshSender.phone || '').slice(-4)}`;
        const cleanNote = payload.note ? String(payload.note).trim().slice(0, 120) : '';

        // Optimistic state update
        const newOrder: OrderRecord = {
          id: orderId,
          uid,
          type: txType,
          method: 'wallet',
          title:
            txType === 'cashout'
              ? tr(`ক্যাশ আউট (${recipientName})`, `Cash Out (${recipientName})`)
              : tr(`সেন্ড মানি (${recipientName})`, `Send Money (${recipientName})`),
          number: cleanPhone,
          recipientUid: recipientId,
          recipientName,
          amount,
          fee: 0,
          total: amount,
          paidBonus: useBonus,
          paidMain: useMain,
          note: cleanNote || undefined,
          status: 'done',
          createdAt: Date.now(),
        };

        setOrders((prev) => {
          const next = [newOrder, ...prev.filter((o) => o.id !== orderId)];
          saveLocalSnapshot(`nottpay_cached_orders_${uid}`, next);
          saveLocalSnapshot('nottpay_cached_last_orders', next);
          return next;
        });

        setMe((prev) => {
          if (!prev) return prev;
          const nextMe = {
            ...prev,
            balance: Math.max(0, (prev.balance || 0) - useMain),
            bonus: Math.max(0, (prev.bonus || 0) - useBonus),
            lastTx: orderId,
          };
          saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
          saveLocalSnapshot('nottpay_cached_last_me', nextMe);
          return nextMe;
        });

        const updates: Record<string, unknown> = {
          [`orders/${orderId}`]: {
            uid,
            type: txType,
            method: 'wallet',
            title:
              txType === 'cashout'
                ? tr(`ক্যাশ আউট (${recipientName})`, `Cash Out (${recipientName})`)
                : tr(`সেন্ড মানি (${recipientName})`, `Send Money (${recipientName})`),
            number: cleanPhone,
            recipientUid: recipientId,
            recipientName,
            amount,
            fee: 0,
            total: amount,
            paidBonus: useBonus,
            paidMain: useMain,
            note: cleanNote || undefined,
            status: 'done',
            createdAt: serverTimestamp(),
          },
          [`users/${uid}/balance`]: senderBal - useMain,
          [`users/${uid}/bonus`]: senderBonus - useBonus,
          [`users/${uid}/lastTx`]: orderId,
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(freshSender.activityCount) || 0) + 1,
          [`users/${recipientId}/balance`]: (Number(recipientData.balance) || 0) + amount,
          [`ledger/${ledgerId}`]: {
            uid: recipientId,
            type: 'transfer_in',
            amount,
            note:
              txType === 'cashout'
                ? tr(
                    `ক্যাশ আউট প্রাপ্তি: ${senderName} (${freshSender.phone || me.phone})`,
                    `Cash Out received from ${senderName} (${freshSender.phone || me.phone})`
                  )
                : tr(
                    `ওয়ালেট প্রাপ্তি: ${senderName} (${freshSender.phone || me.phone})`,
                    `Received from ${senderName} (${freshSender.phone || me.phone})`
                  ),
            createdAt: serverTimestamp(),
          },
        };

        await rtdbWriteUpdate('', updates);
        return { orderId, recipientName };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn('transferToUser error:', buildDatabaseErrorInfo(error, OperationType.WRITE, 'orders'));
        toast(
          /permission|denied/i.test(msg)
            ? tr('ডাটাবেস অনুমতি নেই, আবার চেষ্টা করুন', 'Database permission denied, please try again')
            : tr('লেনদেন ব্যর্থ হয়েছে: ', 'Transfer failed: ') + msg,
          'err'
        );
        return null;
      }
    },
    [me, uid, toast, tr]
  );

  const submitDeposit = useCallback(
    async (payload: {
      amount: number;
      method: string;
      from: string;
      trxId: string;
      isAgentPurchase?: boolean;
      note?: string;
    }): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      const depRef = push(ref(rtdb, 'deposits'));
      const depId = depRef.key;
      if (!depId) return false;

      // Optimistic state update
      const newDep: DepositRecord = {
        id: depId,
        uid,
        amount: Number(payload.amount),
        method: String(payload.method).slice(0, 40),
        from: String(payload.from).trim().slice(0, 60),
        trxId: String(payload.trxId).trim().toUpperCase().slice(0, 60),
        isAgentPurchase: Boolean(payload.isAgentPurchase),
        note: payload.note ? String(payload.note).trim().slice(0, 200) : undefined,
        status: 'pending',
        createdAt: Date.now(),
      };
      setDeposits((prev) => {
        const next = [newDep, ...prev.filter((d) => d.id !== depId)];
        saveLocalSnapshot(`nottpay_cached_deposits_${uid}`, next);
        saveLocalSnapshot('nottpay_cached_last_deposits', next);
        return next;
      });

      if (!isFirebaseConnectedNow()) {
        toast(
          tr(
            'অফলাইন মোড: ডিপোজিট সংরক্ষিত হয়েছে! ইন্টারনেট কানেকশন পাওয়া মাত্র সিঙ্ক হবে।',
            'Offline mode: Deposit saved locally! Will sync when reconnected.'
          ),
          'ok'
        );
      }

      try {
        await rtdbWriteUpdate('', {
          [`deposits/${depId}`]: {
            uid,
            amount: Number(payload.amount),
            method: String(payload.method).slice(0, 40),
            from: String(payload.from).trim().slice(0, 60),
            trxId: String(payload.trxId).trim().toUpperCase().slice(0, 60),
            isAgentPurchase: Boolean(payload.isAgentPurchase),
            note: payload.note ? String(payload.note).trim().slice(0, 200) : undefined,
            status: 'pending',
            createdAt: serverTimestamp(),
          },
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(me.activityCount) || 0) + 1,
        });
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn('submitDeposit error:', buildDatabaseErrorInfo(error, OperationType.CREATE, `deposits/${depId}`));
        toast(
          /permission|denied/i.test(msg)
            ? tr('ডাটাবেস অনুমতি নেই, আবার চেষ্টা করুন', 'Database permission denied, please try again')
            : tr('ব্যর্থ হয়েছে: ', 'Failed: ') + msg,
          'err'
        );
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const updateP2pListing = useCallback(
    async (payload: {
      p2pBuyOpen: boolean;
      p2pSellOpen: boolean;
      p2pRate: number;
      p2pWalletPackage?: number;
      p2pRealPrice?: number;
      p2pTotalStock?: number;
      p2pMin: number;
      p2pMax: number;
      p2pMethods: string[];
      p2pAccountType?: string;
      p2pPayNumber: string;
      p2pPaymentAccounts?: P2pPaymentAccount[];
      p2pDeliveryTime?: string;
      p2pContactLink?: string;
      p2pNote: string;
    }): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      const isActivating = Boolean(payload.p2pBuyOpen || payload.p2pSellOpen);
      const customAccounts = normalizeP2pPaymentAccounts(payload.p2pPaymentAccounts);

      let finalAccounts = customAccounts;
      if (finalAccounts.length === 0) {
        const cleanMethodsFallback =
          payload.p2pMethods && payload.p2pMethods.length > 0
            ? payload.p2pMethods.slice(0, 3)
            : ['PayPal'];
        const cleanPayNumFallback = (payload.p2pPayNumber || '').trim().slice(0, 60);
        if (
          isActivating &&
          !cleanMethodsFallback.every((m) => isCashPaymentMethodName(m)) &&
          cleanPayNumFallback.length < 3
        ) {
          toast(
            tr(
              'অন্তত ১টি পেমেন্ট সিস্টেম ও সঠিক নম্বর/অ্যাকাউন্ট দিন',
              'Add at least 1 payment method with valid account/number'
            ),
            'err'
          );
          return false;
        }
        finalAccounts = cleanMethodsFallback.map((m, i) => ({
          id: `pay_${i + 1}`,
          method: m,
          accountType: (payload.p2pAccountType || 'Personal').trim().slice(0, 30),
          accountNumber: isCashPaymentMethodName(m) ? m : cleanPayNumFallback || me.phone,
        }));
      }

      const cleanMethods = Array.from(new Set(finalAccounts.map((a) => a.method))).slice(0, 3);
      const primaryAccount = finalAccounts[0];
      const cleanPayNum = primaryAccount?.accountNumber || (payload.p2pPayNumber || '').trim() || me.phone;
      const cleanAccType =
        primaryAccount?.accountType || (payload.p2pAccountType || 'Personal').trim().slice(0, 30);

      const p2pMin = Math.max(10, Number(payload.p2pMin) || 100);
      const p2pMax = Math.max(p2pMin, Number(payload.p2pMax) || 10000);
      const p2pWalletPackage = Math.max(10, Number(payload.p2pWalletPackage) || 1000);
      const p2pRealPrice = Math.max(1, Number(payload.p2pRealPrice) || Number(payload.p2pRate) || 1000);
      const p2pRate = Math.max(
        1,
        Math.round((p2pRealPrice / p2pWalletPackage) * 1000) || Number(payload.p2pRate) || 1000
      );
      const p2pTotalStock = Math.max(p2pMin, Number(payload.p2pTotalStock) || p2pMax);

      try {
        const now = Date.now();
        const listingFields = {
          p2pBuyOpen: Boolean(payload.p2pBuyOpen),
          p2pSellOpen: Boolean(payload.p2pSellOpen),
          p2pRate,
          p2pWalletPackage,
          p2pRealPrice,
          p2pTotalStock,
          p2pMin,
          p2pMax,
          p2pMethods: cleanMethods,
          p2pAccountType: cleanAccType,
          p2pPayNumber: cleanPayNum,
          p2pPaymentAccounts: finalAccounts,
          p2pDeliveryTime: (payload.p2pDeliveryTime || tr('৫-১০ মিনিট', '5-10 min')).trim().slice(0, 40),
          p2pContactLink: (payload.p2pContactLink || '').trim().slice(0, 80),
          p2pNote: payload.p2pNote.trim().slice(0, 220),
          p2pActiveAt: isActivating ? now : me.p2pActiveAt || now,
          lastActiveAt: now,
          activityCount: (Number(me.activityCount) || 0) + 1,
        };
        setMe((prev) => {
          if (!prev) return prev;
          const nextMe = { ...prev, ...listingFields };
          saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
          saveLocalSnapshot('nottpay_cached_last_me', nextMe);
          return nextMe;
        });
        await rtdbWriteUpdate(`users/${uid}`, listingFields);
        toast(
          isActivating
            ? tr('আপনার P2P বোর্ড ও পেমেন্ট সিস্টেম সফলভাবে অ্যাক্টিভ হয়েছে!', 'Your P2P Seller Board & payment methods are now active!')
            : tr('আপনার P2P বোর্ড বন্ধ করা হয়েছে', 'Your P2P Board has been turned off'),
          'ok'
        );
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('আপডেট ব্যর্থ: ', 'Update failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const saveP2pPaymentAccounts = useCallback(
    async (accounts: P2pPaymentAccount[]): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      const cleaned = normalizeP2pPaymentAccounts(accounts);
      if (cleaned.length === 0) {
        toast(
          tr(
            'অন্তত ১টি পেমেন্ট সিস্টেমের নাম ও নম্বর/অ্যাকাউন্ট দিন',
            'Enter at least 1 payment method name and account/number'
          ),
          'err'
        );
        return false;
      }
      const cleanMethods = Array.from(new Set(cleaned.map((a) => a.method))).slice(0, 3);
      const primary = cleaned[0];
      try {
        const now = Date.now();
        const accountFields = {
          p2pPaymentAccounts: cleaned,
          p2pMethods: cleanMethods,
          p2pAccountType: primary.accountType || 'Personal',
          p2pPayNumber: primary.accountNumber || me.phone,
          lastActiveAt: now,
          activityCount: (Number(me.activityCount) || 0) + 1,
        };
        setMe((prev) => {
          if (!prev) return prev;
          const nextMe = { ...prev, ...accountFields };
          saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
          saveLocalSnapshot('nottpay_cached_last_me', nextMe);
          return nextMe;
        });
        await rtdbWriteUpdate(`users/${uid}`, accountFields);
        toast(
          tr(
            `আপনার ${cleaned.length}টি পেমেন্ট সিস্টেম সেভ হয়েছে`,
            `Saved ${cleaned.length} P2P payment method(s)`
          ),
          'ok'
        );
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('সেভ ব্যর্থ: ', 'Save failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const createP2pTrade = useCallback(
    async (payload: {
      side: 'buy' | 'sell';
      counterpartyUid: string;
      amount: number;
      realAmount?: number;
      payMethod: string;
      payNumber?: string;
      trxId?: string;
      note?: string;
      instantSend?: boolean;
    }): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      const amount = Number(payload.amount);
      if (!(amount > 0)) {
        toast(tr('সঠিক পরিমাণ দিন', 'Enter a valid amount'), 'err');
        return false;
      }
      if (payload.counterpartyUid === uid) {
        toast(tr('নিজের সাথে P2P লেনদেন করা যাবে না', 'You cannot trade P2P with yourself'), 'err');
        return false;
      }

      try {
        const usersObj = await rtdbReadOnce<Record<string, Omit<UserProfile, 'id'>>>('users');
        if (!usersObj) {
          toast(tr('ইউজার তথ্য পাওয়া যায়নি', 'User data not found'), 'err');
          return false;
        }
        const freshMe = usersObj[uid];
        const counterparty = usersObj[payload.counterpartyUid];
        if (!freshMe || !counterparty) {
          toast(tr('নির্বাচিত ইউজার পাওয়া যায়নি', 'Selected user not found'), 'err');
          return false;
        }
        if (counterparty.blocked) {
          toast(tr('এই ইউজারটি ব্লক করা আছে', 'This user is blocked'), 'err');
          return false;
        }

        const tradeId = push(ref(rtdb, 'p2pTrades')).key;
        if (!tradeId) return false;

        const cleanMethod = String(payload.payMethod || 'PayPal').slice(0, 40);
        const cleanPayNum = String(payload.payNumber || '').trim().slice(0, 60);
        const cleanTrx = String(payload.trxId || '').trim().toUpperCase().slice(0, 60);
        const cleanNote = String(payload.note || '').trim().slice(0, 160);
        const cpRate = Math.max(1, Number(counterparty.p2pRate) || 1000);
        const realAmount =
          payload.realAmount && Number(payload.realAmount) > 0
            ? Number(Number(payload.realAmount).toFixed(2))
            : Number(((amount * cpRate) / 1000).toFixed(2));
        const myName = freshMe.name || me.name;
        const cpName = counterparty.name || `User ${(counterparty.phone || '').slice(-4)}`;

        const tradeNotifId = push(ref(rtdb, `notifications/${payload.counterpartyUid}`)).key;
        const chatId = buildP2pChatId(uid, payload.counterpartyUid);

        if (payload.side === 'sell' && payload.instantSend) {
          const myBal = Number(freshMe.balance) || 0;
          const myBonus = Number(freshMe.bonus) || 0;
          if (myBal + myBonus < amount) {
            toast(tr('আপনার ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই', 'Insufficient wallet balance'), 'err');
            return false;
          }
          const useBonus = Math.min(myBonus, amount);
          const useMain = amount - useBonus;
          const orderId = push(ref(rtdb, 'orders')).key;
          const ledgerId = push(ref(rtdb, 'ledger')).key;
          if (!orderId || !ledgerId) return false;

          const multiUpdates: Record<string, unknown> = {
            [`p2pTrades/${tradeId}`]: {
              side: 'sell',
              requesterUid: uid,
              requesterName: myName,
              requesterPhone: freshMe.phone || me.phone,
              counterpartyUid: payload.counterpartyUid,
              counterpartyName: cpName,
              counterpartyPhone: counterparty.phone || '',
              amount,
              realAmount,
              payMethod: cleanMethod,
              payNumber: cleanPayNum || undefined,
              trxId: cleanTrx || undefined,
              note: cleanNote || undefined,
              status: 'done',
              createdAt: serverTimestamp(),
            },
            [`orders/${orderId}`]: {
              uid,
              type: 'p2p_sell',
              method: cleanMethod,
              title: `P2P Sell (${cpName})`,
              number: counterparty.phone || '',
              recipientUid: payload.counterpartyUid,
              recipientName: cpName,
              amount,
              fee: 0,
              total: amount,
              paidBonus: useBonus,
              paidMain: useMain,
              note: cleanNote || undefined,
              status: 'done',
              createdAt: serverTimestamp(),
            },
            [`ledger/${ledgerId}`]: {
              uid: payload.counterpartyUid,
              type: 'transfer_in',
              amount,
              note: `P2P Buy received from ${myName} (${freshMe.phone || me.phone})`,
              createdAt: serverTimestamp(),
            },
            [`users/${uid}/balance`]: myBal - useMain,
            [`users/${uid}/bonus`]: myBonus - useBonus,
            [`users/${uid}/lastTx`]: orderId,
            [`users/${uid}/lastActiveAt`]: Date.now(),
            [`users/${uid}/activityCount`]: (Number(freshMe.activityCount) || 0) + 2,
            [`users/${uid}/p2pTradesCount`]: (Number(freshMe.p2pTradesCount) || 0) + 1,
            [`users/${payload.counterpartyUid}/balance`]: (Number(counterparty.balance) || 0) + amount,
            [`users/${payload.counterpartyUid}/activityCount`]: (Number(counterparty.activityCount) || 0) + 1,
            [`users/${payload.counterpartyUid}/p2pTradesCount`]: (Number(counterparty.p2pTradesCount) || 0) + 1,
          };
          if (tradeNotifId) {
            multiUpdates[`notifications/${payload.counterpartyUid}/${tradeNotifId}`] = {
              type: 'p2p_trade',
              title: tr('নতুন P2P ব্যালেন্স প্রাপ্তি', 'New P2P Balance Received'),
              body: tr(`${myName} আপনাকে ৳${amount} P2P সেল করেছেন।`, `${myName} sent you ৳${amount} via P2P.`),
              chatId,
              tradeId,
              fromUid: uid,
              fromName: myName,
              fromPhone: freshMe.phone || me.phone,
              read: false,
              createdAt: Date.now(),
            };
          }
          await rtdbWriteUpdate('', multiUpdates);
          toast(
            tr(
              `${cpName}-এর কাছে ${amount} টাকা P2P সেল সম্পন্ন হয়েছে`,
              `Sold ৳${amount} to ${cpName} via P2P`
            ),
            'ok'
          );
          return true;
        }

        const pendingUpdates: Record<string, unknown> = {
          [`p2pTrades/${tradeId}`]: {
            side: payload.side,
            requesterUid: uid,
            requesterName: myName,
            requesterPhone: freshMe.phone || me.phone,
            counterpartyUid: payload.counterpartyUid,
            counterpartyName: cpName,
            counterpartyPhone: counterparty.phone || '',
            amount,
            realAmount,
            payMethod: cleanMethod,
            payNumber: cleanPayNum || undefined,
            trxId: cleanTrx || undefined,
            note: cleanNote || undefined,
            status: 'pending',
            createdAt: serverTimestamp(),
          },
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(freshMe.activityCount) || 0) + 1,
        };
        if (tradeNotifId) {
          pendingUpdates[`notifications/${payload.counterpartyUid}/${tradeNotifId}`] = {
            type: 'p2p_trade',
            title:
              payload.side === 'buy'
                ? tr('নতুন P2P বাই রিকোয়েস্ট', 'New P2P Buy Request')
                : tr('নতুন P2P সেল রিকোয়েস্ট', 'New P2P Sell Request'),
            body: tr(
              `${myName} ৳${amount} ওয়ালেট (${cleanMethod}) ডিল পাঠিয়েছেন।`,
              `${myName} sent a ৳${amount} (${cleanMethod}) P2P order.`
            ),
            chatId,
            tradeId,
            fromUid: uid,
            fromName: myName,
            fromPhone: freshMe.phone || me.phone,
            read: false,
            createdAt: Date.now(),
          };
        }
        await rtdbWriteUpdate('', pendingUpdates);

        toast(
          payload.side === 'buy'
            ? tr(`${cpName}-কে P2P বাই রিকোয়েস্ট পাঠানো হয়েছে`, `P2P Buy request sent to ${cpName}`)
            : tr(`${cpName}-কে P2P সেল রিকোয়েস্ট পাঠানো হয়েছে`, `P2P Sell request sent to ${cpName}`),
          'ok'
        );
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('P2P লেনদেন ব্যর্থ: ', 'P2P trade failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const resolveP2pTrade = useCallback(
    async (tradeId: string, action: 'accept' | 'reject'): Promise<boolean> => {
      if (!uid || !me) return false;
      try {
        const trade = await rtdbReadOnce<Omit<P2pTradeRecord, 'id'>>(`p2pTrades/${tradeId}`);
        if (!trade || trade.status !== 'pending') {
          toast(tr('এই রিকোয়েস্টটি ইতিমধ্যে প্রক্রিয়াজাত হয়েছে', 'This request was already processed'), 'err');
          return false;
        }

        if (action === 'reject') {
          const otherUid = trade.requesterUid === uid ? trade.counterpartyUid : trade.requesterUid;
          const rejNotifId = push(ref(rtdb, `notifications/${otherUid}`)).key;
          const rejUpdates: Record<string, unknown> = {
            [`p2pTrades/${tradeId}/status`]: 'rejected',
            [`users/${uid}/lastActiveAt`]: Date.now(),
          };
          if (rejNotifId) {
            rejUpdates[`notifications/${otherUid}/${rejNotifId}`] = {
              type: 'p2p_trade',
              title: tr('P2P ডিল বাতিল হয়েছে', 'P2P Trade Rejected'),
              body: tr(
                `${me.name || 'ব্যবহারকারী'} ৳${trade.amount} P2P ডিলটি বাতিল করেছেন।`,
                `${me.name || 'User'} rejected the ৳${trade.amount} P2P order.`
              ),
              chatId: buildP2pChatId(uid, otherUid),
              tradeId,
              fromUid: uid,
              fromName: me.name || 'User',
              fromPhone: me.phone || '',
              read: false,
              createdAt: Date.now(),
            };
          }
          await rtdbWriteUpdate('', rejUpdates);
          toast(tr('P2P রিকোয়েস্ট বাতিল করা হয়েছে', 'P2P request rejected'), 'ok');
          return true;
        }

        const sellerUid = trade.side === 'buy' ? trade.counterpartyUid : trade.requesterUid;
        const buyerUid = trade.side === 'buy' ? trade.requesterUid : trade.counterpartyUid;

        if (uid !== sellerUid) {
          toast(tr('শুধুমাত্র ব্যালেন্স বিক্রেতা একসেপ্ট/রিলিজ করতে পারবেন', 'Only the wallet seller can release funds'), 'err');
          return false;
        }

        const usersObj = await rtdbReadOnce<Record<string, Omit<UserProfile, 'id'>>>('users');
        if (!usersObj) return false;
        const seller = usersObj[sellerUid];
        const buyer = usersObj[buyerUid];
        if (!seller || !buyer) {
          toast(tr('ইউজার তথ্য পাওয়া যায়নি', 'User data not found'), 'err');
          return false;
        }

        const amount = Number(trade.amount) || 0;
        const sellerBal = Number(seller.balance) || 0;
        const sellerBonus = Number(seller.bonus) || 0;
        if (sellerBal + sellerBonus < amount) {
          toast(tr('আপনার ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই', 'Insufficient wallet balance'), 'err');
          return false;
        }

        const useBonus = Math.min(sellerBonus, amount);
        const useMain = amount - useBonus;
        const orderId = push(ref(rtdb, 'orders')).key;
        const ledgerId = push(ref(rtdb, 'ledger')).key;
        const doneNotifId = push(ref(rtdb, `notifications/${buyerUid}`)).key;
        if (!orderId || !ledgerId) return false;

        const acceptUpdates: Record<string, unknown> = {
          [`p2pTrades/${tradeId}/status`]: 'done',
          [`orders/${orderId}`]: {
            uid: sellerUid,
            type: 'p2p_sell',
            method: trade.payMethod || 'P2P',
            title: `P2P Delivery (${buyer.name || trade.requesterName})`,
            number: buyer.phone || '',
            recipientUid: buyerUid,
            recipientName: buyer.name || '',
            amount,
            fee: 0,
            total: amount,
            paidBonus: useBonus,
            paidMain: useMain,
            status: 'done',
            createdAt: serverTimestamp(),
          },
          [`ledger/${ledgerId}`]: {
            uid: buyerUid,
            type: 'transfer_in',
            amount,
            note: `P2P Buy from ${seller.name || ''} (${seller.phone || ''})`,
            createdAt: serverTimestamp(),
          },
          [`users/${sellerUid}/balance`]: sellerBal - useMain,
          [`users/${sellerUid}/bonus`]: sellerBonus - useBonus,
          [`users/${sellerUid}/lastTx`]: orderId,
          [`users/${sellerUid}/lastActiveAt`]: Date.now(),
          [`users/${sellerUid}/activityCount`]: (Number(seller.activityCount) || 0) + 2,
          [`users/${sellerUid}/p2pTradesCount`]: (Number(seller.p2pTradesCount) || 0) + 1,
          [`users/${buyerUid}/balance`]: (Number(buyer.balance) || 0) + amount,
          [`users/${buyerUid}/activityCount`]: (Number(buyer.activityCount) || 0) + 2,
          [`users/${buyerUid}/p2pTradesCount`]: (Number(buyer.p2pTradesCount) || 0) + 1,
        };
        if (doneNotifId) {
          acceptUpdates[`notifications/${buyerUid}/${doneNotifId}`] = {
            type: 'p2p_trade',
            title: tr('P2P ব্যালেন্স রিলিজ হয়েছে!', 'P2P Funds Released!'),
            body: tr(
              `${seller.name || 'সেলার'} আপনার ৳${amount} ওয়ালেট ব্যালেন্স পাঠিয়েছেন।`,
              `${seller.name || 'Seller'} released ৳${amount} to your wallet.`
            ),
            chatId: buildP2pChatId(sellerUid, buyerUid),
            tradeId,
            fromUid: sellerUid,
            fromName: seller.name || 'Seller',
            fromPhone: seller.phone || '',
            read: false,
            createdAt: Date.now(),
          };
        }
        await rtdbWriteUpdate('', acceptUpdates);
        toast(tr('P2P লেনদেন সফলভাবে সম্পন্ন হয়েছে!', 'P2P trade completed successfully!'), 'ok');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('প্রসেস ব্যর্থ: ', 'Process failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const createUserGig = useCallback(
    async (payload: {
      category: GigCategory;
      subBrand: string;
      title: string;
      description?: string;
      price: number;
      realCashAmount?: number;
      regularPrice?: number;
      deliveryTime: string;
      inputLabel: string;
      tag?: string;
    }): Promise<string | null> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return null;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return null;
      }
      const cleanTitle = payload.title.trim().slice(0, 90);
      const price = Math.floor(Number(payload.price) || 0);
      const realCash = payload.realCashAmount ? Math.floor(Number(payload.realCashAmount) || 0) : 0;
      const regPrice = payload.regularPrice ? Math.floor(Number(payload.regularPrice) || 0) : 0;
      const cleanBrand = payload.subBrand.trim().slice(0, 40) || 'Custom';
      const cleanInputLabel = payload.inputLabel.trim().slice(0, 50) || tr('নম্বর / আইডি', 'Number / ID');
      const cleanDelivery = payload.deliveryTime.trim().slice(0, 24) || '15 min';
      const cleanDesc = (payload.description || '').trim().slice(0, 280);
      const cleanTag = (payload.tag || '').trim().slice(0, 24);

      if (cleanTitle.length < 3) {
        toast(tr('গিগের শিরোনাম দিন', 'Enter a gig title'), 'err');
        return null;
      }
      if (price < 5) {
        toast(tr('সর্বনিম্ন মূল্য ৳৫ দিন', 'Minimum price is ৳5'), 'err');
        return null;
      }

      const gigKey = push(ref(rtdb, 'userGigs')).key;
      if (!gigKey) return null;

      const sellerName = me.name || `User ${(me.phone || '').slice(-4)}`;
      const gigData: Omit<UserGig, 'id'> = {
        sellerUid: uid,
        sellerName,
        sellerPhone: me.phone || '',
        sellerIsAgent: me.role === 'agent',
        category: payload.category,
        subBrand: cleanBrand,
        title: cleanTitle,
        ...(cleanDesc ? { description: cleanDesc } : {}),
        price,
        ...(realCash > 0 ? { realCashAmount: realCash } : {}),
        ...(regPrice > price ? { regularPrice: regPrice } : {}),
        deliveryTime: cleanDelivery,
        inputLabel: cleanInputLabel,
        ...(cleanTag ? { tag: cleanTag } : {}),
        ordersCount: 0,
        completedCount: 0,
        earnedTotal: 0,
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      try {
        await rtdbWriteUpdate('', {
          [`userGigs/${gigKey}`]: gigData,
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(me.activityCount) || 0) + 1,
        });
        toast(tr('আপনার সার্ভিস গিগ প্রকাশিত হয়েছে!', 'Your service gig is now live!'), 'ok');
        return gigKey;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('গিগ প্রকাশ ব্যর্থ: ', 'Failed to publish gig: ') + msg, 'err');
        return null;
      }
    },
    [uid, me, toast, tr]
  );

  const updateUserGig = useCallback(
    async (
      gigId: string,
      patch: Partial<
        Pick<
          UserGig,
          'title' | 'description' | 'price' | 'realCashAmount' | 'regularPrice' | 'deliveryTime' | 'inputLabel' | 'subBrand' | 'tag' | 'active' | 'category'
        >
      >
    ): Promise<boolean> => {
      if (!uid || !gigId) return false;
      try {
        await rtdbWriteUpdate(`userGigs/${gigId}`, {
          ...patch,
          updatedAt: Date.now(),
        });
        toast(tr('গিগ আপডেট হয়েছে', 'Gig updated'), 'ok');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('আপডেট ব্যর্থ: ', 'Update failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, toast, tr]
  );

  const deleteUserGig = useCallback(
    async (gigId: string): Promise<boolean> => {
      if (!uid || !gigId) return false;
      try {
        await rtdbWriteRemove(`userGigs/${gigId}`);
        toast(tr('গিগ মুছে ফেলা হয়েছে', 'Gig deleted'), 'ok');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('মুছতে ব্যর্থ: ', 'Delete failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, toast, tr]
  );

  const orderUserGig = useCallback(
    async (payload: {
      gigId: string;
      targetInput: string;
      buyerNote?: string;
    }): Promise<string | null> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return null;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return null;
      }
      const cleanInput = payload.targetInput.trim().slice(0, 120);
      if (!cleanInput) {
        toast(tr('প্রয়োজনীয় নম্বর / আইডি দিন', 'Enter the required number or ID'), 'err');
        return null;
      }

      try {
        const [gig, freshBuyer] = await Promise.all([
          rtdbReadOnce<Omit<UserGig, 'id'>>(`userGigs/${payload.gigId}`),
          rtdbReadOnce<Omit<UserProfile, 'id'>>(`users/${uid}`),
        ]);
        if (!gig || !gig.active) {
          toast(tr('এই সার্ভিস গিগটি বর্তমানে চালু নেই', 'This service gig is unavailable'), 'err');
          return null;
        }
        if (gig.sellerUid === uid) {
          toast(tr('নিজের গিগ নিজে কেনা যাবে না', 'You cannot buy your own gig'), 'err');
          return null;
        }
        if (!freshBuyer) {
          toast(tr('ইউজার তথ্য পাওয়া যায়নি', 'User profile not found'), 'err');
          return null;
        }

        const price = Number(gig.price) || 0;
        const bal = Number(freshBuyer.balance) || 0;
        const bonus = Number(freshBuyer.bonus) || 0;
        if (bal + bonus < price) {
          toast(
            tr('পর্যাপ্ত ব্যালেন্স নেই। আগে অ্যাড মানি করুন।', 'Insufficient balance. Please add money first.'),
            'err'
          );
          return null;
        }

        const useBonus = Math.min(bonus, price);
        const useMain = price - useBonus;
        const gigOrderId = push(ref(rtdb, 'gigOrders')).key;
        const buyerOrderId = push(ref(rtdb, 'orders')).key;
        const notifId = push(ref(rtdb, `notifications/${gig.sellerUid}`)).key;
        if (!gigOrderId || !buyerOrderId) return null;

        const buyerName = freshBuyer.name || me.name || 'User';
        const buyerPhone = freshBuyer.phone || me.phone || '';
        const cleanNote = (payload.buyerNote || '').trim().slice(0, 180);

        const updates: Record<string, unknown> = {
          [`gigOrders/${gigOrderId}`]: {
            gigId: payload.gigId,
            gigTitle: gig.title,
            category: gig.category,
            subBrand: gig.subBrand,
            buyerUid: uid,
            buyerName,
            buyerPhone,
            sellerUid: gig.sellerUid,
            sellerName: gig.sellerName,
            sellerPhone: gig.sellerPhone,
            targetInput: cleanInput,
            ...(cleanNote ? { buyerNote: cleanNote } : {}),
            buyerOrderId,
            amount: price,
            ...(Number(gig.realCashAmount) > 0 ? { realCashAmount: Number(gig.realCashAmount) } : {}),
            paidBonus: useBonus,
            paidMain: useMain,
            status: 'pending',
            createdAt: Date.now(),
          },
          [`orders/${buyerOrderId}`]: {
            uid,
            type: 'gig_buy',
            title: `গিগ: ${gig.title}`,
            operator: gig.subBrand,
            number: cleanInput,
            method: gig.sellerName,
            recipientUid: gig.sellerUid,
            recipientName: gig.sellerName,
            amount: price,
            fee: 0,
            total: price,
            paidBonus: useBonus,
            paidMain: useMain,
            ...(cleanNote ? { note: cleanNote } : {}),
            status: 'pending',
            createdAt: serverTimestamp(),
          },
          [`users/${uid}/balance`]: bal - useMain,
          [`users/${uid}/bonus`]: bonus - useBonus,
          [`users/${uid}/lastTx`]: buyerOrderId,
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(freshBuyer.activityCount) || 0) + 1,
          [`userGigs/${payload.gigId}/ordersCount`]: (Number(gig.ordersCount) || 0) + 1,
        };

        if (notifId) {
          updates[`notifications/${gig.sellerUid}/${notifId}`] = {
            type: 'gig_order',
            title: tr('নতুন সার্ভিস গিগ অর্ডার!', 'New Service Gig Order!'),
            body: tr(
              `${buyerName} আপনার "${gig.title}" (${formatTk(price)}) অর্ডার করেছেন — ডেলিভারি দিয়ে আয় করুন!`,
              `${buyerName} ordered "${gig.title}" (${formatTk(price)}) — deliver to earn!`
            ),
            tradeId: gigOrderId,
            fromUid: uid,
            fromName: buyerName,
            fromPhone: buyerPhone,
            read: false,
            createdAt: Date.now(),
          };
        }

        await rtdbWriteUpdate('', updates);
        toast(tr('গিগ অর্ডার সফলভাবে পাঠানো হয়েছে!', 'Gig order placed successfully!'), 'ok');
        return gigOrderId;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('অর্ডার ব্যর্থ: ', 'Order failed: ') + msg, 'err');
        return null;
      }
    },
    [uid, me, toast, tr]
  );

  const resolveGigOrder = useCallback(
    async (
      gigOrderId: string,
      action: 'done' | 'rejected',
      deliveryProof?: string
    ): Promise<boolean> => {
      if (!uid || !me) return false;
      try {
        const order = await rtdbReadOnce<Omit<GigOrder, 'id'>>(`gigOrders/${gigOrderId}`);
        if (!order || order.status !== 'pending') {
          toast(tr('এই গিগ অর্ডারটি ইতিমধ্যে প্রসেস হয়েছে', 'This gig order has already been processed'), 'err');
          return false;
        }
        const isAdminActor = me.role === 'admin';
        if (order.sellerUid !== uid && !isAdminActor) {
          toast(tr('শুধুমাত্র গিগ সেলার এটি ডেলিভারি বা বাতিল করতে পারবেন', 'Only the gig seller can resolve this order'), 'err');
          return false;
        }

        const [seller, buyer, gig] = await Promise.all([
          rtdbReadOnce<Omit<UserProfile, 'id'>>(`users/${order.sellerUid}`),
          rtdbReadOnce<Omit<UserProfile, 'id'>>(`users/${order.buyerUid}`),
          rtdbReadOnce<Omit<UserGig, 'id'>>(`userGigs/${order.gigId}`),
        ]);

        const cleanProof = (deliveryProof || '').trim().slice(0, 180);
        const ledgerId = push(ref(rtdb, 'ledger')).key;
        const buyerNotifId = push(ref(rtdb, `notifications/${order.buyerUid}`)).key;
        const amount = Number(order.amount) || 0;

        if (action === 'rejected') {
          const updates: Record<string, unknown> = {
            [`gigOrders/${gigOrderId}/status`]: 'rejected',
            [`gigOrders/${gigOrderId}/resolvedAt`]: Date.now(),
            ...(cleanProof ? { [`gigOrders/${gigOrderId}/deliveryProof`]: cleanProof } : {}),
            ...(order.buyerOrderId ? { [`orders/${order.buyerOrderId}/status`]: 'rejected' } : {}),
          };
          if (buyer) {
            updates[`users/${order.buyerUid}/balance`] =
              (Number(buyer.balance) || 0) + (Number(order.paidMain) || 0);
            updates[`users/${order.buyerUid}/bonus`] =
              (Number(buyer.bonus) || 0) + (Number(order.paidBonus) || 0);
          }
          if (ledgerId) {
            updates[`ledger/${ledgerId}`] = {
              uid: order.buyerUid,
              type: 'gig_refund',
              amount,
              note: `Gig Refund: ${order.gigTitle}${cleanProof ? ` (${cleanProof})` : ''}`,
              createdAt: serverTimestamp(),
            };
          }
          if (buyerNotifId) {
            updates[`notifications/${order.buyerUid}/${buyerNotifId}`] = {
              type: 'gig_order',
              title: tr('গিগ অর্ডার বাতিল ও রিফান্ড', 'Gig Order Cancelled & Refunded'),
              body: tr(
                `"${order.gigTitle}" বাতিল হয়েছে এবং ${formatTk(amount)} আপনার ওয়ালেটে ফেরত এসেছে।`,
                `"${order.gigTitle}" was cancelled and ${formatTk(amount)} refunded to your wallet.`
              ),
              tradeId: gigOrderId,
              fromUid: order.sellerUid,
              fromName: order.sellerName,
              fromPhone: order.sellerPhone,
              read: false,
              createdAt: Date.now(),
            };
          }
          await rtdbWriteUpdate('', updates);
          toast(tr('অর্ডার বাতিল ও ক্রেতাকে রিফান্ড করা হয়েছে', 'Order rejected and refunded to buyer'), 'ok');
          return true;
        }

        // action === 'done' -> Seller completes service and receives full payment in main balance!
        const updates: Record<string, unknown> = {
          [`gigOrders/${gigOrderId}/status`]: 'done',
          [`gigOrders/${gigOrderId}/resolvedAt`]: Date.now(),
          ...(cleanProof ? { [`gigOrders/${gigOrderId}/deliveryProof`]: cleanProof } : {}),
          ...(order.buyerOrderId ? { [`orders/${order.buyerOrderId}/status`]: 'done' } : {}),
        };
        if (seller) {
          updates[`users/${order.sellerUid}/balance`] = (Number(seller.balance) || 0) + amount;
          updates[`users/${order.sellerUid}/gigEarnedTotal`] =
            (Number(seller.gigEarnedTotal) || 0) + amount;
          updates[`users/${order.sellerUid}/gigOrdersDone`] =
            (Number(seller.gigOrdersDone) || 0) + 1;
          updates[`users/${order.sellerUid}/lastActiveAt`] = Date.now();
          updates[`users/${order.sellerUid}/activityCount`] =
            (Number(seller.activityCount) || 0) + 2;
        }
        if (gig) {
          updates[`userGigs/${order.gigId}/completedCount`] = (Number(gig.completedCount) || 0) + 1;
          updates[`userGigs/${order.gigId}/earnedTotal`] = (Number(gig.earnedTotal) || 0) + amount;
        }
        if (ledgerId) {
          updates[`ledger/${ledgerId}`] = {
            uid: order.sellerUid,
            type: 'gig_income',
            amount,
            note: `Gig Income: ${order.gigTitle} (${order.buyerName})`,
            createdAt: serverTimestamp(),
          };
        }
        if (buyerNotifId) {
          updates[`notifications/${order.buyerUid}/${buyerNotifId}`] = {
            type: 'gig_order',
            title: tr('গিগ অর্ডার ডেলিভারি সম্পন্ন!', 'Gig Order Delivered!'),
            body: tr(
              `${order.sellerName} আপনার "${order.gigTitle}" ডেলিভারি দিয়েছেন${
                cleanProof ? ` (${cleanProof})` : ''
              }।`,
              `${order.sellerName} completed your "${order.gigTitle}" order${
                cleanProof ? ` (${cleanProof})` : ''
              }.`
            ),
            tradeId: gigOrderId,
            fromUid: order.sellerUid,
            fromName: order.sellerName,
            fromPhone: order.sellerPhone,
            read: false,
            createdAt: Date.now(),
          };
        }

        await rtdbWriteUpdate('', updates);
        toast(
          tr(
            `ডেলিভারি সম্পন্ন! আপনার মেইন ব্যালেন্সে +${formatTk(amount)} যোগ হয়েছে!`,
            `Delivered! +${formatTk(amount)} added to your main balance!`
          ),
          'ok'
        );
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('প্রসেস ব্যর্থ: ', 'Process failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  // Subscribe to real-time messages of the currently open P2P chat & auto-mark as read
  useEffect(() => {
    if (!uid || !activeP2pChatPartner?.uid) {
      const clearTimer = setTimeout(() => setActiveP2pMessages([]), 0);
      return () => clearTimeout(clearTimer);
    }
    const chatId = buildP2pChatId(uid, activeP2pChatPartner.uid);
    const messagesRef = ref(rtdb, `p2pChats/${chatId}/messages`);

    const applyMessages = (val: unknown) => {
      const list: P2pMessageRecord[] =
        val && typeof val === 'object'
          ? Object.entries(val as Record<string, Omit<P2pMessageRecord, 'id'>>)
              .filter(([, m]) => m && typeof m === 'object')
              .map(([id, m]) => ({
                id,
                ...m,
                createdAt: Number(m.createdAt) || 0,
              }))
          : [];
      list.sort((a, b) => a.createdAt - b.createdAt);
      setActiveP2pMessages(list);
      saveLocalSnapshot(`nottpay_cached_msgs_${chatId}`, list);

      const unreadIncoming = list.filter((m) => m.receiverUid === uid && !m.read);
      if (unreadIncoming.length > 0) {
        const readUpdates: Record<string, unknown> = {
          [`p2pChats/${chatId}/meta/participants/${uid}/lastReadAt`]: Date.now(),
        };
        unreadIncoming.forEach((m) => {
          readUpdates[`p2pChats/${chatId}/messages/${m.id}/read`] = true;
        });
        void rtdbWriteUpdate('', readUpdates).catch(() => {});
      }
    };

    let received = false;
    const cachedMsgs = loadLocalSnapshot<P2pMessageRecord[]>(`nottpay_cached_msgs_${chatId}`, []);
    const hydrateTimer =
      cachedMsgs.length > 0
        ? setTimeout(() => {
            if (!received) setActiveP2pMessages(cachedMsgs);
          }, 0)
        : null;

    const unsub = onValue(
      messagesRef,
      (snap) => {
        received = true;
        const rawVal = snap.val();
        if (rawVal && typeof rawVal === 'object') {
          saveOfflineCache(`p2pChats/${chatId}/messages`, rawVal);
        }
        applyMessages(rawVal);
      },
      (error) => {
        console.warn(
          'p2pChat messages listener:',
          buildDatabaseErrorInfo(error, OperationType.LIST, `p2pChats/${chatId}/messages`)
        );
      }
    );

    const msgFallbackTimer = setTimeout(() => {
      if (received) return;
      void rtdbReadOnce(`p2pChats/${chatId}/messages`)
        .then((val) => {
          if (!received && val && typeof val === 'object') applyMessages(val);
        })
        .catch(() => {});
    }, 1800);

    return () => {
      if (hydrateTimer) clearTimeout(hydrateTimer);
      clearTimeout(msgFallbackTimer);
      unsub();
    };
  }, [uid, activeP2pChatPartner?.uid]);

  const openP2pChatWith = useCallback(
    (partner: P2pChatPartner) => {
      if (!uid) {
        toast(tr('মেসেজ করতে আগে লগইন করুন', 'Please log in to chat'), 'err');
        return;
      }
      if (partner.uid === uid) {
        toast(tr('নিজের সাথে চ্যাট করা যাবে না', 'You cannot chat with yourself'), 'err');
        return;
      }
      const chatId = buildP2pChatId(uid, partner.uid);
      const cachedMsgs = loadLocalSnapshot<P2pMessageRecord[]>(`nottpay_cached_msgs_${chatId}`, []);
      setActiveP2pMessages(cachedMsgs);
      setP2pInboxOpen(false);
      setActiveP2pChatPartner(partner);
      setLiveNotifBanner(null);

      const matchingNotifs = p2pNotifications.filter((n) => !n.read && n.chatId === chatId);
      if (matchingNotifs.length > 0) {
        const updates: Record<string, unknown> = {
          [`p2pChats/${chatId}/meta/participants/${uid}/lastReadAt`]: Date.now(),
        };
        matchingNotifs.forEach((n) => {
          updates[`notifications/${uid}/${n.id}/read`] = true;
        });
        void rtdbWriteUpdate('', updates).catch(() => {});
      }
    },
    [uid, p2pNotifications, toast, tr]
  );

  const closeP2pChat = useCallback(() => {
    setActiveP2pChatPartner(null);
  }, []);

  const sendP2pMessage = useCallback(
    async (receiverUid: string, text: string, tradeId?: string): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      const cleanText = text.trim().slice(0, 500);
      if (!cleanText) return false;
      if (receiverUid === uid) {
        toast(tr('নিজের কাছে মেসেজ পাঠানো যাবে না', 'Cannot send message to yourself'), 'err');
        return false;
      }

      try {
        let receiverName = activeP2pChatPartner?.uid === receiverUid ? activeP2pChatPartner.name : '';
        let receiverPhone = activeP2pChatPartner?.uid === receiverUid ? activeP2pChatPartner.phone : '';
        if (!receiverName) {
          const found = p2pUsers.find((u) => u.id === receiverUid);
          if (found) {
            receiverName = found.name;
            receiverPhone = found.phone;
          } else {
            const remoteUser = await rtdbReadOnce<Omit<UserProfile, 'id'>>(`users/${receiverUid}`);
            receiverName = remoteUser?.name || 'User';
            receiverPhone = remoteUser?.phone || '';
          }
        }

        const chatId = buildP2pChatId(uid, receiverUid);
        const msgId = push(ref(rtdb, `p2pChats/${chatId}/messages`)).key;
        const notifId = push(ref(rtdb, `notifications/${receiverUid}`)).key;
        if (!msgId) return false;

        const now = Date.now();
        const myName = me.name || `User ${(me.phone || '').slice(-4)}`;
        const updates: Record<string, unknown> = {
          [`p2pChats/${chatId}/messages/${msgId}`]: {
            chatId,
            senderUid: uid,
            senderName: myName,
            receiverUid,
            text: cleanText,
            tradeId: tradeId || undefined,
            read: false,
            createdAt: now,
          },
          [`p2pChats/${chatId}/meta`]: {
            chatId,
            lastMessage: cleanText,
            lastSenderUid: uid,
            lastSenderName: myName,
            lastMessageAt: now,
            tradeId: tradeId || undefined,
            participants: {
              [uid]: {
                name: myName,
                phone: me.phone || '',
                lastReadAt: now,
              },
              [receiverUid]: {
                name: receiverName,
                phone: receiverPhone,
              },
            },
          },
          [`users/${uid}/lastActiveAt`]: now,
        };

        if (notifId) {
          updates[`notifications/${receiverUid}/${notifId}`] = {
            type: 'p2p_message',
            title: tr(`${myName} মেসেজ দিয়েছেন`, `Message from ${myName}`),
            body: cleanText.slice(0, 140),
            chatId,
            tradeId: tradeId || undefined,
            fromUid: uid,
            fromName: myName,
            fromPhone: me.phone || '',
            read: false,
            createdAt: now,
          };
        }

        // Optimistically show message immediately (even when offline)
        const newMsg: P2pMessageRecord = {
          id: msgId,
          chatId,
          senderUid: uid,
          senderName: myName,
          receiverUid,
          text: cleanText,
          tradeId: tradeId || undefined,
          read: false,
          createdAt: now,
        };
        setActiveP2pMessages((prev) => {
          if (prev.some((m) => m.id === msgId)) return prev;
          return [...prev, newMsg];
        });
        setP2pChats((prev) => {
          const existing = prev.find((c) => c.chatId === chatId);
          const updatedThread: P2pChatThread = {
            chatId,
            participants: {
              [uid]: { name: myName, phone: me.phone || '', lastReadAt: now },
              [receiverUid]: { name: receiverName, phone: receiverPhone },
            },
            lastMessage: cleanText,
            lastSenderUid: uid,
            lastSenderName: myName,
            lastMessageAt: now,
            unreadCount: existing?.unreadCount || 0,
            tradeId: tradeId || existing?.tradeId,
          };
          const next = [updatedThread, ...prev.filter((c) => c.chatId !== chatId)];
          saveLocalSnapshot(`nottpay_cached_chats_${uid}`, next);
          saveLocalSnapshot('nottpay_cached_last_chats', next);
          return next;
        });

        await rtdbWriteUpdate('', updates);
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('মেসেজ পাঠানো যায়নি: ', 'Failed to send message: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, activeP2pChatPartner, p2pUsers, toast, tr]
  );

  const dismissLiveNotifBanner = useCallback(() => {
    setLiveNotifBanner(null);
  }, []);

  const markNotifRead = useCallback(
    async (notifId: string) => {
      if (!uid || !notifId) return;
      try {
        await rtdbWriteUpdate(`notifications/${uid}/${notifId}`, { read: true });
      } catch {
        // ignore
      }
    },
    [uid]
  );

  const markAllNotifsRead = useCallback(async () => {
    if (!uid) return;
    const unread = p2pNotifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const updates: Record<string, unknown> = {};
    unread.forEach((n) => {
      updates[`notifications/${uid}/${n.id}/read`] = true;
    });
    try {
      await rtdbWriteUpdate('', updates);
    } catch {
      // ignore
    }
  }, [uid, p2pNotifications]);

  const toggleNotifSound = useCallback(() => {
    setNotifSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('nottpay_notif_sound', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      if (next) playNotifChime();
      toast(
        next
          ? tr('মেসেজ নোটিফিকেশন সাউন্ড চালু হয়েছে', 'Notification sound enabled')
          : tr('নোটিফিকেশন সাউন্ড মিউট করা হয়েছে', 'Notification sound muted'),
        'ok'
      );
      return next;
    });
  }, [toast, tr]);

  const requestBrowserNotifs = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      toast(tr('ইন-অ্যাপ নোটিফিকেশন ও সাউন্ড চালু আছে', 'In-app notifications & sound are active'), 'ok');
      return false;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        playNotifChime();
        try {
          new Notification(tr('NOTTPAY নোটিফিকেশন চালু হয়েছে!', 'NOTTPAY Notifications Enabled!'), {
            body: tr(
              'এখন P2P মেসেজ ও ট্রেড রিকোয়েস্টের সাথে সাথেই নোটিফিকেশন পাবেন।',
              'You will receive instant alerts for P2P chats and trade updates.'
            ),
          });
        } catch {
          // ignore
        }
        toast(tr('পুশ নোটিফিকেশন সফলভাবে চালু হয়েছে!', 'Push notifications enabled!'), 'ok');
        return true;
      }
      toast(
        tr(
          'ব্রাউজার পুশ ব্লক করা আছে, তবে ইন-অ্যাপ লাইভ নোটিফিকেশন চালু থাকবে',
          'Browser push is blocked, but in-app live alerts remain active'
        ),
        'err'
      );
      return false;
    } catch {
      toast(tr('ইন-অ্যাপ লাইভ নোটিফিকেশন চালু আছে', 'In-app live alerts are active'), 'ok');
      return false;
    }
  }, [toast, tr]);

  const unreadP2pChatCount = useMemo(
    () => p2pChats.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0),
    [p2pChats]
  );

  const unreadNotifCount = useMemo(
    () => p2pNotifications.filter((n) => !n.read).length,
    [p2pNotifications]
  );

  const upgradeToAgent = useCallback(
    async (payload: {
      fullName: string;
      fullAddress: string;
      shopName?: string;
    }): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      if (me.role === 'agent') {
        toast(tr('আপনি ইতিমধ্যে একজন সক্রিয় এজেন্ট', 'You are already an active agent'), 'ok');
        return true;
      }
      const cleanName = (payload.fullName || '').trim().slice(0, 60);
      const cleanAddress = (payload.fullAddress || '').trim().slice(0, 220);
      const cleanShop = (payload.shopName || '').trim().slice(0, 80);

      if (cleanName.length < 2) {
        toast(tr('আপনার পুরো নাম দিন', 'Enter your full name'), 'err');
        return false;
      }
      if (cleanAddress.length < 5) {
        toast(tr('আপনার পুরো ঠিকানা দিন (গ্রাম/বাড়ি, থানা, জেলা)', 'Enter your full address (City, State, Country)'), 'err');
        return false;
      }

      try {
        await rtdbWriteUpdate(`users/${uid}`, {
          name: cleanName,
          fullAddress: cleanAddress,
          shopName: cleanShop || me.shopName || undefined,
          agentStatus: 'pending',
          agentAppliedAt: serverTimestamp(),
        });
        toast(
          tr(
            'এজেন্ট আবেদন জমা হয়েছে! এডমিন একসেপ্ট করলে আপনি এজেন্ট হবেন',
            'Agent application submitted! Wait for admin approval'
          ),
          'ok'
        );
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('আবেদন ব্যর্থ: ', 'Application failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const submitSupportTicket = useCallback(
    async (payload: {
      category: string;
      subject?: string;
      message: string;
      screenshotData?: string;
    }): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      const cleanMessage = payload.message.trim().slice(0, 1200);
      if (cleanMessage.length < 5) {
        toast(
          tr(
            'সমস্যার বিবরণ অন্তত ৫ অক্ষরের মধ্যে লিখুন',
            'Please describe your issue (at least 5 characters)'
          ),
          'err'
        );
        return false;
      }
      const ticketId = push(ref(rtdb, 'supportTickets')).key;
      if (!ticketId) return false;

      const cleanScreenshot =
        payload.screenshotData && payload.screenshotData.startsWith('data:image/')
          ? payload.screenshotData.slice(0, 450000)
          : undefined;

      // Optimistic local state update so ticket is preserved and visible even offline
      const ticketObj: SupportTicketRecord = {
        id: ticketId,
        uid,
        userName: me.name || `User ${(me.phone || '').slice(-4)}`,
        userPhone: me.phone || '',
        category: (payload.category || 'Other').trim().slice(0, 60),
        subject: payload.subject ? payload.subject.trim().slice(0, 100) : undefined,
        message: cleanMessage,
        screenshotData: cleanScreenshot,
        status: 'pending',
        createdAt: Date.now(),
      };
      setSupportTickets((prev) => {
        const next = [ticketObj, ...prev.filter((t) => t.id !== ticketId)];
        saveLocalSnapshot(`nottpay_cached_tickets_${uid}`, next);
        saveLocalSnapshot('nottpay_cached_last_tickets', next);
        return next;
      });

      try {
        await rtdbWriteUpdate('', {
          [`supportTickets/${ticketId}`]: {
            uid,
            userName: me.name || `User ${(me.phone || '').slice(-4)}`,
            userPhone: me.phone || '',
            category: (payload.category || 'Other').trim().slice(0, 60),
            subject: payload.subject ? payload.subject.trim().slice(0, 100) : undefined,
            message: cleanMessage,
            screenshotData: cleanScreenshot,
            status: 'pending',
            createdAt: serverTimestamp(),
          },
          [`users/${uid}/lastActiveAt`]: Date.now(),
          [`users/${uid}/activityCount`]: (Number(me.activityCount) || 0) + 1,
        });
        toast(
          tr(
            'আপনার সমস্যা ও স্ক্রিনশট এডমিনের কাছে পাঠানো হয়েছে!',
            'Your issue and screenshot have been sent to support!'
          ),
          'ok'
        );
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('সাপোর্ট রিকোয়েস্ট পাঠানো যায়নি: ', 'Could not submit ticket: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, toast, tr]
  );

  const depositToSavings = useCallback(
    async (rawAmount: number): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      const amount = Number(rawAmount);
      const minSavings = Math.max(10, Number(C('savingsMinAmount')) || 100);
      if (!Number.isFinite(amount) || amount < minSavings) {
        toast(tr(`সর্বনিম্ন সেভিংস জমা ৳${minSavings}`, `Minimum savings deposit is ৳${minSavings}`), 'err');
        return false;
      }

      try {
        const fresh = await rtdbReadOnce<UserProfile>(`users/${uid}`);
        if (!fresh) {
          toast(tr('অ্যাকাউন্ট তথ্য লোড হয়নি', 'Account data not loaded'), 'err');
          return false;
        }
        if (fresh.blocked) {
          toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
          return false;
        }
        const mainBal = Number(fresh.balance) || 0;
        if (mainBal < amount) {
          toast(
            tr(
              'মেইন ওয়ালেটে পর্যাপ্ত টাকা নেই। আগে অ্যাড মানি করুন।',
              'Insufficient main wallet balance. Please add money first.'
            ),
            'err'
          );
          return false;
        }

        const now = Date.now();
        const monthlyRate = Math.max(0, Number(C('savingsMonthlyRate')) || 15);
        const settled = calcSavingsAccrued(fresh, monthlyRate, now);
        const ledgerKey = push(ref(rtdb, 'ledger')).key;
        if (!ledgerKey) return false;

        const nextBal = Number((mainBal - amount).toFixed(2));
        const nextSavBal = Number((settled.principal + amount).toFixed(2));
        const nextSavProfit = Number(settled.rawProfit.toFixed(4));

        // Optimistic update
        setMe((prev) => {
          if (!prev) return prev;
          const nextMe = {
            ...prev,
            balance: nextBal,
            savingsBalance: nextSavBal,
            savingsProfit: nextSavProfit,
            savingsUpdatedAt: now,
          };
          saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
          saveLocalSnapshot('nottpay_cached_last_me', nextMe);
          return nextMe;
        });

        await rtdbWriteUpdate('', {
          [`users/${uid}/balance`]: nextBal,
          [`users/${uid}/savingsBalance`]: nextSavBal,
          [`users/${uid}/savingsProfit`]: nextSavProfit,
          [`users/${uid}/savingsUpdatedAt`]: now,
          [`users/${uid}/lastActiveAt`]: now,
          [`users/${uid}/activityCount`]: (Number(fresh.activityCount) || 0) + 1,
          [`ledger/${ledgerKey}`]: {
            uid,
            type: 'savings_deposit',
            amount: -Number(amount.toFixed(2)),
            note: `Savings Deposit (${monthlyRate}%/mo)`,
            createdAt: serverTimestamp(),
          },
        });
        toast(tr(`৳${amount} সেভিংস ফান্ডে জমা হয়েছে!`, `৳${amount} deposited to Savings!`), 'ok');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('জমা ব্যর্থ হয়েছে: ', 'Deposit failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, C, toast, tr]
  );

  const claimSavingsProfit = useCallback(async (): Promise<number> => {
    if (!uid || !me) {
      toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
      return 0;
    }
    if (me.blocked) {
      toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
      return 0;
    }
    try {
      const fresh = await rtdbReadOnce<UserProfile>(`users/${uid}`);
      if (!fresh) return 0;
      const now = Date.now();
      const monthlyRate = Math.max(0, Number(C('savingsMonthlyRate')) || 15);
      const settled = calcSavingsAccrued(fresh, monthlyRate, now);
      const claimAmt = Math.floor(settled.rawProfit * 100) / 100;
      if (claimAmt < 1) {
        toast(
          tr('অন্তত ৳১ লাভ জমলে ওয়ালেটে নিতে পারবেন', 'Accumulate at least ৳1 profit before claiming'),
          'err'
        );
        return 0;
      }
      const ledgerKey = push(ref(rtdb, 'ledger')).key;
      if (!ledgerKey) return 0;

      const remainingDust = Number(Math.max(0, settled.rawProfit - claimAmt).toFixed(4));
      const nextBal = Number(((Number(fresh.balance) || 0) + claimAmt).toFixed(2));
      const nextEarned = Number(((Number(fresh.savingsTotalEarned) || 0) + claimAmt).toFixed(2));

      setMe((prev) => {
        if (!prev) return prev;
        const nextMe = {
          ...prev,
          balance: nextBal,
          savingsProfit: remainingDust,
          savingsUpdatedAt: now,
          savingsTotalEarned: nextEarned,
        };
        saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
        saveLocalSnapshot('nottpay_cached_last_me', nextMe);
        return nextMe;
      });

      await rtdbWriteUpdate('', {
        [`users/${uid}/balance`]: nextBal,
        [`users/${uid}/savingsProfit`]: remainingDust,
        [`users/${uid}/savingsUpdatedAt`]: now,
        [`users/${uid}/savingsTotalEarned`]: nextEarned,
        [`users/${uid}/lastActiveAt`]: now,
        [`ledger/${ledgerKey}`]: {
          uid,
          type: 'savings_profit',
          amount: claimAmt,
          note: `Savings Profit Claim (${monthlyRate}%/mo)`,
          createdAt: serverTimestamp(),
        },
      });
      toast(
        tr(
          `৳${claimAmt} সেভিংস লাভ মূল ওয়ালেটে যুক্ত হয়েছে!`,
          `৳${claimAmt} savings profit added to main wallet!`
        ),
        'ok'
      );
      return claimAmt;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      toast(tr('লাভ ক্লেইম ব্যর্থ: ', 'Claim failed: ') + msg, 'err');
      return 0;
    }
  }, [uid, me, C, toast, tr]);

  const withdrawFromSavings = useCallback(
    async (rawAmount: number, includeProfit = false): Promise<boolean> => {
      if (!uid || !me) {
        toast(tr('আগে লগইন করুন', 'Please log in first'), 'err');
        return false;
      }
      if (me.blocked) {
        toast(tr('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked'), 'err');
        return false;
      }
      const amount = Number(rawAmount);
      if (!Number.isFinite(amount) || amount <= 0) {
        toast(tr('সঠিক পরিমাণ দিন', 'Enter a valid amount'), 'err');
        return false;
      }

      try {
        const fresh = await rtdbReadOnce<UserProfile>(`users/${uid}`);
        if (!fresh) return false;
        const now = Date.now();
        const monthlyRate = Math.max(0, Number(C('savingsMonthlyRate')) || 15);
        const settled = calcSavingsAccrued(fresh, monthlyRate, now);

        if (amount > settled.principal) {
          toast(tr('সেভিংসে এত মূল টাকা জমা নেই', 'Not enough principal in savings'), 'err');
          return false;
        }

        const claimAmt = includeProfit ? Math.floor(settled.rawProfit * 100) / 100 : 0;
        const nextProfit = includeProfit
          ? Number(Math.max(0, settled.rawProfit - claimAmt).toFixed(4))
          : Number(settled.rawProfit.toFixed(4));
        const nextPrincipal = Number((settled.principal - amount).toFixed(2));
        const totalCredit = Number((amount + claimAmt).toFixed(2));

        const ledgerKey = push(ref(rtdb, 'ledger')).key;
        if (!ledgerKey) return false;

        const nextBal = Number(((Number(fresh.balance) || 0) + totalCredit).toFixed(2));
        const nextEarned = claimAmt > 0 ? Number(((Number(fresh.savingsTotalEarned) || 0) + claimAmt).toFixed(2)) : fresh.savingsTotalEarned;

        setMe((prev) => {
          if (!prev) return prev;
          const nextMe = {
            ...prev,
            balance: nextBal,
            savingsBalance: nextPrincipal,
            savingsProfit: nextProfit,
            savingsUpdatedAt: now,
            savingsTotalEarned: nextEarned,
          };
          saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
          saveLocalSnapshot('nottpay_cached_last_me', nextMe);
          return nextMe;
        });

        const updates: Record<string, unknown> = {
          [`users/${uid}/balance`]: nextBal,
          [`users/${uid}/savingsBalance`]: nextPrincipal,
          [`users/${uid}/savingsProfit`]: nextProfit,
          [`users/${uid}/savingsUpdatedAt`]: now,
          [`users/${uid}/lastActiveAt`]: now,
          [`ledger/${ledgerKey}`]: {
            uid,
            type: 'savings_withdraw',
            amount: totalCredit,
            note:
              claimAmt > 0
                ? `Savings Withdraw (Principal ৳${amount} + Profit ৳${claimAmt})`
                : `Savings Principal Withdraw`,
            createdAt: serverTimestamp(),
          },
        };
        if (claimAmt > 0) {
          updates[`users/${uid}/savingsTotalEarned`] = nextEarned;
        }

        await rtdbWriteUpdate('', updates);
        toast(tr(`৳${totalCredit} মূল ওয়ালেটে উত্তোলন সফল হয়েছে!`, `৳${totalCredit} withdrawn to main wallet!`), 'ok');
        return true;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        toast(tr('উত্তোলন ব্যর্থ: ', 'Withdrawal failed: ') + msg, 'err');
        return false;
      }
    },
    [uid, me, C, toast, tr]
  );

  const seedStarterCatalog = useCallback(async () => {
    try {
      const updates: Record<string, unknown> = {};
      STARTER_OPERATORS.forEach(({ id, ...rest }) => {
        updates[`operators/${id}`] = rest;
      });
      STARTER_OFFERS.forEach(({ id, ...rest }) => {
        updates[`offers/${id}`] = rest;
      });
      await rtdbWriteUpdate('', updates);
      toast(tr('স্টার্টার অপারেটর ও এজেন্ট অফার লোড হয়েছে', 'Starter operators & agent offers loaded'), 'ok');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      toast(tr('লোড ব্যর্থ: ', 'Load failed: ') + msg, 'err');
    }
  }, [toast, tr]);

  const loginUser = useCallback(async (phone: string, pass: string) => {
    const cleanPhone = normalizePhoneId(phone);
    await signInWithEmailAndPassword(auth, cleanPhone + EMAIL_DOMAIN, pass);
  }, []);

  const registerUser = useCallback(
    async (
      name: string,
      phone: string,
      pass: string,
      refCode: string,
      options?: { applyAgent?: boolean; fullAddress?: string; shopName?: string }
    ) => {
      const cleanPhone = normalizePhoneId(phone);
      pendingRegRef.current = {
        name: name.trim().slice(0, 60) || 'User',
        refBy: refCode.trim().toUpperCase().slice(0, 20),
        applyAgent: Boolean(options?.applyAgent),
        fullAddress: (options?.fullAddress || '').trim().slice(0, 220),
        shopName: (options?.shopName || '').trim().slice(0, 80),
      };
      await createUserWithEmailAndPassword(auth, cleanPhone + EMAIL_DOMAIN, pass);
    },
    []
  );

  const logoutUser = useCallback(async () => {
    try {
      localStorage.removeItem('nottpay_cached_last_me');
      localStorage.removeItem('nottpay_cached_last_orders');
      localStorage.removeItem('nottpay_cached_last_deposits');
      localStorage.removeItem('nottpay_cached_last_ledger');
      localStorage.removeItem('nottpay_cached_last_refs');
      localStorage.removeItem('nottpay_cached_last_trades');
      localStorage.removeItem('nottpay_cached_last_chats');
      localStorage.removeItem('nottpay_cached_last_tickets');
    } catch {
      // ignore
    }
    await signOut(auth);
  }, []);

  const updateUserName = useCallback(
    async (name: string) => {
      if (!uid) return;
      const trimmed = name.trim().slice(0, 60);
      if (!trimmed) return;
      setMe((prev) => {
        if (!prev) return prev;
        const nextMe = { ...prev, name: trimmed };
        saveLocalSnapshot(`nottpay_cached_me_${uid}`, nextMe);
        saveLocalSnapshot('nottpay_cached_last_me', nextMe);
        return nextMe;
      });
      try {
        await rtdbWriteUpdate(`users/${uid}`, { name: trimmed });
        toast(tr('নাম আপডেট হয়েছে', 'Profile name updated'), 'ok');
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn('updateUserName:', buildDatabaseErrorInfo(error, OperationType.UPDATE, `users/${uid}`));
        toast(tr('নাম আপডেট ব্যর্থ: ', 'Name update failed: ') + msg, 'err');
      }
    },
    [uid, toast, tr]
  );

  const changeUserPassword = useCallback(
    async (currentPass: string, newPass: string) => {
      const user = auth.currentUser;
      if (!user || !user.email) return;
      const cred = EmailAuthProvider.credential(user.email, currentPass);
      await reauthenticateWithCredential(user, cred);
      await updatePassword(user, newPass);
      toast(tr('পাসওয়ার্ড বদলেছে', 'Password changed'), 'ok');
    },
    [toast, tr]
  );

  const handleProfileAvatarClick = useCallback(() => {
    if (profileClickTimerRef.current) {
      clearTimeout(profileClickTimerRef.current);
    }
    profileClickCountRef.current += 1;
    const count = profileClickCountRef.current;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(count >= 5 ? [70, 50, 70] : 30);
      } catch {
        // ignore
      }
    }

    if (count >= 5) {
      profileClickCountRef.current = 0;
      setAdminPassModalOpen(true);
      return;
    }

    if (count === 3) {
      toast(tr('এডমিন মোড: আর ২ টি ক্লিক করুন', 'Admin Mode: 2 more clicks'));
    } else if (count === 4) {
      toast(tr('এডমিন মোড: আর ১ টি ক্লিক করুন', 'Admin Mode: 1 more click'));
    }

    profileClickTimerRef.current = setTimeout(() => {
      profileClickCountRef.current = 0;
    }, 4000);
  }, [toast, tr]);

  const verifyAdminPassword = useCallback(
    (password: string): boolean => {
      const clean = password.trim();
      if (clean === 'Mdesa1111') {
        setAdminPassModalOpen(false);
        navigate('#/admin');
        toast(tr('এডমিন প্যানেলে স্বাগতম!', 'Welcome to Admin Panel!'), 'ok');
        return true;
      }
      toast(tr('ভুল পাসওয়ার্ড! সঠিক পাসওয়ার্ড দিন', 'Incorrect password! Please try again'), 'err');
      return false;
    },
    [navigate, toast, tr]
  );

  const route = useMemo(() => parseHashToRoute(hash), [hash]);

  const value: TelecomContextValue = {
    cfg,
    C,
    featOn,
    ops,
    offers,
    banners,
    camps,
    uid,
    me,
    orders,
    deposits,
    ledger,
    refs,
    p2pUsers,
    p2pTrades,
    p2pChats,
    activeP2pChatPartner,
    activeP2pMessages,
    p2pInboxOpen,
    setP2pInboxOpen,
    openP2pChatWith,
    closeP2pChat,
    sendP2pMessage,
    p2pNotifications,
    unreadP2pChatCount,
    unreadNotifCount,
    liveNotifBanner,
    dismissLiveNotifBanner,
    markAllNotifsRead,
    markNotifRead,
    notifSoundEnabled,
    toggleNotifSound,
    notifPermission,
    requestBrowserNotifs,
    supportTickets,
    submitSupportTicket,
    authReady,
    cfgReady,
    isFirebaseConnected,
    offlineQueueCount,
    syncOfflineQueueNow,
    lang,
    setLang,
    toggleLang,
    currency,
    setCurrency,
    toggleCurrency,
    formatCurr,
    tr,
    theme,
    toggleTheme,
    route,
    hash,
    navigate,
    toast,
    toasts,
    copyText,
    successModal,
    setSuccessModal,
    qrModalOpen,
    setQrModalOpen,
    shareModalOpen,
    setShareModalOpen,
    shareFeed,
    postToShareFeed,
    deleteShareFeedPost,
    adminPassModalOpen,
    setAdminPassModalOpen,
    handleProfileAvatarClick,
    verifyAdminPassword,
    prefillNumber,
    setPrefillNumber,
    prefillAmount,
    setPrefillAmount,
    placeOrder,
    lookupUserByPhone,
    transferToUser,
    submitDeposit,
    updateP2pListing,
    saveP2pPaymentAccounts,
    createP2pTrade,
    resolveP2pTrade,
    upgradeToAgent,
    depositToSavings,
    claimSavingsProfit,
    withdrawFromSavings,
    userGigs,
    gigOrders,
    pendingGigSellerOrdersCount: gigOrders.filter((o) => o.sellerUid === uid && o.status === 'pending').length,
    createUserGig,
    updateUserGig,
    deleteUserGig,
    orderUserGig,
    resolveGigOrder,
    seedStarterCatalog,
    loginUser,
    registerUser,
    logoutUser,
    updateUserName,
    changeUserPassword,
  };

  return <TelecomContext.Provider value={value}>{children}</TelecomContext.Provider>;
}

export function useTelecom(): TelecomContextValue {
  const ctx = useContext(TelecomContext);
  if (!ctx) {
    throw new Error('useTelecom must be used within TelecomProvider');
  }
  return ctx;
}
