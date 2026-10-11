import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser', testMatch: ['study.spec.ts','practice.spec.ts'], fullyParallel: false, timeout: 90000,
  use: { baseURL: 'http://localhost:3107', channel: 'chrome', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm.cmd run dev -- --webpack --port 3107', url: 'http://localhost:3107',
    reuseExistingServer: false, timeout: 120000,
    env: { STUDYPILOT_DB_PATH: '.data/study-browser-tests.sqlite', STUDYPILOT_BUILD_DIR: '.next-study-tests', STUDYPILOT_QUIZ_AI: '', STUDYPILOT_REPORT_OPERATOR:'Fixture test operator', STUDYPILOT_MODERATOR_KEY:'study-browser-fixture-key-not-for-production' },
  },
});
