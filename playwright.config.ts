import { defineConfig, devices } from '@playwright/test'

const size = { viewport: { width: 390, height: 844 } }
export default defineConfig({
  testDir: 'e2e',
  // The built app with the real sync API and a local database, so offline use and sync are tested too.
  webServer: { command: 'npm run serve', port: 5199, reuseExistingServer: false, timeout: 120_000 },
  // On GitHub, failures show up on the run's page.
  reporter: process.env.GITHUB_ACTIONS ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://localhost:5199' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], ...size, launchOptions: { executablePath: process.env.CHROME_PATH } } },
    { name: 'iphone', use: { ...devices['iPhone 15'], ...size } },
  ],
})
