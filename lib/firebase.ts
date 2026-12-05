'use client';

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  get,
  getDatabase,
  ref,
  remove,
  set,
  update,
  type Database,
} from 'firebase/database';

import { FIREBASE_CONFIG } from './firebaseConfig';

export { FIREBASE_CONFIG };

export const EMAIL_DOMAIN = '@tel.app';

export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);

function createAuth(): Auth {
  if (typeof window === 'undefined') {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        indexedDBLocalPersistence,
        browserSessionPersistence,
      ],
    });
  } catch {
    return getAuth(app);
  }
}

export const auth: Auth = createAuth();
export const rtdb: Database = getDatabase(app, FIREBASE_CONFIG.databaseURL);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface DatabaseErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export function buildDatabaseErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): DatabaseErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
    },
    operationType,
    path,
  };
}

export function sanitizeForRtdb<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForRtdb(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForRtdb(v);
      }
    }
    return out as T;
  }
  return value;
}

async function getRtdbRestUrl(path: string): Promise<string> {
  const cleanPath = path.replace(/^\/+|\/+$/g, '');
  const base = `${FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '')}/${cleanPath ? `${cleanPath}.json` : '.json'}`;
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      return `${base}?auth=${encodeURIComponent(token)}`;
    }
  } catch {
    // ignore token fetch error
  }
  return base;
}

async function restRequest(
  method: 'GET' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown
): Promise<unknown> {
  const url = await getRtdbRestUrl(path);
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(txt || `RTDB HTTP ${res.status}`);
  }
  return res.json().catch(() => null);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('RTDB_TIMEOUT')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Writes data via RTDB SDK and guarantees persistence via HTTPS REST fallback
 * if WebSocket is blocked or slow in sandboxed browser/iframe networks.
 */
export async function rtdbWriteSet(path: string, data: unknown): Promise<void> {
  const clean = sanitizeForRtdb(data);
  try {
    await withTimeout(set(ref(rtdb, path), clean), 2500);
  } catch (err) {
    if (err instanceof Error && err.message === 'RTDB_TIMEOUT') {
      await restRequest('PUT', path, clean);
      return;
    }
    try {
      await restRequest('PUT', path, clean);
    } catch {
      throw err;
    }
  }
}

export async function rtdbWriteUpdate(
  path: string,
  updates: Record<string, unknown>
): Promise<void> {
  const clean = sanitizeForRtdb(updates);
  try {
    await withTimeout(update(ref(rtdb, path), clean), 2500);
  } catch (err) {
    if (err instanceof Error && err.message === 'RTDB_TIMEOUT') {
      await restRequest('PATCH', path, clean);
      return;
    }
    try {
      await restRequest('PATCH', path, clean);
    } catch {
      throw err;
    }
  }
}

export async function rtdbWriteRemove(path: string): Promise<void> {
  try {
    await withTimeout(remove(ref(rtdb, path)), 2500);
  } catch (err) {
    if (err instanceof Error && err.message === 'RTDB_TIMEOUT') {
      await restRequest('DELETE', path);
      return;
    }
    try {
      await restRequest('DELETE', path);
    } catch {
      throw err;
    }
  }
}

export async function rtdbReadOnce<T = unknown>(path: string): Promise<T | null> {
  try {
    const snap = await withTimeout(get(ref(rtdb, path)), 2500);
    return snap.exists() ? (snap.val() as T) : null;
  } catch {
    return (await restRequest('GET', path)) as T | null;
  }
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  connectionTested = true;
  try {
    await rtdbReadOnce('settings/app');
  } catch (error) {
    console.warn('Realtime Database connection check:', error);
  }
}
