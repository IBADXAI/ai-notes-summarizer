import { defineConfig } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const python = process.platform === 'win32' ? '.venv\\Scripts\\python.exe' : '.venv/bin/python'
const api = 'http://127.0.0.1:8001'
const mode = process.env.NUKTA_DEV_TEST === '1' ? 'dev' : 'preview'
const baseURL = 'http://127.0.0.1:5174'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL, channel: process.env.PW_CHANNEL ?? 'chrome', screenshot: 'only-on-failure' },
  webServer: [
    {
      command: python + ' -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --no-access-log',
      cwd: '../backend',
      env: {
        JWT_SECRET: randomBytes(48).toString('hex'),
        COOKIE_SECURE: 'false',
        DATABASE_PATH: join(tmpdir(), 'nukta-test-' + randomBytes(16).toString('hex') + '.db'),
        OLLAMA_ENABLED: 'false',
      },
      url: api + '/api/health',
    },
    {
      command: 'npm run ' + mode + ' -- --host 127.0.0.1 --port 5174 --strictPort',
      env: { API_TARGET: api },
      url: baseURL,
    },
  ],
})
