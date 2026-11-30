import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { createDefaultConfig, type AppConfig, type ContentItem } from '../../domain/config'
import type { MediaRecord } from '../../services/storage/appRepository'
import { BoardCanvas, type ResolvedFrame } from './BoardCanvas'
import { BoardPage } from './BoardPage'

function record(id: string, value = id): MediaRecord {
  return {
    id,
    name: `${id}.jpg`,
    mimeType: 'image/jpeg',
    size: value.length,
    blob: new Blob([value], { type: 'image/jpeg' }),
    addedAt: 1,
  }
}

function frame(item: ContentItem, overrides: Partial<ResolvedFrame> = {}): ResolvedFrame {
  return { item, objectUrl: 'blob:menu', ...overrides }
}

beforeEach(() => {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn((blob: Blob) => `blob:${blob.size}`),
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: vi.fn(),
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('BoardCanvas', () => {
  it('fills the board with images', () => {
    render(
      <BoardCanvas
        frame={frame({ id: 'photo', name: 'lunch.jpg', kind: 'image', mediaId: 'photo' })}
      />,
    )

    expect(screen.getByRole('img', { name: 'lunch.jpg' })).toHaveStyle({
      objectFit: 'fill',
    })
  })

  it('renders text as escaped content', () => {
    render(
      <BoardCanvas
        frame={frame(
          { id: 'text', name: 'notice.txt', kind: 'text', mediaId: 'text' },
          { text: '<script>alert("no")</script> Daily special' },
        )}
      />,
    )

    expect(screen.getByText(/Daily special/)).toBeInTheDocument()
    expect(document.querySelector('script')).not.toBeInTheDocument()
  })

  it('renders video with loop and inline autoplay attributes', () => {
    render(
      <BoardCanvas
        frame={frame({ id: 'video', name: 'intro.mp4', kind: 'video', mediaId: 'video' })}
      />,
    )

    const video = screen.getByTestId('board-video')
    expect(video).toHaveAttribute('autoplay')
    expect(video).toHaveAttribute('loop')
    expect(video).toHaveAttribute('playsinline')
    expect(video).not.toHaveAttribute('controls')
    expect(screen.getByRole('button', { name: 'Enable media' })).toBeInTheDocument()
  })

  it('selects dedicated PDF and web renderers', () => {
    const { rerender } = render(
      <BoardCanvas
        frame={frame({ id: 'pdf', name: 'menu.pdf', kind: 'pdf', mediaId: 'pdf' })}
      />,
    )
    expect(screen.getByTitle('menu.pdf')).toHaveAttribute('type', 'application/pdf')

    rerender(
      <BoardCanvas
        frame={frame(
          { id: 'web', name: 'Live menu', kind: 'web', url: 'https://example.com/menu' },
          { objectUrl: undefined },
        )}
      />,
    )
    expect(screen.getByTitle('Live menu')).toHaveAttribute(
      'src',
      'https://example.com/menu',
    )
  })
})

describe('BoardPage', () => {
  it('shows a useful first-run empty state', () => {
    render(<BoardPage config={createDefaultConfig()} loadMedia={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Your board is ready' })).toBeInTheDocument()
  })

  it('explains unsupported content without rendering it', () => {
    const config: AppConfig = {
      ...createDefaultConfig(),
      groups: [{ id: 'default', name: 'Default', content: [
        { id: 'old', name: 'deck.pptx', kind: 'unavailable', legacyPath: 'deck.pptx' },
      ] }],
    }

    render(<BoardPage config={config} loadMedia={vi.fn()} />)

    expect(screen.getByRole('status')).toHaveTextContent('Convert deck.pptx to PDF')
  })

  it('keeps the previous successful frame while a later blob is missing', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 30, 10, 0, 0))
    const config: AppConfig = {
      ...createDefaultConfig(),
      rotateIntervalSeconds: 2,
      groups: [{
        id: 'default',
        name: 'Default',
        content: [
          { id: 'a', name: 'a.jpg', kind: 'image', mediaId: 'a' },
          { id: 'b', name: 'b.jpg', kind: 'image', mediaId: 'b' },
        ],
      }],
    }
    const loadMedia = vi.fn(async (id: string) => id === 'a' ? record('a') : undefined)

    render(<BoardPage config={config} loadMedia={loadMedia} />)
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(screen.getByRole('img', { name: 'a.jpg' })).toBeInTheDocument()

    await act(async () => {
      vi.advanceTimersByTime(2_000)
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(screen.getByRole('status')).toHaveTextContent('b.jpg is unavailable')
    expect(screen.getByRole('img', { name: 'a.jpg' })).toBeInTheDocument()
  })
})
