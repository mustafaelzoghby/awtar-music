import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mustafaelzoghby.awtarmusic',
  appName: 'Awtar Music',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      'api.audius.co',
      '*.audius.co',
      'itunes.apple.com',
      '*.apple.com',
      'archive.org',
      '*.archive.org',
      'de1.api.radio-browser.info',
      '*.zeno.fm',
      '*.figment.io',
      '*.staked.cloud',
      '*.theblueprint.xyz',
      '*.monophonic.digital',
      '*.open-audio-validator.com',
      '*.audiusindex.org',
    ],
  },
  android: {
    backgroundColor: '#07090f',
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
