import { NextResponse, type NextRequest } from 'next/server';
import { auth0Enabled } from './lib/oauth';
import { webAuth } from './lib/web-auth';

export async function proxy(request: NextRequest) {
  return auth0Enabled() ? webAuth().middleware(request) : NextResponse.next();
}

export const config = { matcher: ['/', '/auth/:path*', '/api/connection'] };
