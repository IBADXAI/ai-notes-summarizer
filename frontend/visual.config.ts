import config from './playwright.config'
import { defineConfig } from '@playwright/test'
export default defineConfig({
  ...config,
  testDir: './visual',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 480000,
  use: { ...config.use, deviceScaleFactor: 0.4, reducedMotion: 'reduce' },
})
