import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4318/winter-magic/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  use: {
    baseURL: url,
    // CI installs Chromium; locally the installed Chrome is used
    channel: process.env.CI ? undefined : 'chrome',
  },
  // tests run against the production build
  webServer: { command: 'npm run build && npx vite preview --port 4318 --strictPort', url },
});
