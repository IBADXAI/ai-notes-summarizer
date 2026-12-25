import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

const sizes = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [375, 812],
]
test('review all routes, tabs and dialogs', async ({ page, context }) => {
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') outside.push(r.url())
  })
  const sheet = await context.newPage()
  await sheet.setViewportSize({ width: 1420, height: 674 })
  const click = (name: string | RegExp) => page.getByRole('button', { name, exact: true }).click()
  const tab = (id: string) => page.locator('#' + id + '-tab').click()
  const review = async (name: string) => {
    const focus = process.env.NUKTA_VISUAL_TARGET?.split(',')
    if (focus && !focus.includes(name)) return
    console.log('Review', name)
    await expect(page.locator('.loading-panel')).toHaveCount(0)
    if (name === 'audio') {
      await expect(page.getByLabel('Audio format').or(page.getByRole('alert')).first()).toBeVisible(
        { timeout: 15000 },
      )
    }
    await page.evaluate(() => document.fonts.ready)
    const previews: string[] = []
    for (const theme of ['light', 'dark']) {
      await page.evaluate(
        (dark) => document.documentElement.classList.toggle('dark', dark),
        theme === 'dark',
      )
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await page.evaluate(async () => {
          window.scrollTo(0, 0)
          const selected = document.querySelector<HTMLElement>('nav [aria-selected=true]')
          selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          await new Promise(requestAnimationFrame)
        })
        const overflow = await page.evaluate(() =>
          [document.documentElement, ...document.querySelectorAll('dialog[open]')].some(
            (el) => el.scrollWidth > el.clientWidth + 1,
          ),
        )
        expect.soft(overflow, name + ' ' + theme + ' ' + width).toBe(false)
        if (width === (theme === 'light' ? 1366 : 375)) {
          const { violations } = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze()
          expect
            .soft(
              violations.map((v) => [v.id, ...v.nodes.map((n) => n.target)]),
              name + ' ' + theme,
            )
            .toEqual([])
        }
        const data = await page.screenshot({
          type: 'jpeg',
          quality: 85,
          animations: 'disabled',
          path: test.info().outputPath(name + '-' + theme + '-' + width + '.jpg'),
        })
        previews.push(
          '<img alt="' +
            theme +
            width +
            '" src="data:image/jpeg;base64,' +
            data.toString('base64') +
            '">',
        )
      }
    }
    await sheet.setContent(
      '<style>body{background:#aaa;margin:0;display:grid;grid-template-columns:276px 250px 245px 218px 166px 121px 121px;gap:3px}img{width:100%;height:334px;object-fit:contain;object-position:top}</style>' +
        previews.join(''),
    )
    await sheet.screenshot({ path: test.info().outputPath(name + '.png'), scale: 'css' })
    await page.setViewportSize({ width: 1366, height: 768 })
  }
  const modal = async (name: string, action: string | RegExp) => {
    await click(action)
    await expect(page.getByRole('dialog')).toBeVisible()
    await review(name)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.goto('/login')
  await expect(page.getByLabel('Email address')).toBeVisible()
  await review('login')
  await page.goto('/signup')
  await expect(page.getByLabel('Email address')).toBeVisible()
  await review('signup')
  const api = page.request
  expect(
    (
      await api.post('/api/auth/register', {
        data: { name: 'Student', email: randomUUID() + '@example.com', password: 'test-password' },
      })
    ).status(),
  ).toBe(201)
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Learning systems' } })
  ).json()
  const prefix = '/api/notebooks/' + book.id
  await api.post(prefix + '/sources', {
    multipart: {
      retain: 'true',
      file: {
        name: 'Lecture.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(
          'Regression is a way to predict a numerical value. Other content follows.',
        ),
      },
    },
  })
  await api.post(prefix + '/cards', { data: { front: 'Variable', back: 'A measured quantity.' } })
  await page.goto('/dashboard')
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible()
  for (const id of await page
    .locator('.side nav [role=tab]')
    .evaluateAll((tabs) => tabs.map((t) => t.id.slice(0, -4)))) {
    await tab(id)
    await expect(page.locator('#' + id + '-panel')).toBeVisible()
    await review(id)
  }
  await modal('personal-export', 'Export my data')
  await modal('erase-account', 'Delete my account')
  await tab('notebooks')
  await modal('new-book', 'New notebook')
  await modal('edit-book', 'Edit')
  await modal('delete-book', 'Delete')
  await click('Open Le Learning systems General · 1 source')
  await modal('source', /Lecture.txt/)
  await page.getByLabel('Select Lecture.txt').check()
  await modal('organize', 'Organize')
  await modal('remove', 'Remove')
  await tab('cards')
  await modal('new-card', 'Create a card')
  await modal('review', 'Review due cards')
  await page.getByText('Variable', { exact: true }).click()
  await modal('edit-card', 'Edit card')
  await modal('delete-card', 'Delete card')
  await tab('ask')
  await page.getByLabel('Lecture.txt', { exact: true }).check()
  await click('What is Regression?')
  await click('Ask')
  await modal('citation', 'Lecture.txt · Paragraph 1')
  await modal('delete-chat', 'Delete chat')
  await tab('workspace')
  await click('Try Sample Notes')
  await modal('expand', 'Expand source')
  await page.locator('.job-queue summary').click()
  await page.locator('.job-queue input').check()
  await click('Add to queue')
  await modal('job', 'Read summary')
  await modal('remove-job', 'Remove job')
  await click('Short')
  await click('Generate Summary')
  await modal('compare', 'Compare with source')
  await modal('study', 'Study flashcards')
  await click('Save Summary')
  await expect(page.getByText('Saved to history')).toBeVisible()
  await page.getByText('Review coverage & repair summary').click()
  await page.getByLabel('Outline topics, one per line').fill('Regression\nClustering\nAquifers')
  await click('Check coverage')
  await page
    .locator('.coverage')
    .getByRole('button', { name: /Source line/ })
    .first()
    .click()
  await expect(page.getByRole('dialog').locator('mark')).toBeVisible()
  await review('evidence')
  await page.keyboard.press('Escape')
  await tab('history')
  await modal('open-note', /^Open Machine/)
  await modal('download-note', /^Download Machine/)
  await modal('delete-note', /^Delete Machine/)
  expect(outside).toEqual([])
})
