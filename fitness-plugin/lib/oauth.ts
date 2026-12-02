import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';

export const fitnessScopes = { read: 'fitness:read', write: 'fitness:write' } as const;
type FitnessScope = typeof fitnessScopes[keyof typeof fitnessScopes];

export function auth0Enabled() {
  return process.env.FITNESS_AUTH_MODE === 'auth0';
}

export function oauthConfig() {
  const domain = process.env.AUTH0_DOMAIN ?? '';
  const clientId = process.env.FITNESS_MCP_CLIENT_ID;
  const origin = process.env.FITNESS_BRIDGE_ORIGIN;
  if (!clientId || !origin || !/^[a-z0-9][a-z0-9.-]*$/i.test(domain)) {
    throw new Error('Configure AUTH0_DOMAIN, FITNESS_MCP_CLIENT_ID and FITNESS_BRIDGE_ORIGIN.');
  }
  const bridge = new URL(origin);
  if (bridge.protocol !== 'https:' || bridge.origin !== origin) {
    throw new Error('Configure FITNESS_BRIDGE_ORIGIN as an HTTPS origin without a path or trailing slash.');
  }
  return { issuer: new URL('https://' + domain).href, resource: origin + '/mcp', clientId, origin };
}

export function subjectKey(issuer: string, subject: string) {
  return JSON.stringify([issuer, subject]);
}

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function jwks(issuer: string) {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL('.well-known/jwks.json', issuer));
    keySets.set(issuer, keys);
  }
  return keys;
}

export class OAuthChallenge extends Error {
  readonly header: string;
  constructor(config: ReturnType<typeof oauthConfig>, scope: FitnessScope, reason: 'invalid_token' | 'insufficient_scope') {
    const description = reason === 'invalid_token' ? 'A valid access token is required.' : 'Authorize the required Fitness permission.';
    super(description);
    this.header = `Bearer resource_metadata="${config.origin}/.well-known/oauth-protected-resource/mcp", scope="${scope}", error="${reason}", error_description="${description}"`;
  }
}

export async function verifyMcpBearer(
  authorization: string | null, scope: FitnessScope, config = oauthConfig(), keys: JWTVerifyGetKey = jwks(config.issuer)
) {
  const match = /^Bearer ([^\s]+)$/i.exec(authorization ?? '');
  if (!match) throw new OAuthChallenge(config, scope, 'invalid_token');
  let claims;
  try {
    ({ payload: claims } = await jwtVerify(match[1], keys, {
      algorithms: ['RS256'], issuer: config.issuer, audience: config.resource,
      requiredClaims: ['sub', 'exp', 'iat']
    }));
  } catch {
    throw new OAuthChallenge(config, scope, 'invalid_token');
  }
  if (typeof claims.sub !== 'string' || !claims.sub || (claims.azp ?? claims.client_id) !== config.clientId ||
      claims.gty === 'client-credentials' || claims.sub.endsWith('@clients')) {
    throw new OAuthChallenge(config, scope, 'invalid_token');
  }
  if (typeof claims.scope !== 'string' || !claims.scope.split(' ').includes(scope)) {
    throw new OAuthChallenge(config, scope, 'insufficient_scope');
  }
  return subjectKey(config.issuer, claims.sub);
}
