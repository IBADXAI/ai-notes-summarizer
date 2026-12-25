// Run from a trusted source checkout against a disposable desktop installation.
const { chromium } = require('../frontend/node_modules/playwright')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { mkdtempSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { randomUUID } = require('node:crypto')
const assert = require('node:assert/strict')

async function check() {
  const backend = join(resolve(process.argv[2]), 'backend')
  const temp = mkdtempSync(join(tmpdir(), 'nukta-desktop-'))
  const proc = spawn(
    join(backend, '.venv', 'Scripts', 'python.exe'),
    [
      '-u',
      '-c',
      `
import sys
from pathlib import Path
from app.desktop import DesktopServer,Profile,inspect_engines
p = Profile(sys.argv[1],str(Path(sys.argv[1])/'Models'))
s = p.settings()
node=DesktopServer(s,0)
try:
    node.start()
    print(node.url)
    sys.stdin.readline()
    print(inspect_engines(s).encode("ascii","replace").decode())
finally:
    node.stop()
`,
      temp,
    ],
    { cwd: backend, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] },
  )
  const ended = once(proc, 'exit')
  let browser
  try {
    const url = await Promise.race([
      once(proc.stdout, 'data').then(([b]) => b.toString().trim()),
      ended.then(() => {
        throw Error('Startup failed')
      }),
    ])
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/)
    browser = await chromium.launch({ channel: 'chrome' })
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const outside = []
    await page.route('**/*', (r) => {
      if (new URL(r.request().url()).origin === url) return r.continue()
      outside.push(r.request().resourceType())
      return r.abort()
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.name))
    await page.goto(url)
    await page.getByLabel('Email address').waitFor()
    const registration = await page.request.post(url + '/api/auth/register', {
      data: { email: randomUUID() + '@example.com', name: 'Student', password: 'test-password' },
    })
    assert.equal(registration.status(), 201)
    await page.goto(url + '/dashboard')
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    await click('Try Sample Notes')
    await click('Generate Summary')
    await page.getByRole('heading', { name: 'Generated Summary' }).waitFor()
    await click('Save Summary')
    await page.getByText('Saved to history').waitFor()
    await page.getByRole('tab', { name: /My Library/ }).click()
    await page.getByRole('button', { name: /^Open Machine/ }).click()
    const note = page.getByRole('dialog')
    await note.waitFor()
    await page.screenshot({ path: join(temp, 'desktop.png'), animations: 'disabled' })
    assert.deepEqual(errors, [])
    assert.deepEqual(outside, [])
    console.log('Installed browser smoke passed. Screenshot', join(temp, 'desktop.png'))
  } finally {
    if (browser) await browser.close()
    proc.stdout.pipe(process.stdout)
    proc.stdin.end()
    const [code] = await ended
    assert.equal(code, 0)
  }
}
check().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
