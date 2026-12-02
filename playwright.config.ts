import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'tests/browser',
 use:{...devices['iPhone 13'],browserName:'webkit',baseURL:'http://localhost:4175'},
 webServer:{command:'npm run build && npm run preview -- --port 4175',port:4175,env:{VITE_FITNESS_BRIDGE_URL:'https://fitness-bridge.example.com',VITE_SUPABASE_URL:'https://fitness-test.supabase.co',VITE_SUPABASE_ANON_KEY:'test-public-key'}},
});
