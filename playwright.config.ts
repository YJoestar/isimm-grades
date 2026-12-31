import { defineConfig, devices } from '@playwright/test';

const chromiumExecutable =
  'C:\\Users\\hedib\\AppData\\Local\\ms-playwright\\chromium_headless_shell-1259\\chrome-headless-shell-win64\\chrome-headless-shell.exe';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testMatch: /results\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], launchOptions: { executablePath: chromiumExecutable } },
    },
    {
      name: 'mobile',
      testMatch: /results-mobile\.spec\.ts/,
      use: { ...devices['Pixel 7'], launchOptions: { executablePath: chromiumExecutable } },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});