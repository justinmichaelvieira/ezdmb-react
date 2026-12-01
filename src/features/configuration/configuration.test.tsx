import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { AppProvider, type AppStorageRepository } from '../../app/AppProvider'
import { createDefaultConfig, type AppConfig } from '../../domain/config'
import type { MediaRecord } from '../../services/storage/appRepository'
import { ConfigurationPage } from './ConfigurationPage'

function storage(initial = createDefaultConfig()): {
  repository: AppStorageRepository
  read: () => AppConfig
} {
  let config = initial
  let records: MediaRecord[] = []
  return {
    repository: {
      loadConfig: vi.fn(async () => config),
      saveConfig: vi.fn(async (next) => { config = next }),
      listMedia: vi.fn(async () => records),
      replaceState: vi.fn(async (next, nextRecords) => {
        config = next
        records = nextRecords
      }),
    },
    read: () => config,
  }
}

function configWith(items: AppConfig['groups'][number]['content']): AppConfig {
  return {
    ...createDefaultConfig(),
    groups: [{ id: 'default', name: 'Default', content: items }],
  }
}

function renderConfiguration(repository: AppStorageRepository) {
  return render(
    <MemoryRouter>
      <AppProvider repository={repository}>
        <ConfigurationPage />
      </AppProvider>
    </MemoryRouter>,
  )
}

describe('ConfigurationPage', () => {
  it('shows first-run content onboarding', async () => {
    const fake = storage()
    renderConfiguration(fake.repository)

    expect(await screen.findByRole('heading', { name: 'Configure your board' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Add your first content' })).toBeInTheDocument()
    expect(screen.getByLabelText('Add content')).toBeInTheDocument()
  })

  it('imports a local file and persists it across provider remounts', async () => {
    const fake = storage()
    const first = renderConfiguration(fake.repository)
    const input = await screen.findByLabelText('Add content')

    fireEvent.change(input, {
      target: { files: [new File(['menu'], 'menu.jpg', { type: 'image/jpeg' })] },
    })
    expect(await screen.findByText('menu.jpg')).toBeInTheDocument()

    first.unmount()
    renderConfiguration(fake.repository)

    expect(await screen.findByText('menu.jpg')).toBeInTheDocument()
    expect(fake.read().groups[0].content[0]).toMatchObject({
      name: 'menu.jpg',
      kind: 'image',
    })
  })

  it('rejects PowerPoint files with PDF conversion guidance', async () => {
    const fake = storage()
    renderConfiguration(fake.repository)
    const input = await screen.findByLabelText('Add content')

    fireEvent.change(input, {
      target: { files: [new File(['ppt'], 'menu.pptx')] },
    })

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Convert menu.pptx to PDF',
    )
    expect(fake.read().groups[0].content).toHaveLength(0)
  })

  it('adds an HTTP or HTTPS web page to the selected group', async () => {
    const fake = storage()
    renderConfiguration(fake.repository)

    await screen.findByRole('heading', { name: 'Configure your board' })
    fireEvent.change(screen.getByLabelText('Web page URL'), {
      target: { value: 'https://example.com/menu' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add web page' }))

    expect(await screen.findByText('example.com')).toBeInTheDocument()
    expect(fake.read().groups[0].content[0]).toMatchObject({
      name: 'example.com',
      kind: 'web',
      url: 'https://example.com/menu',
    })
  })

  it('rejects non-HTTP web page URLs', async () => {
    const fake = storage()
    renderConfiguration(fake.repository)

    await screen.findByRole('heading', { name: 'Configure your board' })
    fireEvent.change(screen.getByLabelText('Web page URL'), {
      target: { value: 'ftp://example.com/menu' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Add web page' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Enter a valid HTTP or HTTPS URL.',
    )
    expect(fake.read().groups[0].content).toHaveLength(0)
  })

  it('removes and reorders content items', async () => {
    const fake = storage(configWith([
      { id: 'a', name: 'a.jpg', kind: 'image', mediaId: 'a' },
      { id: 'b', name: 'b.jpg', kind: 'image', mediaId: 'b' },
    ]))
    renderConfiguration(fake.repository)

    await screen.findByText('a.jpg')
    fireEvent.click(screen.getByRole('button', { name: 'Move b.jpg up' }))
    await waitFor(() => {
      const rows = screen.getAllByRole('listitem')
      expect(within(rows[0]).getByText('b.jpg')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Remove a.jpg' }))
    await waitFor(() => expect(screen.queryByText('a.jpg')).not.toBeInTheDocument())
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
  })
})
