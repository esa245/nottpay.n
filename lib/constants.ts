import type {
  AppLang,
  AppSettings,
  Campaign,
  DepositPaymentMethod,
  FirestoreTimestamp,
  Offer,
  Operator,
  P2pPaymentAccount,
  UserProfile,
} from './types';

export const DEFAULT_TEXTS_EN = {
  tagline: 'Recharge • Offers • Global Wallet',
  noticeText: 'Welcome to NOTTPAY! Recharge & transfer globally in seconds.',
  supportText: 'Contact our support team anytime with screenshots for fast resolution.',
  maintenanceMsg: 'System maintenance is in progress. Please try again shortly.',
} as const;

export function normalizePhoneId(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (/^8801[3-9]\d{8}$/.test(digits)) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidGlobalPhone(raw: string): boolean {
  const clean = normalizePhoneId(raw);
  return /^\d{7,15}$/.test(clean);
}

export const DEF_SETTINGS: Required<
  Pick<
    AppSettings,
    | 'siteName'
    | 'tagline'
    | 'logoUrl'
    | 'faviconUrl'
    | 'primaryColor'
    | 'secondaryColor'
    | 'noticeText'
    | 'bannerAnim'
    | 'bannerSpeed'
    | 'minDeposit'
    | 'minRecharge'
    | 'minSend'
    | 'minCash'
    | 'sendFeePercent'
    | 'sendFeeMin'
    | 'cashFeePercent'
    | 'cashFeeMin'
    | 'signupBonus'
    | 'refSignupBonus'
    | 'referrerReward'
    | 'refCommissionPercent'
    | 'agentDepositBonusPercent'
    | 'agentMinBuy'
    | 'payBkash'
    | 'payNagad'
    | 'payRocket'
    | 'payBank'
    | 'linkFacebook'
    | 'linkWebsite'
    | 'linkAgent'
    | 'linkTelegram'
    | 'linkWhatsapp'
    | 'supportPhone'
    | 'supportText'
    | 'maintenance'
    | 'maintenanceMsg'
    | 'smmApiUrl'
    | 'smmUsdRate'
    | 'smmMarkupPercent'
    | 'smmExtraPer1k'
    | 'rechargeApiUrl'
    | 'rechargeApiMethod'
    | 'rechargeKeyField'
    | 'rechargeManualMode'
    | 'savingsMonthlyRate'
    | 'savingsMinAmount'
  >
> & { features: Record<string, boolean> } = {
  siteName: 'NOTTPAY',
  tagline: 'রিচার্জ • অফার • আর্ন',
  logoUrl: 'https://res.cloudinary.com/dlklqihg6/image/upload/v1796545888/dcrfoaodfyfb3jy2xkve.png',
  faviconUrl: 'https://res.cloudinary.com/dlklqihg6/image/upload/v1796545888/dcrfoaodfyfb3jy2xkve.png',
  primaryColor: '#3500B8',
  secondaryColor: '#7000FF',
  noticeText: 'স্বাগতম! সেরা অফারে রিচার্জ করুন নিমেষেই।',
  bannerAnim: 'slide',
  bannerSpeed: 4500,
  features: {},
  minDeposit: 50,
  minRecharge: 10,
  minSend: 50,
  minCash: 100,
  sendFeePercent: 1.5,
  sendFeeMin: 5,
  cashFeePercent: 1.85,
  cashFeeMin: 10,
  signupBonus: 50000,
  refSignupBonus: 100000,
  referrerReward: 100000,
  refCommissionPercent: 1,
  agentDepositBonusPercent: 2,
  agentMinBuy: 500,
  payBkash: '',
  payNagad: '',
  payRocket: '',
  payBank: '',
  linkFacebook: '',
  linkWebsite: '',
  linkAgent: '',
  linkTelegram: '',
  linkWhatsapp: '',
  supportPhone: '',
  supportText: 'যেকোনো সমস্যায় আমাদের সাথে যোগাযোগ করুন।',
  maintenance: false,
  maintenanceMsg: 'সাইট রক্ষণাবেক্ষণের কাজ চলছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
  smmApiUrl: '',
  smmUsdRate: 120,
  smmMarkupPercent: 0,
  smmExtraPer1k: 5,
  rechargeApiUrl: '',
  rechargeApiMethod: 'post_form',
  rechargeKeyField: 'api_key',
  rechargeManualMode: false,
  savingsMonthlyRate: 15,
  savingsMinAmount: 100,
};

export interface FeatureItem {
  k: string;
  t: string;
  en: string;
  i: 'swap' | 'phone' | 'cash' | 'wallet' | 'bulb' | 'gift' | 'share' | 'users' | 'game' | 'tag' | 'headset' | 'list' | 'savings' | 'gigs';
  c: string;
  r: string;
  extra?: boolean;
}

export const FEATS: FeatureItem[] = [
  { k: 'sendMoney', t: 'সেন্ড মানি', en: 'Send Money', i: 'swap', c: '#e5126f', r: '#/send' },
  { k: 'recharge', t: 'মোবাইল রিচার্জ', en: 'Recharge', i: 'phone', c: '#16a34a', r: '#/recharge' },
  { k: 'cashOut', t: 'ক্যাশ আউট', en: 'Cash Out', i: 'cash', c: '#0ea5e9', r: '#/cashout' },
  { k: 'addMoney', t: 'অ্যাড মানি', en: 'Add Money', i: 'wallet', c: '#7c3aed', r: '#/deposit' },
  { k: 'savings', t: 'সেভিংস ১৫%', en: 'Savings 15%', i: 'savings', c: '#00C853', r: '#/savings' },
  { k: 'gigs', t: 'সার্ভিস গিগ', en: 'Service Gigs', i: 'gigs', c: '#8b5cf6', r: '#/gigs' },
  { k: 'offers', t: 'স্পেশাল অফার', en: 'Hot Offers', i: 'gift', c: '#ec4899', r: '#/offers' },
  { k: 'payBill', t: 'SMM', en: 'SMM Panel', i: 'bulb', c: '#f59e0b', r: '#/smm' },
  { k: 'partner', t: 'পার্টনার', en: 'Partner', i: 'share', c: '#4f46e5', r: '#/refer', extra: true },
  { k: 'myUsers', t: 'মাই ইউজার', en: 'My Users', i: 'users', c: '#06b6d4', r: '#/myusers', extra: true },
  { k: 'game', t: 'গেম টপ-আপ', en: 'Game Top-Up', i: 'game', c: '#ef4444', r: '#/svc/game', extra: true },
  { k: 'giftCard', t: 'গিফট কার্ড', en: 'Gift Card', i: 'tag', c: '#14b8a6', r: '#/svc/gift', extra: true },
  { k: 'support', t: 'সাপোর্ট', en: 'Support', i: 'headset', c: '#f97316', r: '#/support', extra: true },
  { k: 'statement', t: 'স্টেটমেন্ট', en: 'Statement', i: 'list', c: '#64748b', r: '#/statement', extra: true },
];

export const GIG_CATEGORIES = [
  {
    id: 'recharge' as const,
    bn: 'মোবাইল রিচার্জ',
    en: 'Mobile Recharge',
    color: '#16a34a',
    defaultInputBn: 'মোবাইল নম্বর',
    defaultInputEn: 'Mobile Number',
    brands: ['Grameenphone', 'Robi', 'Banglalink', 'Airtel', 'Teletalk', 'Global Topup'],
  },
  {
    id: 'offer' as const,
    bn: 'স্পেশাল অফার',
    en: 'Special Offers',
    color: '#ec4899',
    defaultInputBn: 'অফার নেওয়ার নম্বর',
    defaultInputEn: 'Target Mobile Number',
    brands: ['GP Drive Pack', 'Robi Combo', 'Banglalink Offer', 'Airtel Drive', 'Teletalk Pack'],
  },
  {
    id: 'game' as const,
    bn: 'গেম টপ-আপ',
    en: 'Game Top-Up',
    color: '#ef4444',
    defaultInputBn: 'প্লেয়ার ID / UID',
    defaultInputEn: 'Player ID / UID',
    brands: ['Free Fire', 'PUBG Mobile', 'Mobile Legends', 'Valorant', 'Call of Duty', 'eFootball'],
  },
  {
    id: 'gift' as const,
    bn: 'গিফট কার্ড',
    en: 'Gift Cards',
    color: '#0ea5e9',
    defaultInputBn: 'ডেলিভারি ইমেইল / নম্বর',
    defaultInputEn: 'Delivery Email / Phone',
    brands: ['Google Play', 'Apple App Store', 'Steam', 'Netflix', 'PlayStation', 'Razer Gold'],
  },
] as const;

export const GIG_DELIVERY_TIMES = [
  { id: '5 min', bn: '৫ মিনিট', en: '5 min' },
  { id: '15 min', bn: '১৫ মিনিট', en: '15 min' },
  { id: '30 min', bn: '৩০ মিনিট', en: '30 min' },
  { id: '1 hour', bn: '১ ঘণ্টা', en: '1 hour' },
] as const;

export function getGigCategoryMeta(cat: string) {
  return GIG_CATEGORIES.find((c) => c.id === cat) || GIG_CATEGORIES[0];
}

export function getFeatTitle(key: string, lang: AppLang = 'en'): string {
  const f = FEATS.find((item) => item.k === key);
  if (!f) return key;
  return lang === 'bn' ? f.t : f.en;
}

export const SVC_CONFIG = {
  bill: {
    t: 'SMM সার্ভিস',
    en: 'SMM Services',
    types: ['Facebook ফলোয়ার / লাইক', 'YouTube সাবস্ক্রাইবার / ভিউ', 'TikTok ফলোয়ার / ভিউ', 'Instagram ফলোয়ার / লাইক', 'Telegram মেম্বার / ভিউ', 'অন্যান্য SMM'],
    typesEn: ['Facebook Followers / Likes', 'YouTube Subscribers / Views', 'TikTok Followers / Views', 'Instagram Followers / Likes', 'Telegram Members / Views', 'Other SMM'],
    acc: 'প্রোফাইল / পেজ / পোস্ট লিংক',
    accEn: 'Profile / Page / Post Link',
    sub: 'bill',
  },
  game: {
    t: 'গেম টপ-আপ',
    en: 'Game Top-Up',
    types: ['Free Fire', 'PUBG Mobile', 'Mobile Legends', 'অন্যান্য গেম'],
    typesEn: ['Free Fire', 'PUBG Mobile', 'Mobile Legends', 'Other Games'],
    acc: 'প্লেয়ার ID',
    accEn: 'Player ID / UID',
    sub: 'game',
  },
  gift: {
    t: 'গিফট কার্ড',
    en: 'Gift Cards',
    types: ['Google Play', 'App Store', 'Steam', 'Netflix', 'অন্যান্য'],
    typesEn: ['Google Play', 'App Store', 'Steam', 'Netflix', 'Other'],
    acc: 'ইমেইল / নম্বর (কার্ড পাঠানোর জন্য)',
    accEn: 'Email / Phone (for card delivery)',
    sub: 'gift',
  },
} as const;

export function getSvcConfig(key: 'bill' | 'game' | 'gift', lang: AppLang = 'en') {
  const item = SVC_CONFIG[key] || SVC_CONFIG.game;
  return {
    t: lang === 'bn' ? item.t : item.en,
    types: lang === 'bn' ? item.types : item.typesEn,
    acc: lang === 'bn' ? item.acc : item.accEn,
    sub: item.sub,
  };
}

export const PAY_METHODS = [
  { k: 'bkash', n: 'বিকাশ', c: '#e2136e', f: 'payBkash' as const },
  { k: 'nagad', n: 'নগদ', c: '#f6921e', f: 'payNagad' as const },
  { k: 'rocket', n: 'রকেট', c: '#8c3494', f: 'payRocket' as const },
];

export const OP_COLORS = ['#0ea5e9', '#f97316', '#e11d48', '#dc2626', '#4f46e5', '#14b8a6'];

export const OFFER_CATEGORIES = [
  { id: 'all', label: 'সকল অফার', enLabel: 'All Offers' },
  { id: 'internet', label: 'ইন্টারনেট', enLabel: 'Internet' },
  { id: 'minute', label: 'মিনিট', enLabel: 'Minutes' },
  { id: 'bundle', label: 'বান্ডেল', enLabel: 'Bundle' },
] as const;

export function getOfferCatLabel(id: string, lang: AppLang = 'en'): string {
  const found = OFFER_CATEGORIES.find((c) => c.id === id);
  if (!found) return id;
  return lang === 'bn' ? found.label : found.enLabel;
}

export function formatTk(n: number | string | undefined | null): string {
  return '৳' + (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function getAdaptiveAmtClass(
  value: string | number,
  variant: 'hero' | 'card' | 'compact' | 'pill' = 'card'
): string {
  const len = typeof value === 'string' ? value.length : formatTk(value).length;
  if (variant === 'hero') {
    if (len > 15) return 'text-base sm:text-xl';
    if (len > 11) return 'text-lg sm:text-2xl';
    if (len > 8) return 'text-xl sm:text-3xl';
    return 'text-2xl sm:text-3xl';
  }
  if (variant === 'compact') {
    if (len > 13) return 'text-[10px] sm:text-xs';
    if (len > 9) return 'text-[11px] sm:text-xs';
    if (len > 6) return 'text-xs sm:text-sm';
    return 'text-sm sm:text-base';
  }
  if (variant === 'pill') {
    if (len > 22) return 'text-[11px] sm:text-xs';
    return 'text-xs sm:text-sm';
  }
  // 'card'
  if (len > 14) return 'text-[11px] sm:text-sm';
  if (len > 10) return 'text-xs sm:text-base';
  if (len > 6) return 'text-sm sm:text-xl';
  return 'text-lg sm:text-2xl';
}

export function tsMillis(ts: FirestoreTimestamp): number {
  if (!ts) return Date.now();
  if (typeof ts === 'object' && 'toMillis' in ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'number') return ts;
  const parsed = Date.parse(String(ts));
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

export function formatDate(ts: FirestoreTimestamp, lang: AppLang = 'en'): string {
  let d: Date;
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof ts.toDate === 'function') {
    d = ts.toDate();
  } else if (ts instanceof Date) {
    d = ts;
  } else if (ts) {
    d = new Date(ts as string | number);
  } else {
    d = new Date();
  }
  return d.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function statusLabel(s: string, lang: AppLang = 'en'): string {
  if (lang === 'bn') {
    const mapBn: Record<string, string> = {
      pending: 'প্রসেসিং',
      done: 'সফল',
      rejected: 'বাতিল',
    };
    return mapBn[s] || s;
  }
  const mapEn: Record<string, string> = {
    pending: 'Pending',
    done: 'Completed',
    rejected: 'Rejected',
  };
  return mapEn[s] || s;
}

export function statusLabelBn(s: string, lang: AppLang = 'en'): string {
  return statusLabel(s, lang);
}

export function toSafeLink(raw: string | undefined | null): string {
  const u = String(raw || '').trim();
  if (!u) return '';
  if (/^(https?:|tel:|mailto:)/i.test(u)) return u;
  if (/^\d{8,}$/.test(u)) return 'https://wa.me/' + u;
  return 'https://' + u;
}

export function isActiveWindow(x: { active?: boolean; startAt?: string; endAt?: string }): boolean {
  const now = Date.now();
  return (
    x.active !== false &&
    (!x.startAt || Date.parse(x.startAt) <= now) &&
    (!x.endAt || Date.parse(x.endAt) >= now)
  );
}

export function bestCampaign(
  campaigns: Campaign[],
  type: 'deposit' | 'recharge',
  amount: number,
  extra: { method?: string; operatorId?: string } = {}
): { camp: Campaign; bonus: number } | null {
  let best: Campaign | null = null;
  let bestVal = 0;

  campaigns
    .filter((c) => c.type === type && isActiveWindow(c))
    .forEach((c) => {
      if (c.minAmount && amount < Number(c.minAmount)) return;
      if (c.method && c.method !== 'any' && extra.method && c.method !== extra.method) return;
      if (c.operatorId && c.operatorId !== 'any' && extra.operatorId && c.operatorId !== extra.operatorId) return;

      let bonus = c.valueType === 'fixed' ? Number(c.value) : (amount * Number(c.value)) / 100;
      if (c.maxBonus) bonus = Math.min(bonus, Number(c.maxBonus));
      bonus = Math.floor(bonus);
      if (bonus > bestVal) {
        bestVal = bonus;
        best = c;
      }
    });

  return best ? { camp: best, bonus: bestVal } : null;
}

export function calcFee(
  cfg: AppSettings,
  kind: 'send' | 'cash',
  amount: number
): number {
  const percent = Number(
    kind === 'cash'
      ? (cfg.cashFeePercent ?? DEF_SETTINGS.cashFeePercent)
      : (cfg.sendFeePercent ?? DEF_SETTINGS.sendFeePercent)
  );
  const minFee = Number(
    kind === 'cash'
      ? (cfg.cashFeeMin ?? DEF_SETTINGS.cashFeeMin)
      : (cfg.sendFeeMin ?? DEF_SETTINGS.sendFeeMin)
  );
  return Math.max(minFee, Math.ceil((amount * percent) / 100));
}

export function isAgentUser(u?: Pick<UserProfile, 'role'> | null): boolean {
  return u?.role === 'agent';
}

export function isAgentPending(u?: Pick<UserProfile, 'role' | 'agentStatus'> | null): boolean {
  return u?.role !== 'agent' && u?.agentStatus === 'pending';
}

export function getEffectiveOfferPrice(offer: Offer, agent: boolean): number {
  if (agent && offer.agentPrice && Number(offer.agentPrice) > 0) {
    return Number(offer.agentPrice);
  }
  return Number(offer.price) || 0;
}

const SAVINGS_MONTH_MS = 30 * 24 * 60 * 60 * 1000;

export function calcSavingsAccrued(
  u?: Pick<UserProfile, 'savingsBalance' | 'savingsProfit' | 'savingsUpdatedAt'> | null,
  monthlyRatePercent: number = 15,
  nowMs: number = Date.now()
): {
  principal: number;
  rawProfit: number;
  liveProfit: number;
  dailyGain: number;
  monthlyGain: number;
  totalValue: number;
} {
  const principal = Math.max(0, Number(u?.savingsBalance) || 0);
  const settledProfit = Math.max(0, Number(u?.savingsProfit) || 0);
  const updatedAt = Number(u?.savingsUpdatedAt) || 0;
  const rate = Math.max(0, Number(monthlyRatePercent) || 0);
  const elapsedMs = updatedAt > 0 && principal > 0 ? Math.max(0, nowMs - updatedAt) : 0;
  const liveGain = principal * (rate / 100) * (elapsedMs / SAVINGS_MONTH_MS);
  const rawProfit = settledProfit + liveGain;
  return {
    principal: Number(principal.toFixed(2)),
    rawProfit,
    liveProfit: Number(rawProfit.toFixed(2)),
    dailyGain: Number(((principal * (rate / 100)) / 30).toFixed(2)),
    monthlyGain: Number((principal * (rate / 100)).toFixed(2)),
    totalValue: Number((principal + rawProfit).toFixed(2)),
  };
}

export function getUserLastActiveMs(u?: { lastActiveAt?: number; createdAt?: FirestoreTimestamp } | null): number {
  if (!u) return 0;
  const direct = Number(u.lastActiveAt) || 0;
  if (direct > 0) return direct;
  if (u.createdAt) {
    if (typeof u.createdAt === 'number') return u.createdAt;
    if (typeof u.createdAt === 'object' && 'toMillis' in u.createdAt && typeof u.createdAt.toMillis === 'function') {
      return u.createdAt.toMillis();
    }
    const parsed = Date.parse(String(u.createdAt));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

export function isUserOnlineNow(u?: { lastActiveAt?: number } | null, nowMs: number = Date.now()): boolean {
  const last = Number(u?.lastActiveAt) || 0;
  return last > 0 && nowMs - last <= 5 * 60 * 1000;
}

export function getUserActivityScore(
  u?: {
    lastActiveAt?: number;
    activityCount?: number;
    p2pTradesCount?: number;
    createdAt?: FirestoreTimestamp;
  } | null,
  nowMs: number = Date.now()
): number {
  if (!u) return 0;
  const lastMs = getUserLastActiveMs(u);
  const diff = lastMs > 0 ? Math.max(0, nowMs - lastMs) : Number.MAX_SAFE_INTEGER;
  const recencyTier =
    diff <= 5 * 60 * 1000
      ? 3_000_000
      : diff <= 60 * 60 * 1000
      ? 1_500_000
      : diff <= 24 * 60 * 60 * 1000
      ? 500_000
      : 0;
  const actions = (Number(u.activityCount) || 0) * 1000 + (Number(u.p2pTradesCount) || 0) * 3500;
  return recencyTier + actions;
}

export function formatRelativeActive(
  u?: { lastActiveAt?: number; createdAt?: FirestoreTimestamp } | null,
  nowMs: number = Date.now(),
  lang: AppLang = 'en'
): string {
  const lastMs = Number(u?.lastActiveAt) || 0;
  if (!lastMs) return lang === 'bn' ? 'অ্যাক্টিভ নেই' : 'Offline';
  const diffMin = Math.floor(Math.max(0, nowMs - lastMs) / 60000);
  if (diffMin < 5) return lang === 'bn' ? 'এখনই অ্যাক্টিভ' : 'Active now';
  if (diffMin < 60) return lang === 'bn' ? `${diffMin} মি. আগে` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'bn' ? `${diffHr} ঘ. আগে` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return lang === 'bn' ? `${diffDay} দিন আগে` : `${diffDay}d ago`;
}

export function formatRelativeActiveBn(
  u?: { lastActiveAt?: number; createdAt?: FirestoreTimestamp } | null,
  nowMs: number = Date.now(),
  lang: AppLang = 'en'
): string {
  return formatRelativeActive(u, nowMs, lang);
}

export const STARTER_OPERATORS: Array<Omit<Operator, 'id'> & { id: string }> = [
  { id: 'op_gp', name: 'Grameenphone', short: 'GP', color: '#0095da', order: 1, active: true },
  { id: 'op_robi', name: 'Robi', short: 'Robi', color: '#e11d48', order: 2, active: true },
  { id: 'op_bl', name: 'Banglalink', short: 'BL', color: '#f97316', order: 3, active: true },
  { id: 'op_airtel', name: 'Airtel', short: 'Airtel', color: '#dc2626', order: 4, active: true },
  { id: 'op_tt', name: 'Teletalk', short: 'Teletalk', color: '#16a34a', order: 5, active: true },
];

export const STARTER_OFFERS: Array<Omit<Offer, 'id'> & { id: string }> = [
  // Grameenphone
  {
    id: 'off_gp_1',
    operatorId: 'op_gp',
    title: 'GP 30GB + 500 মিনিট ড্রাইভ প্যাক',
    category: 'bundle',
    audience: 'all',
    price: 498,
    agentPrice: 445,
    agentCommission: 15,
    regularPrice: 699,
    validityLabel: '৩০ দিন',
    tag: 'এজেন্ট হট ড্রাইভ',
    note: 'সারা বাংলাদেশে যেকোনো GP প্রিপেইড নম্বরে কার্যকর।',
    order: 1,
    active: true,
  },
  {
    id: 'off_gp_2',
    operatorId: 'op_gp',
    title: 'GP 50GB ইন্টারনেট মেগা ড্রাইভ',
    category: 'internet',
    audience: 'agent',
    price: 549,
    agentPrice: 485,
    agentCommission: 20,
    regularPrice: 799,
    validityLabel: '৩০ দিন',
    tag: 'এজেন্ট স্পেশাল',
    note: 'শুধুমাত্র এজেন্ট অ্যাকাউন্টের জন্য পাইকারি ড্রাইভ প্যাক।',
    order: 2,
    active: true,
  },
  {
    id: 'off_gp_3',
    operatorId: 'op_gp',
    title: 'GP 20GB ইন্টারনেট প্যাক',
    category: 'internet',
    audience: 'all',
    price: 329,
    agentPrice: 299,
    agentCommission: 10,
    regularPrice: 449,
    validityLabel: '৩০ দিন',
    tag: 'বেস্ট সেলার',
    order: 3,
    active: true,
  },
  {
    id: 'off_gp_4',
    operatorId: 'op_gp',
    title: 'GP 600 মিনিট অল নেটওয়ার্ক',
    category: 'minute',
    audience: 'all',
    price: 369,
    agentPrice: 335,
    agentCommission: 12,
    regularPrice: 450,
    validityLabel: '৩০ দিন',
    tag: 'জনপ্রিয়',
    order: 4,
    active: true,
  },
  // Robi
  {
    id: 'off_robi_1',
    operatorId: 'op_robi',
    title: 'Robi 40GB + 600 মিনিট ফ্যামিলি ড্রাইভ',
    category: 'bundle',
    audience: 'all',
    price: 499,
    agentPrice: 440,
    agentCommission: 18,
    regularPrice: 749,
    validityLabel: '৩০ দিন',
    tag: 'হট অফার',
    note: 'রবি সিমে সাথে সাথে অ্যাক্টিভ হবে।',
    order: 5,
    active: true,
  },
  {
    id: 'off_robi_2',
    operatorId: 'op_robi',
    title: 'Robi 60GB + 1000 মিনিট এজেন্ট কম্বো',
    category: 'bundle',
    audience: 'agent',
    price: 699,
    agentPrice: 615,
    agentCommission: 25,
    regularPrice: 999,
    validityLabel: '৩০ দিন',
    tag: 'এজেন্ট এক্সক্লুসিভ',
    note: 'এজেন্টদের জন্য সর্বোচ্চ লাভের মেগা কম্বো ড্রাইভ।',
    order: 6,
    active: true,
  },
  {
    id: 'off_robi_3',
    operatorId: 'op_robi',
    title: 'Robi 25GB হাই স্পিড ডাটা',
    category: 'internet',
    audience: 'all',
    price: 299,
    agentPrice: 268,
    agentCommission: 10,
    regularPrice: 399,
    validityLabel: '৩০ দিন',
    tag: 'ডিসকাউন্ট',
    order: 7,
    active: true,
  },
  {
    id: 'off_robi_4',
    operatorId: 'op_robi',
    title: 'Robi 500 মিনিট স্পেশাল প্যাক',
    category: 'minute',
    audience: 'all',
    price: 310,
    agentPrice: 279,
    agentCommission: 10,
    regularPrice: 380,
    validityLabel: '৩০ দিন',
    order: 8,
    active: true,
  },
  // Banglalink
  {
    id: 'off_bl_1',
    operatorId: 'op_bl',
    title: 'Banglalink 35GB + 400 মিনিট ড্রাইভ',
    category: 'bundle',
    audience: 'all',
    price: 449,
    agentPrice: 398,
    agentCommission: 15,
    regularPrice: 649,
    validityLabel: '৩০ দিন',
    tag: 'টপ পিক',
    order: 9,
    active: true,
  },
  {
    id: 'off_bl_2',
    operatorId: 'op_bl',
    title: 'Banglalink 55GB এজেন্ট ডাটা ধামাকা',
    category: 'internet',
    audience: 'agent',
    price: 499,
    agentPrice: 435,
    agentCommission: 20,
    regularPrice: 749,
    validityLabel: '৩০ দিন',
    tag: 'এজেন্ট স্পেশাল',
    order: 10,
    active: true,
  },
  {
    id: 'off_bl_3',
    operatorId: 'op_bl',
    title: 'Banglalink 15GB ৭ দিন প্যাক',
    category: 'internet',
    audience: 'all',
    price: 165,
    agentPrice: 148,
    agentCommission: 6,
    regularPrice: 229,
    validityLabel: '৭ দিন',
    tag: 'সাপ্তাহিক',
    order: 11,
    active: true,
  },
  {
    id: 'off_bl_4',
    operatorId: 'op_bl',
    title: 'Banglalink 350 মিনিট প্যাক',
    category: 'minute',
    audience: 'all',
    price: 215,
    agentPrice: 192,
    agentCommission: 8,
    regularPrice: 275,
    validityLabel: '৩০ দিন',
    order: 12,
    active: true,
  },
  // Airtel
  {
    id: 'off_airtel_1',
    operatorId: 'op_airtel',
    title: 'Airtel 45GB + 700 মিনিট ড্রাইভ প্যাক',
    category: 'bundle',
    audience: 'all',
    price: 519,
    agentPrice: 460,
    agentCommission: 18,
    regularPrice: 779,
    validityLabel: '৩০ দিন',
    tag: 'হট ড্রাইভ',
    order: 13,
    active: true,
  },
  {
    id: 'off_airtel_2',
    operatorId: 'op_airtel',
    title: 'Airtel 70GB সুপার এজেন্ট ডাটা',
    category: 'internet',
    audience: 'agent',
    price: 599,
    agentPrice: 525,
    agentCommission: 22,
    regularPrice: 899,
    validityLabel: '৩০ দিন',
    tag: 'এজেন্ট স্পেশাল',
    order: 14,
    active: true,
  },
  {
    id: 'off_airtel_3',
    operatorId: 'op_airtel',
    title: 'Airtel 20GB + 250 মিনিট',
    category: 'bundle',
    audience: 'all',
    price: 339,
    agentPrice: 305,
    agentCommission: 12,
    regularPrice: 449,
    validityLabel: '৩০ দিন',
    order: 15,
    active: true,
  },
  // Teletalk
  {
    id: 'off_tt_1',
    operatorId: 'op_tt',
    title: 'Teletalk 30GB + 300 মিনিট',
    category: 'bundle',
    audience: 'all',
    price: 349,
    agentPrice: 310,
    agentCommission: 12,
    regularPrice: 499,
    validityLabel: '৩০ দিন',
    tag: 'সাশ্রয়ী',
    order: 16,
    active: true,
  },
  {
    id: 'off_tt_2',
    operatorId: 'op_tt',
    title: 'Teletalk 50GB এজেন্ট স্পেশাল',
    category: 'internet',
    audience: 'agent',
    price: 429,
    agentPrice: 375,
    agentCommission: 18,
    regularPrice: 599,
    validityLabel: '৩০ দিন',
    tag: 'এজেন্ট স্পেশাল',
    order: 17,
    active: true,
  },
];

export const MAX_P2P_PAYMENT_ACCOUNTS = 3;

export function isCashPaymentMethodName(method: string): boolean {
  const m = method.trim().toLowerCase();
  return m === 'হাতে হাতে' || m === 'cash' || m === 'hand cash';
}

export function normalizeP2pPaymentAccounts(
  rawAccounts: unknown,
  fallbackNumber = ''
): P2pPaymentAccount[] {
  const list = Array.isArray(rawAccounts)
    ? rawAccounts
    : rawAccounts && typeof rawAccounts === 'object'
    ? Object.values(rawAccounts)
    : [];

  const cleaned: P2pPaymentAccount[] = [];
  for (let i = 0; i < list.length && cleaned.length < MAX_P2P_PAYMENT_ACCOUNTS; i++) {
    const item = list[i] as Partial<P2pPaymentAccount> | null | undefined;
    if (!item || typeof item !== 'object') continue;
    const method = String(item.method || '').trim().slice(0, 35);
    const accountType = String(item.accountType || 'Personal').trim().slice(0, 30);
    const countryTag = String(item.countryTag || '').trim().slice(0, 24);
    const accountNumber = String(item.accountNumber || fallbackNumber || '').trim().slice(0, 60);
    const instruction = String(item.instruction || '').trim().slice(0, 90);
    if (!method) continue;
    const isCash = isCashPaymentMethodName(method);
    if (!isCash && accountNumber.length < 3) continue;
    cleaned.push({
      id: String(item.id || `pay_${i + 1}`).trim().slice(0, 24),
      method,
      accountType: accountType || 'Personal',
      ...(countryTag ? { countryTag } : {}),
      accountNumber: accountNumber || (isCash ? 'Cash' : ''),
      ...(instruction ? { instruction } : {}),
    });
  }
  return cleaned;
}

export function resolveUserP2pAccounts(u?: {
  p2pPaymentAccounts?: P2pPaymentAccount[] | Record<string, P2pPaymentAccount>;
  p2pMethods?: string[];
  p2pAccountType?: string;
  p2pPayNumber?: string;
  phone?: string;
} | null): P2pPaymentAccount[] {
  if (!u) return [];
  const normalized = normalizeP2pPaymentAccounts(u.p2pPaymentAccounts, u.p2pPayNumber || u.phone || '');
  if (normalized.length > 0) return normalized;

  const fallbackMethods =
    u.p2pMethods && u.p2pMethods.length > 0 ? u.p2pMethods.slice(0, MAX_P2P_PAYMENT_ACCOUNTS) : [];
  const fallbackNum = (u.p2pPayNumber || u.phone || '').trim();
  const fallbackType = u.p2pAccountType || 'Personal';

  return fallbackMethods.map((method, idx) => ({
    id: `legacy_${idx + 1}`,
    method,
    accountType: fallbackType,
    accountNumber: isCashPaymentMethodName(method) ? method : fallbackNum,
  }));
}

export const DEPOSIT_METHOD_PRESETS: Array<{
  id: string;
  name: string;
  color: string;
  accountType: string;
  countryTag: string;
  currencyCode: string;
}> = [
  { id: 'paypal', name: 'PayPal', color: '#003087', accountType: 'Email / PayPal.Me', countryTag: 'Global', currencyCode: 'USD' },
  { id: 'wise', name: 'Wise', color: '#00b9ff', accountType: 'Email / Bank', countryTag: 'Global', currencyCode: 'USD/EUR' },
  { id: 'binance', name: 'Binance Pay', color: '#d97706', accountType: 'Pay ID / USDT', countryTag: 'Global', currencyCode: 'USDT' },
  { id: 'payoneer', name: 'Payoneer', color: '#ff4800', accountType: 'Global Account', countryTag: 'Global', currencyCode: 'USD' },
  { id: 'stripe', name: 'Stripe / Card', color: '#635bff', accountType: 'Payment Link', countryTag: 'Global', currencyCode: 'USD' },
  { id: 'bank_intl', name: 'Bank / SWIFT / IBAN', color: '#334155', accountType: 'IBAN / SWIFT', countryTag: 'International', currencyCode: 'MULTI' },
  { id: 'upi', name: 'UPI', color: '#0f766e', accountType: 'UPI ID', countryTag: 'India', currencyCode: 'INR' },
  { id: 'easypaisa', name: 'EasyPaisa / JazzCash', color: '#16a34a', accountType: 'Mobile Wallet', countryTag: 'Pakistan', currencyCode: 'PKR' },
  { id: 'bkash', name: 'bKash', color: '#e2136e', accountType: 'Personal', countryTag: 'Bangladesh', currencyCode: 'BDT' },
  { id: 'nagad', name: 'Nagad', color: '#f6921e', accountType: 'Personal', countryTag: 'Bangladesh', currencyCode: 'BDT' },
  { id: 'rocket', name: 'Rocket', color: '#8c3494', accountType: 'Personal', countryTag: 'Bangladesh', currencyCode: 'BDT' },
  { id: 'upay', name: 'Upay', color: '#0066b3', accountType: 'Personal', countryTag: 'Bangladesh', currencyCode: 'BDT' },
];

export function normalizeDepositMethods(raw: unknown): DepositPaymentMethod[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
    ? Object.values(raw)
    : [];

  const cleaned: DepositPaymentMethod[] = [];
  for (let i = 0; i < list.length && cleaned.length < 30; i++) {
    const item = list[i] as Partial<DepositPaymentMethod> | null | undefined;
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name || '').trim().slice(0, 40);
    if (!name) continue;
    const logoUrlRaw = String(item.logoUrl || '').trim().slice(0, 500);
    const safeLogoUrl =
      logoUrlRaw && /^https?:\/\//i.test(logoUrlRaw) ? logoUrlRaw : '';
    const instruction = String(item.instruction || '').trim().slice(0, 140);
    const countryTag = String(item.countryTag || '').trim().slice(0, 28);
    const currencyCode = String(item.currencyCode || '').trim().slice(0, 14);
    cleaned.push({
      id: String(item.id || `dep_${i + 1}`).trim().slice(0, 30),
      name,
      number: String(item.number || '').trim().slice(0, 90),
      accountType: String(item.accountType || 'Personal').trim().slice(0, 30),
      ...(countryTag ? { countryTag } : {}),
      ...(currencyCode ? { currencyCode } : {}),
      ...(safeLogoUrl ? { logoUrl: safeLogoUrl } : {}),
      color: String(item.color || '#7c3aed').trim().slice(0, 24),
      ...(instruction ? { instruction } : {}),
      active: item.active !== false,
    });
  }
  return cleaned;
}

export function resolveDepositMethods(
  cfg?: AppSettings | null,
  options?: { includeInactive?: boolean }
): DepositPaymentMethod[] {
  const includeInactive = Boolean(options?.includeInactive);

  if (cfg && cfg.depositPaymentMethods !== undefined && cfg.depositPaymentMethods !== null) {
    const list = normalizeDepositMethods(cfg.depositPaymentMethods);
    return includeInactive ? list : list.filter((m) => m.active !== false);
  }

  // Fallback for legacy settings before Admin saves custom depositPaymentMethods
  const legacy: DepositPaymentMethod[] = [
    {
      id: 'bkash',
      name: 'বিকাশ',
      number: String(cfg?.payBkash || '').trim(),
      accountType: 'পার্সোনাল',
      color: '#e2136e',
      active: true,
    },
    {
      id: 'nagad',
      name: 'নগদ',
      number: String(cfg?.payNagad || '').trim(),
      accountType: 'পার্সোনাল',
      color: '#f6921e',
      active: true,
    },
    {
      id: 'rocket',
      name: 'রকেট',
      number: String(cfg?.payRocket || '').trim(),
      accountType: 'পার্সোনাল',
      color: '#8c3494',
      active: true,
    },
    {
      id: 'bank',
      name: 'ব্যাংক',
      number: String(cfg?.payBank || '').trim(),
      accountType: 'ব্যাংক অ্যাকাউন্ট',
      color: '#475569',
      active: true,
    },
  ];
  return legacy;
}


