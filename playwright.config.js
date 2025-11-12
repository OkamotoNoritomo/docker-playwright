// playwright.config.js
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  expect: {
    toMatchSnapshot: { maxDiffPixelRatio: 0.01 },
  },
  use: { locale: 'ja-JP',},
  workers: 2,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'Safari', use: { ...devices['Desktop Safari'] } },
//    { name: 'iPhone 14 Safari', use: { ...devices['iPhone 14'] } },
  ],
});

