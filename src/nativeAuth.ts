import type {TrainingProfile} from './nativeProfile';

export const nativeCallback = 'io.github.yingmingmao.aifitness://auth/callback';
const validFor = 60 * 60 * 1000;
type Attempt = {email: string; issuedAt: number; verifier?: string};

function pendingKey(profile: TrainingProfile) {
  return 'fitness:native:email:' + profile.supabaseUrl;
}

export function pendingLogin(profile: TrainingProfile): Attempt | null {
  const key = pendingKey(profile);
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    if (value && typeof value.email === 'string' && Number.isFinite(value.issuedAt) &&
        value.issuedAt <= Date.now() && Date.now() - value.issuedAt < validFor) return value;
  } catch { /* Replace outdated or malformed attempts on the next login. */ }
  localStorage.removeItem(key);
  return null;
}

export function cancelLogin(profile: TrainingProfile) { localStorage.removeItem(pendingKey(profile)); }

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function authRequest(profile: TrainingProfile, path: string, body: object) {
  let response: Response;
  try {
    response = await fetch(profile.supabaseUrl + '/auth/v1/' + path, {
      method:'POST', credentials:'omit', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
      headers:{apikey:profile.publishableKey, 'Content-Type':'application/json'},
      body:JSON.stringify(body),
    });
  } catch { throw new Error('暂时无法连接训练服务，请检查网络后重试。'); }
  if (response.status === 429) throw new Error('邮件请求过于频繁，请稍后重试。');
  if (!response.ok) throw new Error('训练服务未接受此次登录。请确认邮件来自最近一次请求，必要时重新发送。');
  return response.json();
}

export async function requestEmail(profile: TrainingProfile, address: string) {
  const email = address.trim().toLowerCase();
  const attempt: Attempt = {email, issuedAt:Date.now()};
  let challenge: string | undefined;
  let path = 'otp';
  if (profile.nativeRedirect) {
    attempt.verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    challenge = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(attempt.verifier))));
    path += '?redirect_to=' + encodeURIComponent(nativeCallback);
  }
  await authRequest(profile, path, {email, create_user:true, code_challenge:challenge, code_challenge_method:challenge ? 's256' : undefined});
  localStorage.setItem(pendingKey(profile), JSON.stringify(attempt));
  return attempt;
}

export function callbackCode(link: string): string | null {
  if (!link.startsWith(nativeCallback + '?')) return null;
  const url = new URL(link);
  const entries = Array.from(url.searchParams);
  if (url.hash || entries.length !== 1 || entries[0][0] !== 'code') return null;
  return /^[A-Za-z0-9_-]{16,256}$/.test(entries[0][1]) ? entries[0][1] : null;
}

export function emailProof(input: string, profile: TrainingProfile, email: string) {
  const value = input.trim();
  if (/^\d{6,10}$/.test(value)) return {type:'email', email, token:value};
  const invalid = new Error('请粘贴此训练服务邮件中的原始登录链接，或输入邮件里的数字验证码。');
  let url: URL;
  try { url = new URL(value); } catch { throw invalid; }
  const type = url.searchParams.get('type');
  const hashes = [...url.searchParams.getAll('token'), ...url.searchParams.getAll('token_hash')];
  if (url.origin !== profile.supabaseUrl || url.pathname !== '/auth/v1/verify' || url.username || url.password || url.hash ||
      url.searchParams.getAll('type').length !== 1 || !type || !['email','magiclink','signup'].includes(type) ||
      hashes.length !== 1 || !/^[A-Za-z0-9_-]{16,512}$/.test(hashes[0])) throw invalid;
  return {type, token_hash:hashes[0]};
}

type Credentials = {access_token: string; refresh_token: string};

export async function completeLogin(profile: TrainingProfile, input: string, fromCallback: boolean, install: (tokens: Credentials) => Promise<void>) {
  const attempt = pendingLogin(profile);
  if (!attempt) throw new Error('请先在这台设备上发送登录邮件。');
  let result;
  if (fromCallback) {
    const code = callbackCode(input);
    if (!code || !profile.nativeRedirect || !attempt.verifier) throw new Error('此回调与当前登录请求不符。');
    result = await authRequest(profile, 'token?grant_type=pkce', {auth_code:code, code_verifier:attempt.verifier});
  } else {
    result = await authRequest(profile, 'verify', emailProof(input, profile, attempt.email));
  }
  if (pendingLogin(profile)?.issuedAt !== attempt.issuedAt || result.user?.email?.toLowerCase() !== attempt.email ||
      typeof result.access_token !== 'string' || !result.access_token ||
      typeof result.refresh_token !== 'string' || !result.refresh_token) {
    throw new Error('邮件中的账号与本次登录请求不一致，请重新发送登录邮件。');
  }
  await install({access_token:result.access_token, refresh_token:result.refresh_token});
  cancelLogin(profile);
}
