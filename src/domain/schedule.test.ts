import type { AppConfig, ContentGroup, TimeBlock } from './config'
import { getActiveGroup, isValidBlock, timeToSlot } from './schedule'

const groups: ContentGroup[] = [
  { id: 'first', name: 'First', content: [] },
  { id: 'second', name: 'Second', content: [] },
]

function configWith(
  repeat: AppConfig['timeBlocks']['repeat'],
  blocks: Partial<AppConfig['timeBlocks']>,
): AppConfig {
  return {
    schemaVersion: 1,
    rotationMode: 'schedule',
    rotateIntervalSeconds: 15,
    groups,
    timeBlocks: {
      repeat,
      daily: [],
      weekly: {},
      dated: {},
      ...blocks,
    },
  }
}

function block(groupId: string, start: string, end: string): TimeBlock {
  return { id: `${groupId}-${start}`, groupId, start, end }
}

describe('schedule selection', () => {
  it('selects a daily group during the active half-open interval', () => {
    const config = configWith('Daily', {
      daily: [block('second', '08:30', '10:00')],
    })

    expect(getActiveGroup(config, new Date(2026, 10, 30, 8, 30))).toEqual(groups[1])
    expect(getActiveGroup(config, new Date(2026, 10, 30, 9, 59))).toEqual(groups[1])
    expect(getActiveGroup(config, new Date(2026, 10, 30, 10, 0))).toBeNull()
  })

  it('selects the current weekday for weekly schedules', () => {
    const config = configWith('Weekly', {
      weekly: { Monday: [block('first', '00:00', '24:00')] },
    })

    expect(getActiveGroup(config, new Date(2026, 10, 30, 23, 59))).toEqual(groups[0])
    expect(getActiveGroup(config, new Date(2026, 11, 1, 9, 0))).toBeNull()
  })

  it('selects a dated block for None repeat mode', () => {
    const config = configWith('None', {
      dated: { '2026-11-30': [block('second', '10:00', '11:30')] },
    })

    expect(getActiveGroup(config, new Date(2026, 10, 30, 10, 0))).toEqual(groups[1])
    expect(getActiveGroup(config, new Date(2026, 11, 1, 10, 0))).toBeNull()
  })

  it('uses group order when more than one group overlaps', () => {
    const config = configWith('Daily', {
      daily: [
        block('second', '09:00', '12:00'),
        block('first', '09:30', '11:30'),
      ],
    })

    expect(getActiveGroup(config, new Date(2026, 10, 30, 10, 0))).toEqual(groups[0])
  })

  it('returns null for a deleted or unknown scheduled group', () => {
    const config = configWith('Daily', {
      daily: [block('missing', '00:00', '24:00')],
    })

    expect(getActiveGroup(config, new Date(2026, 10, 30, 12, 0))).toBeNull()
  })
})

describe('schedule boundaries', () => {
  it.each([
    ['00:00', 0],
    ['00:30', 1],
    ['08:00', 16],
    ['23:30', 47],
    ['24:00', 48],
  ])('converts %s to slot %i', (time, slot) => {
    expect(timeToSlot(time)).toBe(slot)
  })

  it('rejects malformed, non-grid-aligned, and reversed blocks', () => {
    expect(isValidBlock(block('first', '09:00', '10:00'))).toBe(true)
    expect(isValidBlock(block('first', '23:30', '24:00'))).toBe(true)
    expect(isValidBlock(block('first', '10:00', '09:30'))).toBe(false)
    expect(isValidBlock(block('first', '09:15', '10:00'))).toBe(false)
    expect(isValidBlock(block('first', '24:00', '24:00'))).toBe(false)
    expect(isValidBlock(block('first', 'tomorrow', 'later'))).toBe(false)
  })
})
