import { createDefaultConfig, type AppConfig, type ContentItem } from './config'
import { advanceRotation, createRotationState } from './rotation'

function item(id: string): ContentItem {
  return { id, name: `${id}.jpg`, kind: 'image', mediaId: id }
}

function withItems(mode: AppConfig['rotationMode'], interval = 10): AppConfig {
  const config = createDefaultConfig()
  return {
    ...config,
    rotationMode: mode,
    rotateIntervalSeconds: interval,
    groups: [
      { id: 'first', name: 'First', content: [item('a'), item('b')] },
      { id: 'second', name: 'Second', content: [item('c')] },
    ],
  }
}

describe('rotation state', () => {
  it('rotates through the flattened interval list and wraps', () => {
    const config = withItems('interval')
    let state = createRotationState(config, 1_000)

    expect(state.activeItemId).toBe('a')
    state = advanceRotation(state, config, 10_999)
    expect(state.activeItemId).toBe('a')
    state = advanceRotation(state, config, 11_000)
    expect(state.activeItemId).toBe('b')
    state = advanceRotation(state, config, 31_000)
    expect(state.activeItemId).toBe('a')
    expect(state.rotationVersion).toBe(3)
  })

  it('shows only the first flattened item in none mode', () => {
    const config = withItems('none')
    let state = createRotationState(config, 0)

    state = advanceRotation(state, config, 500_000)

    expect(state.activeItemId).toBe('a')
    expect(state.rotationVersion).toBe(0)
  })

  it('switches to the first item of a newly active schedule group', () => {
    const config: AppConfig = {
      ...withItems('schedule'),
      timeBlocks: {
        repeat: 'Daily',
        daily: [
          { id: 'morning', groupId: 'first', start: '08:00', end: '11:00' },
          { id: 'lunch', groupId: 'second', start: '11:00', end: '14:00' },
        ],
        weekly: {},
        dated: {},
      },
    }

    let state = createRotationState(config, new Date(2026, 10, 30, 9).getTime())
    expect(state.activeGroupId).toBe('first')
    expect(state.activeItemId).toBe('a')

    state = advanceRotation(
      state,
      config,
      new Date(2026, 10, 30, 11).getTime(),
    )

    expect(state.activeGroupId).toBe('second')
    expect(state.activeItemId).toBe('c')
  })

  it('holds the last successful frame outside scheduled blocks', () => {
    const config: AppConfig = {
      ...withItems('schedule'),
      timeBlocks: {
        repeat: 'Daily',
        daily: [
          { id: 'morning', groupId: 'first', start: '08:00', end: '09:00' },
        ],
        weekly: {},
        dated: {},
      },
    }

    const state = createRotationState(config, new Date(2026, 10, 30, 8, 30).getTime())
    const afterClose = advanceRotation(
      state,
      config,
      new Date(2026, 10, 30, 12).getTime(),
    )

    expect(afterClose.activeItemId).toBe('a')
    expect(afterClose.activeGroupId).toBeNull()
    expect(afterClose.isEmpty).toBe(false)
  })

  it('recalculates immediately after a long clock suspension', () => {
    const config = withItems('interval', 5)
    const state = createRotationState(config, 0)

    const resumed = advanceRotation(state, config, 1_000_000)

    expect(resumed.activeItemId).toBe('b')
    expect(resumed.nextAt).toBe(1_005_000)
  })

  it('reports an empty board without throwing', () => {
    const config = createDefaultConfig()
    const state = createRotationState(config, 0)

    expect(state.activeItemId).toBeNull()
    expect(state.isEmpty).toBe(true)
  })
})
