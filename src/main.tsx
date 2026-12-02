import React, {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {isNative, nativeMode, nativeProfile} from './nativeProfile';
import './style.css';
import './mobile.css';
import './native.css';

const mode = isNative ? nativeMode() : null;
if (isNative) document.documentElement.classList.add('native');
const hasCloud = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
const demo = isNative ? mode === 'local' : !hasCloud || new URLSearchParams(location.search).get('demo') === '1';
const setup = isNative && (mode === 'setup' || !nativeProfile);
const App = demo ? lazy(() => import('./DemoApp')) : setup ? lazy(() => import('./NativeSetup')) : lazy(() => import('./CloudApp'));

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<main className="shell" aria-busy="true">正在打开训练日志…</main>}>
    <App/>
  </Suspense>
);
