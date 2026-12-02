import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.yingmingmao.aifitness',
  appName: 'AI Fitness',
  webDir: 'dist',
  backgroundColor: '#f6f7f9',
  plugins: {
    SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover', style: 'LIGHT' },
  },
};

export default config;
