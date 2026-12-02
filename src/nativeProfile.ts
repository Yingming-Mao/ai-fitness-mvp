import {Capacitor} from '@capacitor/core';

export type TrainingProfile = {
  supabaseUrl: string;
  publishableKey: string;
  bridgeUrl?: string;
  nativeRedirect?: boolean;
};

function httpsUrl(value: unknown, originOnly: boolean): URL {
  if (typeof value !== 'string') throw new Error('配置中缺少 HTTPS 地址。');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search ||
      (originOnly && url.pathname !== '/')) throw new Error('训练服务需要有效的 HTTPS 地址。');
  return url;
}

function publicKey(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4096) return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) return false;
  try {
    return JSON.parse(atob(value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon';
  } catch { return false; }
}

export function parseProfile(value: unknown): TrainingProfile {
  if (!value || typeof value !== 'object') throw new Error('无法读取训练服务配置。');
  const input = value as Partial<TrainingProfile>;
  const supabaseUrl = httpsUrl(input.supabaseUrl, true).origin;
  if (!publicKey(input.publishableKey)) throw new Error('请使用训练服务的 publishable key 或旧版 anon key。');
  if (input.nativeRedirect !== undefined && typeof input.nativeRedirect !== 'boolean') throw new Error('nativeRedirect 应为布尔值。');
  const bridgeUrl = input.bridgeUrl ? httpsUrl(input.bridgeUrl, false).href : undefined;
  return {supabaseUrl, publishableKey:input.publishableKey, bridgeUrl, nativeRedirect:input.nativeRedirect === true};
}

export const isNative = Capacitor.isNativePlatform();
const profileKey = 'fitness:native:profile:v1';
const modeKey = 'fitness:native:mode';

function readProfile(): TrainingProfile | null {
  if (!isNative) return null;
  try {
    const saved = localStorage.getItem(profileKey);
    return parseProfile(saved ? JSON.parse(saved) : {
      supabaseUrl:import.meta.env.VITE_SUPABASE_URL,
      publishableKey:import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      bridgeUrl:import.meta.env.VITE_FITNESS_BRIDGE_URL,
      nativeRedirect:import.meta.env.VITE_FITNESS_NATIVE_REDIRECT === 'true',
    });
  } catch { return null; }
}

// Each document uses one immutable backend. Switching reloads before any new client or queue is opened.
export const nativeProfile = readProfile();

export function cloudKey(key: string) {
  return isNative ? 'fitness:native:' + (nativeProfile?.supabaseUrl ?? 'unconfigured') + ':' + key : key;
}

export function nativeMode() {
  const saved = localStorage.getItem(modeKey);
  return saved === 'setup' || saved === 'cloud' ? saved : 'local';
}

export function openNativeMode(mode: 'local' | 'cloud' | 'setup', profile?: TrainingProfile) {
  if (profile) localStorage.setItem(profileKey, JSON.stringify(parseProfile(profile)));
  localStorage.setItem(modeKey, mode);
  location.reload();
}
