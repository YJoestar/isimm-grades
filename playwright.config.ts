import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

const chromiumExecutable =
  'C:\\Users\\hedib\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1259\\chrome-headless-shell-win64\\chrome-headless-shell.exe';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testMatch: /(^|[/\\])(results|auth)\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: existsSync(chromiumExecutable) ? { executablePath: chromiumExecutable } : undefined,
      },
    },
    {
      name: 'mobile',
      testMatch: /results-mobile\.spec\.ts$/,
      use: {
        ...devices['Pixel 7'],
        launchOptions: existsSync(chromiumExecutable) ? { executablePath: chromiumExecutable } : undefined,
      },
    },
  ],
  webServer: {
    command: 'node tests/e2e/start-test-server.mjs',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
