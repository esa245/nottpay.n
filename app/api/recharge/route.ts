import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_EMAIL, FIREBASE_CONFIG } from '@/lib/firebaseConfig';
import { bestCampaign } from '@/lib/constants';
import type { AppSettings, Campaign, OrderRecord, UserProfile } from '@/lib/types';

interface VerifiedUser {
  uid: string;
  email: string;
  idToken: string;
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) {
    return true;
  }
  return false;
}

function validateRechargeApiUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function verifyFirebaseBearer(req: NextRequest): Promise<VerifiedUser | null> {
  const authHeader = req.headers.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const idToken = match[1].trim();
  if (!idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return {
      uid: u.localId,
      email: (u.email || '').toLowerCase(),
      idToken,
    };
  } catch {
    return null;
  }
}

async function rtdbGet<T>(path: string, idToken: string): Promise<T | null> {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const base = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/${clean ? `${clean}.json` : '.json'}`;
  const res = await fetch(`${base}?auth=${encodeURIComponent(idToken)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return (await res.json()) as T | null;
}

async function rtdbPatch(path: string, updates: Record<string, unknown>, idToken: string): Promise<boolean> {
  const clean = path.replace(/^\/+|\/+$/g, '');
  const base = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/${clean ? `${clean}.json` : '.json'}`;
  const res = await fetch(`${base}?auth=${encodeURIComponent(idToken)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
    cache: 'no-store',
  });
  return res.ok;
}

type ApiMethod = 'post_form' | 'post_json' | 'get_query';
type KeyField = 'api_key' | 'key' | 'token' | 'bearer';

async function resolveRechargeConfig(idToken: string): Promise<{
  apiKey: string;
  apiUrl: string | null;
  rawUrl: string;
  apiMethod: ApiMethod;
  keyField: KeyField;
  manualMode: boolean;
  minRecharge: number;
  missingReason?: 'missing_key' | 'missing_url' | 'invalid_url';
}> {
  const apiKey = (process.env.RECHARGE_API_KEY || '').trim();
  const settings = await rtdbGet<AppSettings>('settings/app', idToken);
  const rawUrl = (process.env.RECHARGE_API_URL || settings?.rechargeApiUrl || '').trim();
  const apiMethodRaw = settings?.rechargeApiMethod || 'post_form';
  const apiMethod: ApiMethod =
    apiMethodRaw === 'post_json' || apiMethodRaw === 'get_query' ? apiMethodRaw : 'post_form';
  const keyFieldRaw = settings?.rechargeKeyField || 'api_key';
  const keyField: KeyField =
    keyFieldRaw === 'key' || keyFieldRaw === 'token' || keyFieldRaw === 'bearer'
      ? keyFieldRaw
      : 'api_key';
  const manualMode = Boolean(settings?.rechargeManualMode);
  const minRecharge = Math.max(10, Number(settings?.minRecharge) || 10);

  if (!apiKey) {
    return {
      apiKey: '',
      apiUrl: null,
      rawUrl,
      apiMethod,
      keyField,
      manualMode,
      minRecharge,
      missingReason: 'missing_key',
    };
  }
  if (!rawUrl) {
    return {
      apiKey,
      apiUrl: null,
      rawUrl,
      apiMethod,
      keyField,
      manualMode,
      minRecharge,
      missingReason: 'missing_url',
    };
  }
  const validUrl = validateRechargeApiUrl(rawUrl);
  if (!validUrl) {
    return {
      apiKey,
      apiUrl: null,
      rawUrl,
      apiMethod,
      keyField,
      manualMode,
      minRecharge,
      missingReason: 'invalid_url',
    };
  }
  return { apiKey, apiUrl: validUrl, rawUrl, apiMethod, keyField, manualMode, minRecharge };
}

async function callRechargeProvider(
  apiUrl: string,
  apiKey: string,
  apiMethod: ApiMethod,
  keyField: KeyField,
  params: Record<string, string | number>
): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  const payload: Record<string, string | number> = { ...params };
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (keyField === 'bearer') {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    payload[keyField] = apiKey;
  }

  try {
    let res: Response;
    if (apiMethod === 'get_query') {
      const target = new URL(apiUrl);
      for (const [k, v] of Object.entries(payload)) {
        target.searchParams.set(k, String(v));
      }
      res = await fetch(target.toString(), {
        method: 'GET',
        headers,
        cache: 'no-store',
      });
    } else if (apiMethod === 'post_json') {
      headers['Content-Type'] = 'application/json';
      res = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        cache: 'no-store',
      });
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const body = new URLSearchParams();
      for (const [k, v] of Object.entries(payload)) {
        body.set(k, String(v));
      }
      res = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: body.toString(),
        cache: 'no-store',
      });
    }

    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      const snippet = text.trim().slice(0, 120);
      if (!res.ok) {
        return { ok: false, error: `রিচার্জ API HTTP ${res.status}${snippet ? `: ${snippet}` : ''}` };
      }
      return { ok: false, error: 'রিচার্জ প্রোভাইডার থেকে সঠিক JSON রেসপন্স পাওয়া যায়নি' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'রিচার্জ প্রোভাইডার রেসপন্স সঠিক নয়' };
    }

    const obj = parsed as Record<string, unknown>;
    if (!res.ok) {
      const msg = obj.message || obj.error || obj.msg || `রিচার্জ API HTTP ${res.status}`;
      return { ok: false, data: obj, error: String(msg) };
    }

    return { ok: true, data: obj };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'রিচার্জ API সংযোগ ব্যর্থ' };
  }
}

function interpretProviderResponse(data: Record<string, unknown>): {
  outcome: 'done' | 'pending' | 'failed';
  trxId?: string;
  statusText: string;
  message?: string;
} {
  const errField = data.error;
  if (errField && errField !== false && errField !== 0) {
    return {
      outcome: 'failed',
      statusText: 'Failed',
      message: typeof errField === 'string' ? errField : String(data.message || 'রিচার্জ ব্যর্থ হয়েছে'),
    };
  }

  if (data.success === false) {
    return {
      outcome: 'failed',
      statusText: 'Failed',
      message: String(data.message || data.msg || 'রিচার্জ ব্যর্থ হয়েছে'),
    };
  }

  const rawStatus = String(data.status ?? data.state ?? (data.success === true ? 'success' : '')).trim();
  const lower = rawStatus.toLowerCase();

  const trxRaw =
    data.trxid ??
    data.trx_id ??
    data.transaction_id ??
    data.order_id ??
    data.reference_id ??
    data.id;
  const trxId = trxRaw !== undefined && trxRaw !== null ? String(trxRaw).trim() : undefined;

  if (['failed', 'fail', 'error', 'rejected', 'cancelled', 'canceled', 'false', '0'].includes(lower)) {
    return {
      outcome: 'failed',
      trxId,
      statusText: rawStatus || 'Failed',
      message: String(data.message || data.msg || 'রিচার্জ প্রোভাইডার অর্ডারটি গ্রহণ করেনি'),
    };
  }

  if (['pending', 'processing', 'queued', 'submitted', 'in_progress', 'wait', 'waiting'].includes(lower)) {
    return {
      outcome: 'pending',
      trxId,
      statusText: rawStatus || 'Pending',
      message: data.message ? String(data.message) : undefined,
    };
  }

  if (['success', 'ok', 'completed', 'complete', 'done', 'accepted', 'true', '1'].includes(lower) || data.success === true) {
    return {
      outcome: 'done',
      trxId,
      statusText: rawStatus || 'Success',
      message: data.message ? String(data.message) : undefined,
    };
  }

  // Fallback when response had no error & ok HTTP status
  if (trxId) {
    return {
      outcome: 'pending',
      trxId,
      statusText: rawStatus || 'Submitted',
      message: data.message ? String(data.message) : undefined,
    };
  }

  return {
    outcome: 'failed',
    statusText: rawStatus || 'Unknown',
    message: String(data.message || data.msg || 'অজানা রিচার্জ API রেসপন্স'),
  };
}

export async function GET(req: NextRequest) {
  const user = await verifyFirebaseBearer(req);
  if (!user) {
    return NextResponse.json({ error: 'অননুমোদিত অ্যাক্সেস — আগে লগইন করুন' }, { status: 401 });
  }

  const action = req.nextUrl.searchParams.get('action') || 'config';
  const cfg = await resolveRechargeConfig(user.idToken);

  if (action === 'provider_balance') {
    const profile = await rtdbGet<UserProfile>(`users/${user.uid}`, user.idToken);
    const isAdmin = user.email === ADMIN_EMAIL || profile?.role === 'admin';
    if (!isAdmin) {
      return NextResponse.json({ error: 'শুধুমাত্র এডমিন দেখতে পারবেন' }, { status: 403 });
    }
    if (!cfg.apiKey || !cfg.apiUrl) {
      return NextResponse.json({
        configured: false,
        reason: cfg.missingReason || 'missing_url',
        error:
          cfg.missingReason === 'missing_key'
            ? 'Secrets-এ RECHARGE_API_KEY সেট করা নেই'
            : cfg.missingReason === 'invalid_url'
            ? 'সঠিক https:// রিচার্জ API URL দিন'
            : 'এডমিন সেটিংস থেকে রিচার্জ API URL সেট করুন',
      });
    }

    const res = await callRechargeProvider(cfg.apiUrl, cfg.apiKey, cfg.apiMethod, cfg.keyField, {
      action: 'balance',
    });
    if (!res.ok || !res.data) {
      return NextResponse.json({ configured: true, error: res.error || 'ব্যালেন্স পাওয়া যায়নি' }, { status: 502 });
    }
    const bal = res.data.balance ?? res.data.wallet ?? res.data.amount ?? res.data.credit;
    if (bal === undefined) {
      return NextResponse.json({
        configured: true,
        error: String(res.data.message || res.data.error || 'ব্যালেন্স তথ্য পাওয়া যায়নি'),
      });
    }
    return NextResponse.json({
      configured: true,
      balance: String(bal),
      currency: String(res.data.currency || 'BDT'),
    });
  }

  return NextResponse.json({
    configured: Boolean(cfg.apiKey && cfg.apiUrl),
    hasKey: Boolean(cfg.apiKey),
    hasUrl: Boolean(cfg.apiUrl),
    reason: cfg.missingReason,
    manualMode: cfg.manualMode,
  });
}

export async function POST(req: NextRequest) {
  const user = await verifyFirebaseBearer(req);
  if (!user) {
    return NextResponse.json({ error: 'অননুমোদিত অ্যাক্সেস — আগে লগইন করুন' }, { status: 401 });
  }

  let body: {
    operatorId?: string;
    operatorName?: string;
    operatorShort?: string;
    number?: string;
    simType?: string;
    amount?: number;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'সঠিক JSON ডাটা পাঠান' }, { status: 400 });
  }

  const number = String(body.number || '').trim().replace(/^\+?88/, '');
  const amount = Math.floor(Number(body.amount) || 0);
  const operatorId = String(body.operatorId || '').trim().slice(0, 60);
  const operatorName = String(body.operatorName || 'Mobile').trim().slice(0, 60);
  const operatorShort = String(body.operatorShort || operatorName).trim().slice(0, 20);
  const simTypeRaw = String(body.simType || 'প্রিপেইড').trim();
  const isPostpaid = /post|পোস্ট/i.test(simTypeRaw);
  const simTypeBn = isPostpaid ? 'পোস্টপেইড' : 'প্রিপেইড';
  const simTypeEn = isPostpaid ? 'postpaid' : 'prepaid';

  if (!/^01[3-9]\d{8}$/.test(number)) {
    return NextResponse.json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন' }, { status: 400 });
  }

  const cfg = await resolveRechargeConfig(user.idToken);
  if (!(amount >= cfg.minRecharge) || amount > 50000) {
    return NextResponse.json(
      { error: `রিচার্জের পরিমাণ ৳${cfg.minRecharge} থেকে ৳50,000-এর মধ্যে হতে হবে` },
      { status: 400 }
    );
  }

  if (!cfg.manualMode && (!cfg.apiKey || !cfg.apiUrl)) {
    return NextResponse.json(
      {
        error:
          cfg.missingReason === 'missing_key'
            ? 'রিচার্জ API Key (RECHARGE_API_KEY) সার্ভারের Secrets-এ সেট করা নেই'
            : cfg.missingReason === 'invalid_url'
            ? 'সঠিক https:// রিচার্জ প্রোভাইডার API URL দিন'
            : 'রিচার্জ প্রোভাইডার API URL এখনো সেট করা হয়নি — এডমিন সেটিংস থেকে URL দিন',
      },
      { status: 400 }
    );
  }

  const profile = await rtdbGet<UserProfile>(`users/${user.uid}`, user.idToken);
  if (!profile) {
    return NextResponse.json({ error: 'ইউজার প্রোফাইল পাওয়া যায়নি' }, { status: 404 });
  }
  if (profile.blocked) {
    return NextResponse.json({ error: 'আপনার অ্যাকাউন্ট ব্লক করা আছে' }, { status: 403 });
  }

  const mainBal = Number(profile.balance) || 0;
  const bonusBal = Number(profile.bonus) || 0;
  if (mainBal + bonusBal < amount) {
    return NextResponse.json(
      { error: 'পর্যাপ্ত ব্যালেন্স নেই। আগে অ্যাড মানি করুন।' },
      { status: 400 }
    );
  }

  const useBonus = Number(Math.min(bonusBal, amount).toFixed(2));
  const useMain = Number((amount - useBonus).toFixed(2));
  const orderId = `rch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const deducted = await rtdbPatch(
    '',
    {
      [`users/${user.uid}/balance`]: Number((mainBal - useMain).toFixed(2)),
      [`users/${user.uid}/bonus`]: Number((bonusBal - useBonus).toFixed(2)),
      [`users/${user.uid}/lastTx`]: orderId,
      [`users/${user.uid}/lastActiveAt`]: Date.now(),
      [`users/${user.uid}/activityCount`]: (Number(profile.activityCount) || 0) + 1,
      [`orders/${orderId}`]: {
        uid: user.uid,
        type: 'recharge',
        title: `${operatorName} রিচার্জ`,
        operator: operatorName,
        number,
        sub: simTypeBn,
        amount,
        fee: 0,
        total: amount,
        paidBonus: useBonus,
        paidMain: useMain,
        rechargeStatus: cfg.manualMode ? 'Pending' : 'Submitting',
        status: 'pending',
        createdAt: Date.now(),
      } satisfies Omit<OrderRecord, 'id'>,
    },
    user.idToken
  );

  if (!deducted) {
    return NextResponse.json({ error: 'ব্যালেন্স কাটতে সমস্যা হয়েছে' }, { status: 500 });
  }

  if (cfg.manualMode || !cfg.apiUrl || !cfg.apiKey) {
    return NextResponse.json({
      ok: true,
      mode: 'manual',
      status: 'pending',
      orderId,
    });
  }

  const apiRes = await callRechargeProvider(cfg.apiUrl, cfg.apiKey, cfg.apiMethod, cfg.keyField, {
    action: 'recharge',
    number,
    amount,
    operator: operatorShort,
    operator_name: operatorName,
    type: simTypeEn,
    sim_type: simTypeEn,
    order_id: orderId,
    reference: orderId,
  });

  if (!apiRes.ok || !apiRes.data) {
    await rtdbPatch(
      '',
      {
        [`users/${user.uid}/balance`]: mainBal,
        [`users/${user.uid}/bonus`]: bonusBal,
        [`orders/${orderId}/status`]: 'rejected',
        [`orders/${orderId}/rechargeStatus`]: apiRes.error || 'Failed',
      },
      user.idToken
    );
    return NextResponse.json(
      { error: apiRes.error || 'রিচার্জ প্রসেস করা যায়নি — টাকা ফেরত দেওয়া হয়েছে' },
      { status: 502 }
    );
  }

  const interpreted = interpretProviderResponse(apiRes.data);

  if (interpreted.outcome === 'failed') {
    await rtdbPatch(
      '',
      {
        [`users/${user.uid}/balance`]: mainBal,
        [`users/${user.uid}/bonus`]: bonusBal,
        [`orders/${orderId}/status`]: 'rejected',
        [`orders/${orderId}/rechargeStatus`]: interpreted.message || interpreted.statusText,
        ...(interpreted.trxId ? { [`orders/${orderId}/rechargeTrxId`]: interpreted.trxId } : {}),
      },
      user.idToken
    );
    return NextResponse.json(
      { error: interpreted.message || 'রিচার্জ ব্যর্থ হয়েছে — টাকা ফেরত দেওয়া হয়েছে' },
      { status: 502 }
    );
  }

  if (interpreted.outcome === 'done') {
    let cashbackBonus = 0;
    try {
      const campsObj = await rtdbGet<Record<string, Omit<Campaign, 'id'>>>('campaigns', user.idToken);
      if (campsObj && typeof campsObj === 'object') {
        const camps: Campaign[] = Object.entries(campsObj)
          .filter(([, c]) => c && typeof c === 'object')
          .map(([id, c]) => ({ id, ...c }));
        const best = bestCampaign(camps, 'recharge', amount, { operatorId });
        if (best && best.bonus > 0) {
          cashbackBonus = best.bonus;
        }
      }
    } catch {
      // ignore cashback lookup errors
    }

    const finalUpdates: Record<string, unknown> = {
      [`orders/${orderId}/status`]: 'done',
      [`orders/${orderId}/rechargeStatus`]: interpreted.statusText,
    };
    if (interpreted.trxId) {
      finalUpdates[`orders/${orderId}/rechargeTrxId`] = interpreted.trxId;
    }
    if (cashbackBonus > 0) {
      const ledgerId = `cb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      finalUpdates[`users/${user.uid}/bonus`] = Number((bonusBal - useBonus + cashbackBonus).toFixed(2));
      finalUpdates[`ledger/${ledgerId}`] = {
        uid: user.uid,
        type: 'cashback',
        amount: cashbackBonus,
        note: `রিচার্জ ক্যাশব্যাক (${number})`,
        createdAt: Date.now(),
      };
    }
    await rtdbPatch('', finalUpdates, user.idToken);

    return NextResponse.json({
      ok: true,
      status: 'done',
      orderId,
      trxId: interpreted.trxId,
      cashbackBonus,
    });
  }

  await rtdbPatch(
    `orders/${orderId}`,
    {
      rechargeStatus: interpreted.statusText,
      ...(interpreted.trxId ? { rechargeTrxId: interpreted.trxId } : {}),
    },
    user.idToken
  );

  return NextResponse.json({
    ok: true,
    status: 'pending',
    orderId,
    trxId: interpreted.trxId,
  });
}
