import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseProfile} from '../src/nativeProfile.ts';
import {requestEmail, completeLogin, callbackCode, nativeCallback, pendingLogin, cancelLogin, emailProof} from '../src/nativeAuth.ts';

const profile = {supabaseUrl:'https://training.example.org', publishableKey:'sb_publishable_example'};
const email = 'athlete@example.org';
const hash = 'a'.repeat(64);
const mockSession = {access_token:'test-access',refresh_token:'test-refresh',user:{email}};
const keyWithRole = role => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({role})).toString('base64url') + '.abc';
const replies = [];
const requests = [];
const storage = new Map();
beforeEach(() => {
  replies.length = 0; requests.length = 0; storage.clear();
  globalThis.localStorage = {getItem:k => storage.get(k) ?? null, setItem:(k,v) => storage.set(k,v), removeItem:k => storage.delete(k)};
  globalThis.fetch = async (url, options) => {
    requests.push({url, body:JSON.parse(options.body), options});
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.apikey, profile.publishableKey);
    assert.ok(replies.length, 'unexpected network request');
    return Response.json(replies.shift());
  };
});

test('accepts public profiles and rejects secret keys and ambiguous hosts', () => {
  assert.equal(parseProfile({...profile, publishableKey:keyWithRole('anon')}).supabaseUrl, profile.supabaseUrl);
  assert.equal(parseProfile({...profile, nativeRedirect:true}).nativeRedirect, true);
  for (const publishableKey of [keyWithRole('service_role'), keyWithRole('authenticated'), 'sb_secret_example', 'test', '', true]) {
    assert.throws(() => parseProfile({...profile, publishableKey}));
  }
  for (const supabaseUrl of ['http://example.org', 'javascript:alert(1)', 'https://user:pass@example.org', 'https://example.org/auth', 'https://example.org/?token=x']) {
    assert.throws(() => parseProfile({...profile, supabaseUrl}));
  }
  assert.throws(() => parseProfile({...profile, bridgeUrl:'data:text/plain,login'}));
  assert.throws(() => parseProfile({...profile, nativeRedirect:'false'}));
});

test('manually verifies an original email link without following links or using tokens from fragments', async () => {
  replies.push({}, mockSession);
  await requestEmail(profile, ' Athlete@EXAMPLE.org ');
  const link = profile.supabaseUrl + '/auth/v1/verify?type=magiclink&token=' + hash + '&redirect_to=https%3A%2F%2Fsite.example.org';
  const installed = [];
  await completeLogin(profile, link, false, async tokens => installed.push(tokens));
  assert.deepEqual(requests.map(r => r.url), [profile.supabaseUrl+'/auth/v1/otp', profile.supabaseUrl+'/auth/v1/verify']);
  assert.deepEqual(requests[1].body, {type:'magiclink',token_hash:hash});
  assert.deepEqual(installed, [{access_token:mockSession.access_token, refresh_token:mockSession.refresh_token}]);
  assert.equal(pendingLogin(profile), null);
  for (const unsafe of [link.replace('training.example.org','foreign.example.org'), link.replace('magiclink','recovery'), link+'#access_token=token', link.replace('/verify?', '/verify/evil?'), link+'&token='+hash]) {
    assert.throws(() => emailProof(unsafe, profile, email));
  }
});

test('numeric OTP is bound to the originally requested email and backend', async () => {
  replies.push({}, {...mockSession,user:{email:'other@example.org'}});
  await requestEmail(profile, email);
  const other = {...profile, supabaseUrl:'https://other.example.org'};
  await assert.rejects(completeLogin(other, '123456', false, assert.fail));
  await assert.rejects(completeLogin(profile, '123456', false, assert.fail));
  assert.deepEqual(requests[1].body, {type:'email',email,token:'123456'});
  assert.equal(requests.length, 2);
  cancelLogin(profile);
  assert.equal(pendingLogin(profile), null);
});

test('native callbacks exchange only an exact-route code with the original per-request S256 verifier', async () => {
  const configured = {...profile, nativeRedirect:true};
  const code = 'aaaaaaaa-1234-4123-b123-aaaaaaaaaaaa';
  const callback = nativeCallback + '?code=' + code;
  for (const link of [nativeCallback+'-bad?code='+code, callback+'#access_token=abc', callback+'&code='+code, callback+'&x=y', callback.replace('://auth/', '://else/'), callback.replace('?code=', '?access_token=')]) {
    assert.equal(callbackCode(link), null);
  }
  await assert.rejects(completeLogin(configured, callback, true, assert.fail));
  replies.push({}, mockSession);
  await requestEmail(configured, email);
  assert.equal(new URL(requests[0].url).searchParams.get('redirect_to'), nativeCallback);
  assert.equal(requests[0].body.code_challenge_method, 's256');
  let installed;
  await completeLogin(configured, callback, true, async tokens => { installed = tokens; });
  assert.ok(installed);
  assert.equal(requests[1].url, profile.supabaseUrl + '/auth/v1/token?grant_type=pkce');
  assert.equal(requests[1].body.auth_code, code);
  assert.equal(requests[0].body.code_challenge, createHash('sha256').update(requests[1].body.code_verifier).digest('base64url'));
  await assert.rejects(completeLogin(configured, callback, true, assert.fail));
  assert.equal(requests.length, 2);
});

test('an expired pending login is discarded without a network request', async () => {
  replies.push({});
  await requestEmail(profile, email);
  const [key, raw] = storage.entries().next().value;
  storage.set(key, JSON.stringify({...JSON.parse(raw), issuedAt:Date.now()-3600000}));
  await assert.rejects(completeLogin(profile, '123456', false, assert.fail));
  assert.equal(requests.length, 1);
});
