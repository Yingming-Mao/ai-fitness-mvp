import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { fitnessScopes, OAuthChallenge, subjectKey, verifyMcpBearer } from '../lib/oauth.ts';

const config = {
  issuer: 'https://issuer.example/', origin: 'https://fitness.example',
  resource: 'https://fitness.example/mcp', clientId: 'test-mcp'
};
let signingKey, keys;
before(async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  signingKey = privateKey;
  keys = createLocalJWKSet({ keys: [await exportJWK(publicKey)] });
});

async function bearer(overrides = {}, privateKey = signingKey) {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    sub: 'fixture-user', iss: config.issuer, aud: config.resource, azp: config.clientId,
    scope: fitnessScopes.read, iat: now, exp: now + 60, ...overrides
  }).setProtectedHeader({ alg: 'RS256' }).sign(privateKey);
  return 'Bearer ' + token;
}

test('the verified token and web session identify the same user within one issuer', async () => {
  const user = await verifyMcpBearer(await bearer(), fitnessScopes.read, config, keys);
  assert.equal(user, subjectKey(config.issuer, 'fixture-user'));
  assert.notEqual(user, subjectKey('https://another.example/', 'fixture-user'));
  assert.notEqual(user, subjectKey(config.issuer, 'another-user'));
});

test('a read grant cannot write and reports how to request the missing scope', async () => {
  await assert.rejects(verifyMcpBearer(await bearer(), fitnessScopes.write, config, keys), err => {
    assert.ok(err instanceof OAuthChallenge);
    assert.match(err.header, /error="insufficient_scope"/);
    assert.match(err.header, /scope="fitness:write"/);
    return true;
  });
  const token = await bearer({scope: 'fitness:read fitness:write'});
  assert.equal(await verifyMcpBearer(token, fitnessScopes.write, config, keys), subjectKey(config.issuer, 'fixture-user'));
});

test('an invalid token, issuer, audience, client, expiry, signature, or machine identity gets no access', async () => {
  const otherKey = await generateKeyPair('RS256');
  for (const header of [null, 'Bearer invalid', await bearer({exp: 1}), await bearer({aud: 'other'}),
    await bearer({iss: 'https://elsewhere.example/'}), await bearer({azp: 'other'}),
    await bearer({gty: 'client-credentials'}), await bearer({sub: 'test-mcp@clients'}),
    await bearer({}, otherKey.privateKey)]) {
    await assert.rejects(verifyMcpBearer(header, fitnessScopes.read, config, keys), err => {
      assert.ok(err instanceof OAuthChallenge);
      assert.match(err.header, /error="invalid_token"/);
      return true;
    });
  }
});
