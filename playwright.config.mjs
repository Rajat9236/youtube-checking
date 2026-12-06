import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: './tests',
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile-width', use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'node server.mjs',
    url: baseURL,
    env: { PLAYBACK_DEMO_PORT: '4173' },
    reuseExistingServer: false,
  },
});
