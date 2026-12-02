import { auth0Enabled, fitnessScopes, oauthConfig } from '../../../lib/oauth';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!auth0Enabled()) return new Response(null, { status: 404 });
  const { resource, issuer } = oauthConfig();
  return Response.json({
    resource, authorization_servers: [issuer],
    scopes_supported: Object.values(fitnessScopes),
    bearer_methods_supported: ['header']
  });
}
