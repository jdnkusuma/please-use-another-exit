import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    ...devices['Pixel 5'],
    browserName: 'chromium',
  },
  projects: [
    {
      name: 'mobile-320',
      use: {
        ...devices['Pixel 5'],
        browserName: 'chromium',
        viewport: { width: 320, height: 568 },
      },
    },
    {
      name: 'mobile-390',
      testMatch: /porchlight-play\.spec\.ts/,
      use: {
        ...devices['Pixel 5'],
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'desktop',
      testMatch: /porchlight-play\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        browserName: 'chromium',
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      name: 'mobile-375',
      testIgnore: /porchlight-play\.spec\.ts/,
      use: {
        ...devices['Pixel 5'],
        browserName: 'chromium',
        viewport: { width: 375, height: 667 },
      },
    },
    // Task 12.3: the layout spec runs in desktop chromium and webkit only (it sets its own viewports).
    // The other projects also match it by default; the spec skips itself there.
    {
      name: 'desktop-chromium',
      testMatch: /porchlight-(layout|full-flow)\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        browserName: 'chromium',
        viewport: { width: 1280, height: 720 },
      },
    },
    {
      name: 'webkit',
      testMatch: /porchlight-(layout|light|full-flow)\.spec\.ts/,
      use: {
        ...devices['Desktop Safari'],
        browserName: 'webkit',
        viewport: { width: 1280, height: 720 },
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
