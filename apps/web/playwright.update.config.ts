import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  globalSetup: undefined,
  testMatch: '**/*.update.spec.ts',
  timeout: 180_000,
  projects: [
    {
      name: 'mise-a-jour',
      use: {
        baseURL: process.env.E2E_UPDATE_URL || 'http://127.0.0.1:4597',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
