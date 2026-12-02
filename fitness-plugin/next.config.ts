import type { NextConfig } from 'next';

// NEXT_PUBLIC_ values are inlined into the browser bundle during build.
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
let role: unknown;
const claims = key.split('.')[1];
if (claims) {
  try { role = JSON.parse(Buffer.from(claims, 'base64url').toString('utf8')).role; }
  catch { /* Publishable keys also come in an opaque format. */ }
}
if (key.startsWith('sb_secret_') || role === 'service_role') {
  throw new Error('Use a Supabase publishable or anon key for the browser.');
}

const nextConfig: NextConfig = { turbopack: { root: __dirname } };
export default nextConfig;
