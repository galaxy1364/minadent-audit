/**
 * Shared Capacitor configuration for building Android (APK) and iOS (sideloadable IPA)
 * from the exact same `dist/` web bundle as the PWA.
 *
 * Usage (on a machine with Android Studio / Xcode installed):
 *   npm install -D @capacitor/cli && npm install @capacitor/core @capacitor/android @capacitor/ios
 *   npm run build
 *   npx cap sync
 */
const capacitorConfig = {
  appId: 'com.minadent.studio',
  appName: 'مینادنت',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  ios: {
    contentInset: 'always',
  },
  android: {
    allowMixedContent: false,
  },
}

export default capacitorConfig
