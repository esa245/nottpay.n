export type AppLang = 'en' | 'bn';

export type FirestoreTimestamp =
  | { toMillis?: () => number; toDate?: () => Date }
  | Date
  | string
  | number
  | null
  | undefined;

export interface AppSettings {
  siteName?: string;
  tagline?: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  noticeText?: string;
  bannerAnim?: 'slide' | 'zoom' | 'flip' | 'fade' | string;
  bannerSpeed?: number;
  features?: Record<string, boolean>;
  minDeposit?: number;
  minRecharge?: number;
  minSend?: number;
  minCash?: number;
  sendFeePercent?: number;
  sendFeeMin?: number;
  cashFeePercent?: number;
  cashFeeMin?: number;
  signupBonus?: number;
  refSignupBonus?: number;
  referrerReward?: number;
  refCommissionPercent?: number;
  agentDepositBonusPercent?: number;
  agentMinBuy?: number;
  payBkash?: string;
  payNagad?: string;
  payRocket?: string;
  payBank?: string;
  depositPaymentMethods?: DepositPaymentMethod[];
  linkFacebook?: string;
  linkWebsite?: string;
  linkAgent?: string;
  linkTelegram?: string;
  linkWhatsapp?: string;
  supportPhone?: string;
  supportText?: string;
  maintenance?: boolean | string;
  maintenanceMsg?: string;
  smmApiUrl?: string;
  smmUsdRate?: number;
  smmMarkupPercent?: number;
  smmExtraPer1k?: number;
  rechargeApiUrl?: string;
  rechargeApiMethod?: 'post_form' | 'post_json' | 'get_query' | string;
  rechargeKeyField?: 'api_key' | 'key' | 'token' | 'bearer' | string;
  rechargeManualMode?: boolean;
  savingsMonthlyRate?: number;
  savingsMinAmount?: number;
}

export interface DepositPaymentMethod {
  id: string;
  name: string;
  number: string;
  accountType?: string;
  countryTag?: string;
  currencyCode?: string;
  logoUrl?: string;
  color?: string;
  instruction?: string;
  active?: boolean;
}

export interface P2pPaymentAccount {
  id: string;
  method: string;
  accountType?: string;
  countryTag?: string;
  accountNumber: string;
  instruction?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  role?: 'user' | 'agent' | string;
  agentStatus?: 'none' | 'pending' | 'approved' | 'rejected' | string;
  fullAddress?: string;
  shopName?: string;
  agentAppliedAt?: FirestoreTimestamp;
  balance: number;
  bonus: number;
  refCode: string;
  refBy?: string;
  blocked?: boolean;
  lastTx?: string;
  lastActiveAt?: number;
  activityCount?: number;
  p2pTradesCount?: number;
  p2pBuyOpen?: boolean;
  p2pSellOpen?: boolean;
  p2pRate?: number;
  p2pWalletPackage?: number;
  p2pRealPrice?: number;
  p2pTotalStock?: number;
  p2pMin?: number;
  p2pMax?: number;
  p2pMethods?: string[];
  p2pAccountType?: string;
  p2pPayNumber?: string;
  p2pPaymentAccounts?: P2pPaymentAccount[];
  p2pDeliveryTime?: string;
  p2pContactLink?: string;
  p2pNote?: string;
  p2pActiveAt?: number;
  savingsBalance?: number;
  savingsProfit?: number;
  savingsUpdatedAt?: number;
  savingsTotalEarned?: number;
  gigEarnedTotal?: number;
  gigOrdersDone?: number;
  createdAt?: FirestoreTimestamp;
}

export interface P2pUserSummary {
  id: string;
  name: string;
  phone: string;
  role?: 'user' | 'agent' | string;
  agentStatus?: string;
  shopName?: string;
  fullAddress?: string;
  blocked?: boolean;
  lastActiveAt?: number;
  activityCount?: number;
  p2pTradesCount?: number;
  p2pBuyOpen?: boolean;
  p2pSellOpen?: boolean;
  p2pRate?: number;
  p2pWalletPackage?: number;
  p2pRealPrice?: number;
  p2pTotalStock?: number;
  p2pMin?: number;
  p2pMax?: number;
  p2pMethods?: string[];
  p2pAccountType?: string;
  p2pPayNumber?: string;
  p2pPaymentAccounts?: P2pPaymentAccount[];
  p2pDeliveryTime?: string;
  p2pContactLink?: string;
  p2pNote?: string;
  p2pActiveAt?: number;
  createdAt?: FirestoreTimestamp;
}

export interface P2pTradeRecord {
  id: string;
  side: 'buy' | 'sell' | string;
  requesterUid: string;
  requesterName: string;
  requesterPhone: string;
  counterpartyUid: string;
  counterpartyName: string;
  counterpartyPhone: string;
  amount: number;
  realAmount?: number;
  payMethod: string;
  payNumber?: string;
  trxId?: string;
  note?: string;
  status: 'pending' | 'done' | 'rejected' | string;
  createdAt?: FirestoreTimestamp;
}

export interface P2pMessageRecord {
  id: string;
  chatId: string;
  senderUid: string;
  senderName: string;
  receiverUid: string;
  text: string;
  tradeId?: string;
  read?: boolean;
  createdAt: number;
}

export interface P2pChatParticipant {
  name: string;
  phone: string;
  lastReadAt?: number;
}

export interface P2pChatThread {
  chatId: string;
  participants: Record<string, P2pChatParticipant>;
  lastMessage?: string;
  lastSenderUid?: string;
  lastSenderName?: string;
  lastMessageAt?: number;
  unreadCount: number;
  tradeId?: string;
}

export interface P2pChatPartner {
  uid: string;
  name: string;
  phone: string;
  tradeId?: string;
}

export interface AppNotification {
  id: string;
  type: 'p2p_message' | 'p2p_trade' | string;
  title: string;
  body: string;
  chatId?: string;
  tradeId?: string;
  fromUid: string;
  fromName: string;
  fromPhone?: string;
  read?: boolean;
  createdAt: number;
}

export interface Operator {
  id: string;
  name: string;
  short?: string;
  logo?: string;
  color?: string;
  appLink?: string;
  order?: number;
  active?: boolean;
}

export interface Offer {
  id: string;
  operatorId: string;
  title: string;
  category: 'internet' | 'minute' | 'bundle' | string;
  audience?: 'all' | 'user' | 'agent' | string;
  price: number;
  agentPrice?: number;
  agentCommission?: number;
  regularPrice?: number;
  validityLabel?: string;
  tag?: string;
  note?: string;
  order?: number;
  active?: boolean;
}

export interface Banner {
  id: string;
  title?: string;
  subtitle?: string;
  buttonText?: string;
  imageUrl?: string;
  bg1?: string;
  bg2?: string;
  shine?: boolean;
  showTimer?: boolean;
  startAt?: string;
  endAt?: string;
  linkType?: 'none' | 'operator' | 'offers' | 'deposit' | 'refer' | 'recharge' | 'url' | string;
  linkValue?: string;
  order?: number;
  active?: boolean;
}

export interface Campaign {
  id: string;
  name: string;
  type: 'deposit' | 'recharge' | string;
  valueType: 'fixed' | 'percent' | string;
  value: number;
  minAmount?: number;
  maxBonus?: number;
  method?: string;
  operatorId?: string;
  startAt?: string;
  endAt?: string;
  active?: boolean;
}

export interface OrderRecord {
  id: string;
  uid: string;
  type: 'offer' | 'recharge' | 'sendmoney' | 'cashout' | 'service' | string;
  title?: string;
  operator?: string;
  number?: string;
  offerId?: string;
  sub?: string;
  method?: string;
  note?: string;
  amount: number;
  fee: number;
  total: number;
  paidBonus: number;
  paidMain: number;
  agentCommission?: number;
  buyerRole?: string;
  recipientUid?: string;
  recipientName?: string;
  smmOrderId?: string;
  smmServiceId?: string;
  smmQuantity?: number;
  smmStatus?: string;
  smmStartCount?: string;
  smmRemains?: string;
  rechargeTrxId?: string;
  rechargeStatus?: string;
  status: 'pending' | 'done' | 'rejected' | string;
  createdAt?: FirestoreTimestamp;
}

export interface SmmServiceItem {
  service: string;
  name: string;
  category: string;
  rate: number;
  providerRate: number;
  min: number;
  max: number;
  refill?: boolean;
  cancel?: boolean;
  dripfeed?: boolean;
  type?: string;
}

export interface DepositRecord {
  id: string;
  uid: string;
  amount: number;
  method: string;
  from: string;
  trxId: string;
  isAgentPurchase?: boolean;
  note?: string;
  status: 'pending' | 'done' | 'rejected' | string;
  createdAt?: FirestoreTimestamp;
}

export interface LedgerRecord {
  id: string;
  uid: string;
  type:
    | 'bonus'
    | 'refund'
    | 'referral'
    | 'adjust'
    | 'admin_credit'
    | 'admin_deduct'
    | 'cashback'
    | 'transfer_in'
    | 'agent_bonus'
    | 'agent_commission'
    | 'savings_deposit'
    | 'savings_profit'
    | 'savings_withdraw'
    | 'gig_income'
    | 'gig_refund'
    | string;
  amount: number;
  note?: string;
  createdAt?: FirestoreTimestamp;
}

export interface RecipientLookup {
  id: string;
  name: string;
  phone: string;
  blocked?: boolean;
}

export interface ReferralRecord {
  id: string;
  uid: string;
  refCode: string;
  name: string;
  phone: string;
  rewardAmount?: number;
  createdAt?: FirestoreTimestamp;
}

export interface ShareFeedItem {
  id: string;
  uid: string;
  userName: string;
  refCode: string;
  message: string;
  channel?: string;
  createdAt?: FirestoreTimestamp;
}

export interface SupportTicketRecord {
  id: string;
  uid: string;
  userName: string;
  userPhone: string;
  category: string;
  subject?: string;
  message: string;
  screenshotData?: string;
  status: 'pending' | 'analyzing' | 'resolved' | 'rejected' | string;
  adminAnalysis?: string;
  adminReply?: string;
  analyzedAt?: number;
  createdAt?: FirestoreTimestamp;
}

export interface TxItem {
  id: string;
  t: number;
  icon: 'gift' | 'phone' | 'swap' | 'cash' | 'bulb' | 'wallet' | 'out' | 'zap';
  col: string;
  title: string;
  sub: string;
  amt: number;
  st: string;
  ts: FirestoreTimestamp;
}

export type GigCategory = 'recharge' | 'offer' | 'game' | 'gift';

export interface UserGig {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerPhone: string;
  sellerIsAgent?: boolean;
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
  ordersCount?: number;
  completedCount?: number;
  earnedTotal?: number;
  active: boolean;
  createdAt?: FirestoreTimestamp;
  updatedAt?: number;
}

export interface GigOrder {
  id: string;
  gigId: string;
  gigTitle: string;
  category: GigCategory;
  subBrand: string;
  buyerUid: string;
  buyerName: string;
  buyerPhone: string;
  sellerUid: string;
  sellerName: string;
  sellerPhone: string;
  targetInput: string;
  buyerNote?: string;
  buyerOrderId?: string;
  amount: number;
  realCashAmount?: number;
  paidBonus: number;
  paidMain: number;
  deliveryProof?: string;
  status: 'pending' | 'done' | 'rejected' | string;
  createdAt?: FirestoreTimestamp;
  resolvedAt?: number;
}

export type RoutePath =
  | { page: 'home' }
  | { page: 'offers'; operatorId?: string }
  | { page: 'agentOffers' }
  | { page: 'agentBuy' }
  | { page: 'recharge' }
  | { page: 'send' }
  | { page: 'cashout' }
  | { page: 'deposit' }
  | { page: 'savings' }
  | { page: 'gigs'; category?: GigCategory | 'all' }
  | { page: 'smm' }
  | { page: 'svc'; serviceKey: 'bill' | 'game' | 'gift' }
  | { page: 'statement' }
  | { page: 'support' }
  | { page: 'refer' }
  | { page: 'myusers' }
  | { page: 'profile' }
  | { page: 'admin' };
