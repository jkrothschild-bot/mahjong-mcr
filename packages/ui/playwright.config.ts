import { defineConfig, devices } from '@playwright/test'

// Built-app regression checks across desktop and WebKit iPad viewports.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Build + preview remain self-contained; teardown uses Vite's HTTP API
  // rather than a chain of npm/cmd processes on Windows.
  globalSetup: './scripts/e2e-setup.mjs',
  use: {
    // vite preview serves under the configured `base` (/mahjong-mcr/), same as Pages.
    baseURL: 'http://localhost:4173/mahjong-mcr/',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'ipad-landscape',
      use: { ...devices['iPad Pro 11 landscape'] },
    },
    {
      name: 'ipad-portrait',
      use: { ...devices['iPad Pro 11'] },
    },
  ],
})
