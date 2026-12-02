import { Auth0Client } from '@auth0/nextjs-auth0/server';
import { oauthConfig } from './oauth';

let client: Auth0Client | undefined;

export function webAuth() {
  return client ??= new Auth0Client({
    appBaseUrl: oauthConfig().origin,
    enableAccessTokenEndpoint: false,
    authorizationParameters: { scope: 'openid profile email' }
  });
}
