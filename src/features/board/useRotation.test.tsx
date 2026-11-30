import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { createDefaultConfig, type AppConfig } from '../../domain/config'
import { useRotation, type ResumeSubscription } from './useRotation'

function intervalConfig(): AppConfig {
  return {
    ...createDefaultConfig(),
    rotateIntervalSeconds: 2,
    groups: [
      {
        id: 'default',
        name: 'Default',
        content: [
          { id: 'a', name: 'a.jpg', kind: 'image', mediaId: 'a' },
          { id: 'b', name: 'b.jpg', kind: 'image', mediaId: 'b' },
        ],
      },
    ],
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 30, 9, 0, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useRotation', () => {
  it('advances the active item on the rotation timer', () => {
    const { result } = renderHook(() =>
      useRotation({ config: intervalConfig(), now: () => Date.now() }),
    )

    expect(result.current.activeItemId).toBe('a')
    act(() => vi.advanceTimersByTime(2_000))
    expect(result.current.activeItemId).toBe('b')
  })

  it('refreshes schedule state through a platform resume subscription', () => {
    let resume: (() => void) | undefined
    const cleanup = vi.fn()
    const onResume: ResumeSubscription = vi.fn((listener) => {
      resume = listener
      return cleanup
    })
    const config: AppConfig = {
      ...intervalConfig(),
      rotationMode: 'schedule',
      groups: [
        { ...intervalConfig().groups[0], id: 'morning' },
        {
          id: 'lunch',
          name: 'Lunch',
          content: [{ id: 'lunch', name: 'lunch.jpg', kind: 'image', mediaId: 'lunch' }],
        },
      ],
      timeBlocks: {
        repeat: 'Daily',
        daily: [
          { id: 'morning', groupId: 'morning', start: '09:00', end: '11:00' },
          { id: 'lunch', groupId: 'lunch', start: '11:00', end: '14:00' },
        ],
        weekly: {},
        dated: {},
      },
    }

    const { result, unmount } = renderHook(() =>
      useRotation({ config, now: () => Date.now(), onResume }),
    )
    expect(result.current.activeGroupId).toBe('morning')

    vi.setSystemTime(new Date(2026, 10, 30, 11, 30))
    act(() => resume?.())

    expect(result.current.activeGroupId).toBe('lunch')
    expect(result.current.activeItemId).toBe('lunch')
    unmount()
    expect(cleanup).toHaveBeenCalledOnce()
  })
})
