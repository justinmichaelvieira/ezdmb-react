import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { AppProvider, type AppStorageRepository } from '../../app/AppProvider'
import { createDefaultConfig } from '../../domain/config'
import { GroupPanel } from './GroupPanel'
import { ModePanel } from './ModePanel'

function fixture(initial = createDefaultConfig()) {
  let config = initial
  const repository: AppStorageRepository = {
    loadConfig: vi.fn(async () => config),
    saveConfig: vi.fn(async (next) => { config = next }),
    listMedia: vi.fn(async () => []),
    replaceState: vi.fn(async (next) => { config = next }),
  }
  return { repository, config: () => config }
}

describe('ModePanel', () => {
  it('switches modes and clamps the rotation interval to 1–1800 seconds', async () => {
    const fake = fixture()
    render(<AppProvider repository={fake.repository}><ModePanel /></AppProvider>)

    fireEvent.click(await screen.findByRole('radio', { name: 'Schedule by time' }))
    await waitFor(() => expect(fake.config().rotationMode).toBe('schedule'))

    const interval = screen.getByLabelText('Rotation interval in seconds')
    fireEvent.change(interval, { target: { value: '5000' } })
    await waitFor(() => expect(fake.config().rotateIntervalSeconds).toBe(1800))

    fireEvent.click(screen.getByRole('radio', { name: 'Show only the first item' }))
    await waitFor(() => expect(fake.config().rotationMode).toBe('none'))
  })
})

describe('GroupPanel', () => {
  it('adds, renames, and deletes groups but protects the final group', async () => {
    const fake = fixture()
    render(<AppProvider repository={fake.repository}><GroupPanel /></AppProvider>)

    const name = await screen.findByLabelText('New group name')
    fireEvent.change(name, { target: { value: 'Lunch' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add group' }))
    await screen.findByDisplayValue('Lunch')

    fireEvent.change(screen.getByLabelText('Rename Lunch'), {
      target: { value: 'Dinner' },
    })
    expect(await screen.findByDisplayValue('Dinner')).toBeInTheDocument()
    await waitFor(() => expect(fake.config().groups[1].name).toBe('Dinner'))

    fireEvent.click(screen.getByRole('button', { name: 'Delete Dinner' }))
    await waitFor(() => expect(fake.config().groups).toHaveLength(1))
    expect(screen.getByRole('button', { name: 'Delete Default' })).toBeDisabled()
  })
})
