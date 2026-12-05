import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45000,
  workers: 1,
  projects: [
    { name: 'Chrome', use: { channel: 'chrome' } },
    { name: 'Edge', use: { channel: 'msedge' } },
  ],
  use: {
    actionTimeout: 10000,
    baseURL: 'http://127.0.0.1:4173/ar-lab/',
    channel: 'chrome',
    headless: true,
    launchOptions: {
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--no-sandbox'],
    },
  },
  webServer: {
    command: 'node scripts/serve-dist.mjs',
    url: 'http://127.0.0.1:4173/ar-lab/',
    reuseExistingServer: !process.env.CI,
  },
  reporter: [['list'], ['json', { outputFile: 'Documentation/e2e-results.json' }]],
});
