import React, {lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import './mobile.css';

const hasCloud = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
const showDemo = !hasCloud || new URLSearchParams(location.search).get('demo') === '1';
const App = showDemo ? lazy(() => import('./DemoApp')) : lazy(() => import('./CloudApp'));

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<main className="shell" aria-busy="true">正在打开训练日志…</main>}>
    <App/>
  </Suspense>
);
