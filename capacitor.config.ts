import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.yingmingmao.aifitness',
  appName: 'AI Fitness',
  webDir: 'dist',
  android: { minWebViewVersion: 107 },
  server: { errorPath: 'mobile-support.html' },
  backgroundColor: '#f6f7f9',
  plugins: {
    SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover', style: 'LIGHT' },
  },
};

export default config;
