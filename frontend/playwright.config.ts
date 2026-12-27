import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const baseURL = 'http://127.0.0.1:8766'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: { baseURL, channel: process.env.PW_CHANNEL ?? 'chrome', screenshot: 'only-on-failure' },
  webServer: {
    command: '..\\START_NUKTA.bat --port 8766 --no-browser',
    env: {
      JWT_SECRET: randomBytes(48).toString('hex'),
      COOKIE_SECURE: 'false',
      NUKTA_TEST_RUN: '1',
      DATABASE_PATH: join(tmpdir(), 'nukta-test-' + randomBytes(16).toString('hex') + '.db'),
    },
    url: baseURL + '/api/health',
    stdout: 'pipe',
    timeout: 240_000,
  },
})
