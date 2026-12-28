import { defineConfig, devices } from '@playwright/test'

const size = { viewport: { width: 390, height: 844 } }
export default defineConfig({
  testDir: 'e2e',
  // Tests run against the built app, so offline support is tested too.
  webServer: { command: 'npm run build && npm run preview -- --port 5199', port: 5199, reuseExistingServer: false },
  use: { baseURL: 'http://localhost:5199' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], ...size, launchOptions: { executablePath: process.env.CHROME_PATH } } },
    { name: 'iphone', use: { ...devices['iPhone 15'], ...size } },
  ],
})
