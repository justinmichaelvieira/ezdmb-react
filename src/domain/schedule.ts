import type { AppConfig, ContentGroup, TimeBlock } from './config'

const MINUTES_PER_SLOT = 30
const SLOTS_PER_DAY = (24 * 60) / MINUTES_PER_SLOT
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

function timeToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!match) throw new Error(`Invalid time boundary: ${value}`)

  const hours = Number(match[1])
  const minutes = Number(match[2])
  const total = hours * 60 + minutes
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59 || total > 24 * 60) {
    throw new Error(`Invalid time boundary: ${value}`)
  }
  if (hours === 24 && minutes !== 0) {
    throw new Error(`Invalid time boundary: ${value}`)
  }
  return total
}

export function timeToSlot(value: string): number {
  const minutes = timeToMinutes(value)
  if (minutes % MINUTES_PER_SLOT !== 0) {
    throw new Error(`Schedule boundary is not on a 30-minute grid: ${value}`)
  }
  return minutes / MINUTES_PER_SLOT
}

export function isValidBlock(block: TimeBlock): boolean {
  try {
    const start = timeToSlot(block.start)
    const end = timeToSlot(block.end)
    return start >= 0 && end <= SLOTS_PER_DAY && start < end
  } catch {
    return false
  }
}

function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function blocksForDate(config: AppConfig, at: Date): TimeBlock[] {
  switch (config.timeBlocks.repeat) {
    case 'Daily':
      return config.timeBlocks.daily
    case 'Weekly':
      return config.timeBlocks.weekly[WEEKDAYS[at.getDay()]] ?? []
    case 'None':
      return config.timeBlocks.dated[localDateKey(at)] ?? []
  }
}

function isActiveAt(block: TimeBlock, at: Date): boolean {
  if (!isValidBlock(block)) return false
  const currentMinutes = at.getHours() * 60 + at.getMinutes()
  return timeToMinutes(block.start) <= currentMinutes && currentMinutes < timeToMinutes(block.end)
}

export function getActiveGroup(config: AppConfig, at: Date): ContentGroup | null {
  const activeIds = new Set(
    blocksForDate(config, at)
      .filter((block) => isActiveAt(block, at))
      .map((block) => block.groupId),
  )

  return config.groups.find((group) => activeIds.has(group.id)) ?? null
}
