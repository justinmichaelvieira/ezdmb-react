import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { AppProvider, type AppStorageRepository } from '../../app/AppProvider'
import { createDefaultConfig, type AppConfig } from '../../domain/config'
import { SchedulePanel } from './SchedulePanel'

function fixture() {
  let config: AppConfig = {
    ...createDefaultConfig(),
    rotationMode: 'schedule',
    groups: [
      { id: 'breakfast', name: 'Breakfast', content: [] },
      { id: 'lunch', name: 'Lunch', content: [] },
    ],
    timeBlocks: { repeat: 'Daily', daily: [], weekly: {}, dated: {} },
  }
  const repository: AppStorageRepository = {
    loadConfig: vi.fn(async () => config),
    saveConfig: vi.fn(async (next) => { config = next }),
    listMedia: vi.fn(async () => []),
    replaceState: vi.fn(async (next) => { config = next }),
  }
  return { repository, config: () => config }
}

describe('SchedulePanel', () => {
  it('assigns daily slots and preserves a 24:00 end boundary', async () => {
    const fake = fixture()
    render(<AppProvider repository={fake.repository}><SchedulePanel /></AppProvider>)

    await screen.findByLabelText('Schedule group')
    fireEvent.change(screen.getByLabelText('Schedule group'), {
      target: { value: 'lunch' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Assign Lunch at 09:00' }))
    fireEvent.click(screen.getByRole('button', { name: 'Assign Lunch at 09:30' }))
    fireEvent.click(screen.getByRole('button', { name: 'Assign Lunch at 23:30' }))

    await waitFor(() => {
      expect(fake.config().timeBlocks.daily).toEqual(expect.arrayContaining([
        expect.objectContaining({ groupId: 'lunch', start: '09:00', end: '10:00' }),
        expect.objectContaining({ groupId: 'lunch', start: '23:30', end: '24:00' }),
      ]))
    })
  })

  it('stores weekly and dated assignments in separate collections', async () => {
    const fake = fixture()
    render(<AppProvider repository={fake.repository}><SchedulePanel /></AppProvider>)

    await screen.findByLabelText('Schedule repeat')
    fireEvent.change(screen.getByLabelText('Schedule repeat'), {
      target: { value: 'Weekly' },
    })
    fireEvent.change(await screen.findByLabelText('Schedule day'), {
      target: { value: 'Tuesday' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Assign Breakfast at 08:00' }))
    await waitFor(() => {
      expect(fake.config().timeBlocks.weekly.Tuesday).toEqual([
        expect.objectContaining({ groupId: 'breakfast', start: '08:00', end: '08:30' }),
      ])
    })

    fireEvent.change(screen.getByLabelText('Schedule repeat'), {
      target: { value: 'None' },
    })
    fireEvent.change(await screen.findByLabelText('Schedule date'), {
      target: { value: '2026-12-24' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Assign Breakfast at 12:00' }))
    await waitFor(() => {
      expect(fake.config().timeBlocks.dated['2026-12-24']).toEqual([
        expect.objectContaining({ groupId: 'breakfast', start: '12:00', end: '12:30' }),
      ])
    })
  })
})
