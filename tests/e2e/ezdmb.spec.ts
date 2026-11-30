import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'

const fixtures = path.join(process.cwd(), 'tests', 'fixtures')

async function addFile(page: Page, filename: string) {
  await page.getByLabel('Add content').setInputFiles(path.join(fixtures, filename))
  await expect(page.getByText(filename)).toBeVisible()
}

test('configures a rotating board, switches to none, and persists after reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'ezdmb' })).toBeVisible()
  await page.getByRole('link', { name: 'Configure board' }).click()

  await page.getByLabel('Add content').setInputFiles([
    path.join(fixtures, 'breakfast.txt'),
    path.join(fixtures, 'lunch.txt'),
  ])
  await expect(page.getByText('breakfast.txt')).toBeVisible()
  await expect(page.getByText('lunch.txt')).toBeVisible()
  await page.getByLabel('Rotation interval in seconds').fill('1')
  await page.getByRole('link', { name: 'Open display' }).click()

  await expect(page.getByText(/Breakfast special/)).toBeVisible()
  await expect(page.getByText(/Lunch special/)).toBeVisible({ timeout: 4_000 })

  await page.goto('/configure')
  await page.getByRole('radio', { name: 'Show only the first item' }).check()
  await page.getByRole('link', { name: 'Open display' }).click()
  await expect(page.getByText(/Breakfast special/)).toBeVisible()
  await page.waitForTimeout(1_300)
  await expect(page.getByText(/Lunch special/)).toHaveCount(0)

  await page.reload()
  await expect(page.getByText(/Breakfast special/)).toBeVisible()
  await expect(page.getByText('lunch.txt')).toHaveCount(0)
})

test('hands off scheduled groups and restores a bundle after local removal', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 30, 9, 0, 0) })
  await page.goto('/configure')
  await addFile(page, 'breakfast.txt')

  await page.getByLabel('New group name').fill('Lunch')
  await page.getByRole('button', { name: 'Add group' }).click()
  await expect(page.getByLabel('Rename Lunch')).toHaveValue('Lunch')
  await page.getByLabel('Content group').selectOption({ label: 'Lunch' })
  await addFile(page, 'lunch.txt')

  await page.getByRole('radio', { name: 'Schedule by time' }).check()
  await page.getByLabel('Schedule repeat').selectOption('Daily')
  await page.getByLabel('Schedule group').selectOption({ label: 'Default' })
  await page.getByRole('button', { name: 'Assign Default at 09:00' }).click()
  await page.getByLabel('Schedule group').selectOption({ label: 'Lunch' })
  await page.getByRole('button', { name: 'Assign Lunch at 10:00' }).click()

  await page.getByRole('link', { name: 'Open display' }).click()
  await expect(page.getByText(/Breakfast special/)).toBeVisible()
  await page.clock.fastForward('01:00:00')
  await expect(page.getByText(/Lunch special/)).toBeVisible()

  await page.goto('/configure')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export ZIP' }).click()
  const download = await downloadPromise
  const archivePath = await download.path()
  expect(archivePath).toBeTruthy()

  await page.getByRole('button', { name: 'Remove breakfast.txt' }).click()
  await page.getByLabel('Content group').selectOption({ label: 'Lunch' })
  await page.getByRole('button', { name: 'Remove lunch.txt' }).click()
  await expect(page.getByText('lunch.txt')).toHaveCount(0)

  await page.getByLabel('Import bundle file').setInputFiles(archivePath!)
  await expect(page.getByText('Bundle imported successfully.')).toBeVisible()
  await page.getByLabel('Content group').selectOption({ label: 'Lunch' })
  await expect(page.getByText('lunch.txt')).toBeVisible()
})
