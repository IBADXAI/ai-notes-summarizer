import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test.skip(process.env.VITE_NUKTA_EXPERIMENTAL !== '1', 'Deferred in the academic edition')

async function setup(page: Page) {
  await page.request.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await page.request.post('/api/notebooks', { data: { title: 'Theory' } })
  ).json()
  const text =
    'Machine learning is the process of learning from data to make predictions. Regression predicts continuous values.'
  const result = await page.request.post('/api/notebooks/' + book.id + '/sources', {
    multipart: {
      retain: 'true',
      file: { name: 'Course.txt', mimeType: 'text/plain', buffer: Buffer.from(text) },
    },
  })
  expect(result.status()).toBe(201)
  await page.goto('/dashboard')
  await page.getByRole('tab', { name: 'Ask Nukta' }).click()
  await page.getByLabel('Course.txt').check()
}

test('denied permission leaves text available and sends no audio', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/voice/listen')) requests.push(r.url())
  })
  await setup(page)
  await page.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        throw new DOMException('Denied', 'NotAllowedError')
      },
    })
  })
  await page.getByRole('button', { name: 'Start recording' }).click()
  await expect(page.getByText(/Microphone permission denied/)).toBeVisible()
  await page.getByLabel('Your question').fill('What is machine learning?')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Listen to answer' })).toBeVisible()
  expect(requests).toEqual([])
})

test('synthetic input, cancellation, editable transcript, grounded reply and interruption', async ({
  page,
}) => {
  test.setTimeout(100000)
  page.setDefaultTimeout(15000)
  const outside: string[] = []
  const sent: string[] = []
  page.on('request', (r) => {
    // The spoken WAV is played from an in-memory blob with the same loopback origin.
    if (new URL(r.url()).origin !== 'http://127.0.0.1:5174') outside.push(r.url())
    if (r.url().includes('/voice/listen')) sent.push(r.url())
  })
  await setup(page)
  const sample = await page.request.post('/api/voice/speak', {
    data: { text: 'What is machine learning? Please explain the meaning of the words.' },
  })
  test.skip(sample.status() === 503, 'Installed English desktop voice required')
  expect(sample.status()).toBe(200)
  const encoded = (await sample.body()).toString('base64')
  await page.evaluate((base64) => {
    // The browser never opens a hardware device. Route locally synthesized test speech through Web Audio.
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        const context = new AudioContext()
        const output = context.createMediaStreamDestination()
        const node = context.createBufferSource()
        node.buffer = await context.decodeAudioData(
          Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer,
        )
        node.connect(output)
        node.start(context.currentTime + 0.7)
        return output.stream
      },
    })
  }, encoded)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Start recording')
  await expect(page.getByRole('timer')).toBeVisible()
  await click('Cancel recording')
  await expect(page.getByText('Recording discarded.')).toBeVisible()
  expect(sent).toEqual([])
  await click('Start recording')
  await expect(page.getByRole('timer')).toBeVisible()
  const result = page.waitForResponse((r) => r.url().includes('/voice/listen'), { timeout: 60000 })
  await page.screenshot({
    path: test.info().outputPath('record.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const recognized = await result
  test.skip(recognized.status() === 503, 'English dictation unavailable')
  expect(recognized.status()).toBe(200)
  const transcript = page.getByLabel('Editable transcript')
  await expect(transcript).toHaveValue(/machine learning/i)
  await transcript.fill('What is machine learning?')
  await expect(page.getByRole('link', { name: 'Download recording' })).toBeVisible()
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await click('Use transcript')
  await expect(page.getByLabel('Your question')).toHaveValue('What is machine learning?')
  await expect(page.getByRole('link', { name: 'Download recording' })).toHaveCount(0)
  await click('Ask')
  await click('Listen to answer')
  await click('Pause speech')
  await click('Mute speech')
  await click('Unmute speech')
  await click('Resume speech')
  await click('Stop speech')
  await expect(page.getByRole('button', { name: 'Listen to answer' })).toBeVisible()
  const hold = page.getByRole('button', { name: 'Hold to talk' })
  await hold.focus()
  await page.keyboard.down('Space')
  await expect(page.getByRole('timer')).toBeVisible()
  await page.keyboard.up('Space')
  await expect(page.getByRole('timer')).toHaveCount(0)
  await expect(page.getByLabel('Ask a follow-up')).toBeVisible()
  await page.getByRole('tab', { name: 'Viva', exact: true }).click()
  await page.getByLabel('Course.txt').check()
  await page.getByLabel(/Save my answers/).check()
  await click('Start viva')
  await click('Listen to question')
  await click('Stop speech')
  await expect(page.getByRole('button', { name: 'Start recording' })).toBeVisible()
  expect(await (await page.request.get('/api/audio')).json()).toEqual([])
  expect(outside).toEqual([])
})
