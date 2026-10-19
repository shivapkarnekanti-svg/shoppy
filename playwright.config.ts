import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  webServer: {
    command: 'npx vite build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    env: { VITE_USE_EMULATORS: 'true', VITE_DEV_COUNTERS: 'true' },
    timeout: 120_000,
  },
  workers: 1,
  use: { baseURL: 'http://localhost:4173' },
  projects: [
    { name: 'pixel-390', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'pixel-412', use: { ...devices['Pixel 7'], viewport: { width: 412, height: 915 } } },
  ],
})
