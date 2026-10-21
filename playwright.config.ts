import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    // Explicit demo values, so a local .env.local with the real project can never leak into tests.
    env: {
      VITE_USE_EMULATORS: 'true',
      VITE_DEV_COUNTERS: 'true',
      VITE_FIREBASE_API_KEY: 'demo-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo-shoppy.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-shoppy',
      VITE_FIREBASE_APP_ID: 'demo-app-id',
      VITE_RECAPTCHA_SITE_KEY: '',
    },
    timeout: 120_000,
  },
  workers: 1,
  // Reduced motion keeps axe from sampling a sheet or scrim mid-fade (contrast reads 4.46 instead of 4.5).
  // The welcome sheet is marked as seen, so it does not cover the screens the other specs test.
  use: {
    baseURL: 'http://localhost:4173',
    reducedMotion: 'reduce',
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:4173',
          localStorage: [{ name: 'shoppy.welcomeSeen', value: '1' }],
        },
      ],
    },
  },
  projects: [
    { name: 'pixel-390', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'pixel-412', use: { ...devices['Pixel 7'], viewport: { width: 412, height: 915 } } },
  ],
})
