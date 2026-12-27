import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const python = process.platform === 'win32' ? '.venv\\Scripts\\python.exe' : '.venv/bin/python'
const api = 'http://127.0.0.1:8001'
const mode = process.env.NUKTA_DEV_TEST === '1' ? 'dev' : 'preview'
const full = process.env.NUKTA_TEST_FULL === '1'
const launcher = process.platform === 'win32' && process.env.NUKTA_TEST_LAUNCHER === '1'
const baseURL = launcher ? 'http://127.0.0.1:8766' : 'http://127.0.0.1:5174'
const isolation = {
  JWT_SECRET: randomBytes(48).toString('hex'),
  COOKIE_SECURE: 'false',
  DATABASE_PATH: join(tmpdir(), 'nukta-test-' + randomBytes(16).toString('hex') + '.db'),
  OLLAMA_ENABLED: 'false',
  ADVANCED_FEATURES: full ? 'true' : 'false',
}

export default defineConfig({
  testDir: './e2e',
  testMatch: full ? '**/*.spec.ts' : '**/academic.spec.ts',
  testIgnore: full ? '**/academic.spec.ts' : undefined,
  use: { baseURL, channel: process.env.PW_CHANNEL ?? 'chrome', screenshot: 'only-on-failure' },
  webServer: launcher
    ? [
        {
          command: '..\\START_NUKTA.bat --port 8766 --no-browser',
          env: isolation,
          url: baseURL + '/api/health',
          stdout: 'pipe',
          timeout: 120_000,
        },
      ]
    : [
        {
          command: python + ' -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --no-access-log',
          cwd: '../backend',
          env: isolation,
          url: api + '/api/health',
        },
        {
          command: 'npm run ' + mode + ' -- --host 127.0.0.1 --port 5174 --strictPort',
          env: { API_TARGET: api, VITE_NUKTA_FULL_WORKSPACE: full ? '1' : '0' },
          url: baseURL,
        },
      ],
})
