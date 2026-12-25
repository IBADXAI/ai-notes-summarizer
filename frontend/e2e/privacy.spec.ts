import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('confirm local data controls, cancel and erase only a disposable account', async ({
  page,
}) => {
  test.setTimeout(70000)
  const email = randomUUID() + '@example.com',
    password = 'Test password'
  await page.request.post('/api/auth/register', { data: { email, password } })
  await page.goto('/dashboard')
  await page.getByRole('tab', { name: 'Settings' }).click()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const modal = page.getByRole('dialog')
  const confirm = async (name = 'Confirm') => {
    await modal.getByLabel('Current password').fill(password)
    await modal.getByRole('checkbox').check()
    await click(name)
  }
  await click('Export my data')
  await modal.getByLabel('Current password').fill('wrong')
  await modal.getByRole('checkbox').check()
  await click('Confirm')
  await expect(modal.getByRole('alert')).toContainText('did not match')
  const download = page.waitForEvent('download')
  await confirm()
  expect((await download).suggestedFilename()).toBe('nukta-personal.zip')
  await click('Sign out other sessions')
  await confirm()
  await expect(page.getByText('Other sessions signed out.')).toBeVisible()
  await click('Withdraw my contributions')
  await confirm()
  await expect(page.getByText('All current contributions withdrawn here.')).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('privacy.png'),
    fullPage: true,
    animations: 'disabled',
  })
  await click('Delete my account')
  await click('Cancel')
  expect((await page.request.get('/api/auth/me')).status()).toBe(200)
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await click('Delete my account')
  await expect(modal).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('erase.png'), animations: 'disabled' })
  expect(
    (
      await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    ).violations.map((v) => v.id),
  ).toEqual([])
  await confirm('Delete permanently')
  await expect(page.getByLabel('Email address')).toBeVisible()
  expect((await page.request.post('/api/auth/login', { data: { email, password } })).status()).toBe(
    401,
  )
})
