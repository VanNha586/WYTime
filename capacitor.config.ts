import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vinatime.precision',
  appName: 'VinaTime Precision',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
