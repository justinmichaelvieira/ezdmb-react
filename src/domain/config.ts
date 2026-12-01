import { contentKindFromName, displayNameFromSource, type ContentKind } from './media'

export const SCHEMA_VERSION = 1 as const
export const MIN_ROTATION_SECONDS = 1
export const MAX_ROTATION_SECONDS = 1800
export const DEFAULT_ROTATION_SECONDS = 15

export type RotationMode = 'interval' | 'schedule' | 'none'
export type RepeatMode = 'None' | 'Daily' | 'Weekly'

export interface ContentItem {
  id: string
  name: string
  kind: ContentKind
  mediaId?: string
  url?: string
  legacyPath?: string
}

export interface ContentGroup {
  id: string
  name: string
  content: ContentItem[]
}

export interface TimeBlock {
  id: string
  groupId: string
  start: string
  end: string
}

export interface TimeBlocks {
  repeat: RepeatMode
  daily: TimeBlock[]
  weekly: Record<string, TimeBlock[]>
  dated: Record<string, TimeBlock[]>
}

export interface AppConfig {
  schemaVersion: typeof SCHEMA_VERSION
  rotationMode: RotationMode
  rotateIntervalSeconds: number
  groups: ContentGroup[]
  timeBlocks: TimeBlocks
}

export class UnsupportedConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsupportedConfigError'
  }
}

const ROTATION_MODES: readonly RotationMode[] = ['interval', 'schedule', 'none']
const REPEAT_MODES: readonly RepeatMode[] = ['None', 'Daily', 'Weekly']
const CONTENT_KINDS: readonly ContentKind[] = ['image', 'text', 'video', 'pdf', 'web', 'unavailable']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function stableId(prefix: string, value: unknown): string {
  let hash = 2166136261
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return `${prefix}-${(hash >>> 0).toString(36)}`
}

function normalizeInterval(value: unknown): number {
  const parsed = Number(value ?? DEFAULT_ROTATION_SECONDS)
  if (!Number.isFinite(parsed)) return DEFAULT_ROTATION_SECONDS
  return Math.min(MAX_ROTATION_SECONDS, Math.max(MIN_ROTATION_SECONDS, Math.trunc(parsed)))
}

function normalizeRotationMode(record: Record<string, unknown>): RotationMode {
  const key = hasOwn(record, 'rotationMode') ? 'rotationMode' : 'rotation_mode'
  if (hasOwn(record, key)) {
    const mode = record[key]
    if (typeof mode !== 'string' || !ROTATION_MODES.includes(mode as RotationMode)) {
      throw new UnsupportedConfigError(`Unsupported rotation mode: ${String(mode)}`)
    }
    return mode as RotationMode
  }

  return record.rotate_content === false ? 'none' : 'interval'
}

function normalizeContentItem(input: unknown, groupIndex: number, itemIndex: number): ContentItem {
  if (typeof input === 'string') {
    const detectedKind = contentKindFromName(input)
    return {
      id: stableId('item', `${groupIndex}:${itemIndex}:${input}`),
      name: displayNameFromSource(input),
      kind: detectedKind === 'web' ? 'web' : detectedKind && detectedKind !== 'presentation' ? detectedKind : 'unavailable',
      legacyPath: input,
      ...(detectedKind === 'web' ? { url: input } : {}),
    }
  }

  if (!isRecord(input)) {
    throw new UnsupportedConfigError('Content entries must be objects or file paths.')
  }

  const id = typeof input.id === 'string' && input.id ? input.id : stableId('item', `${groupIndex}:${itemIndex}:${input.name ?? input.url ?? ''}`)
  const name = typeof input.name === 'string' && input.name ? input.name : displayNameFromSource(String(input.url ?? input.legacyPath ?? input.mediaId ?? 'Untitled content'))
  const kind = input.kind
  if (typeof kind !== 'string' || !CONTENT_KINDS.includes(kind as ContentKind)) {
    throw new UnsupportedConfigError(`Unsupported content kind: ${String(kind)}`)
  }

  return {
    id,
    name,
    kind: kind as ContentKind,
    ...(typeof input.mediaId === 'string' ? { mediaId: input.mediaId } : {}),
    ...(typeof input.url === 'string' ? { url: input.url } : {}),
    ...(typeof input.legacyPath === 'string' ? { legacyPath: input.legacyPath } : {}),
  }
}

function normalizeGroups(record: Record<string, unknown>): ContentGroup[] {
  let inputs: unknown[] | undefined
  if (hasOwn(record, 'groups')) {
    if (!Array.isArray(record.groups)) throw new UnsupportedConfigError('groups must be an array.')
    inputs = record.groups
  } else if (hasOwn(record, 'content_groups')) {
    if (!Array.isArray(record.content_groups)) throw new UnsupportedConfigError('content_groups must be an array.')
    inputs = record.content_groups
  } else if (Array.isArray(record.imported_content)) {
    inputs = [{ id: 'default', name: 'Default', content: record.imported_content }]
  }

  if (!inputs || inputs.length === 0) {
    return [{ id: 'default', name: 'Default', content: [] }]
  }

  return inputs.map((input, groupIndex) => {
    if (!isRecord(input)) throw new UnsupportedConfigError('Content groups must be objects.')
    const id = typeof input.id === 'string' && input.id ? input.id : groupIndex === 0 ? 'default' : stableId('group', `${groupIndex}:${input.name ?? ''}`)
    const name = typeof input.name === 'string' && input.name.trim() ? input.name.trim() : `Group ${groupIndex + 1}`
    const content = input.content ?? input.items ?? []
    if (!Array.isArray(content)) throw new UnsupportedConfigError(`Group ${name} content must be an array.`)

    return {
      id,
      name,
      content: content.map((item, itemIndex) => normalizeContentItem(item, groupIndex, itemIndex)),
    }
  })
}

function normalizeTimeBlock(input: unknown, fallbackGroupId: string, index: number): TimeBlock {
  if (!isRecord(input)) throw new UnsupportedConfigError('Schedule blocks must be objects.')
  const groupId = typeof input.groupId === 'string' ? input.groupId : typeof input.group_id === 'string' ? input.group_id : fallbackGroupId
  const start = typeof input.start === 'string' ? input.start : ''
  const end = typeof input.end === 'string' ? input.end : ''
  if (!start || !end) throw new UnsupportedConfigError('Schedule blocks require start and end times.')

  return {
    id: typeof input.id === 'string' && input.id ? input.id : stableId('block', `${index}:${groupId}:${start}:${end}`),
    groupId,
    start,
    end,
  }
}

function normalizeBlockRecord(input: unknown, fallbackGroupId: string): Record<string, TimeBlock[]> {
  if (input === undefined) return {}
  if (!isRecord(input)) throw new UnsupportedConfigError('Schedule collections must be objects.')

  return Object.fromEntries(
    Object.entries(input).map(([key, blocks]) => {
      if (!Array.isArray(blocks)) throw new UnsupportedConfigError(`Schedule collection ${key} must be an array.`)
      return [key, blocks.map((block, index) => normalizeTimeBlock(block, fallbackGroupId, index))]
    }),
  )
}

function normalizeTimeBlocks(record: Record<string, unknown>, fallbackGroupId: string): TimeBlocks {
  const input = record.timeBlocks ?? record.time_blocks
  if (input === undefined) return { repeat: 'None', daily: [], weekly: {}, dated: {} }
  if (!isRecord(input)) throw new UnsupportedConfigError('time_blocks must be an object.')

  const repeat = input.repeat ?? 'None'
  if (typeof repeat !== 'string' || !REPEAT_MODES.includes(repeat as RepeatMode)) {
    throw new UnsupportedConfigError(`Unsupported schedule repeat mode: ${String(repeat)}`)
  }
  const daily = input.daily ?? []
  if (!Array.isArray(daily)) throw new UnsupportedConfigError('Daily schedule must be an array.')

  return {
    repeat: repeat as RepeatMode,
    daily: daily.map((block, index) => normalizeTimeBlock(block, fallbackGroupId, index)),
    weekly: normalizeBlockRecord(input.weekly, fallbackGroupId),
    dated: normalizeBlockRecord(input.dated, fallbackGroupId),
  }
}

export function createDefaultConfig(): AppConfig {
  return {
    schemaVersion: SCHEMA_VERSION,
    rotationMode: 'interval',
    rotateIntervalSeconds: DEFAULT_ROTATION_SECONDS,
    groups: [{ id: 'default', name: 'Default', content: [] }],
    timeBlocks: { repeat: 'None', daily: [], weekly: {}, dated: {} },
  }
}

export function normalizeConfig(input: unknown): AppConfig {
  if (!isRecord(input)) throw new UnsupportedConfigError('Configuration must be an object.')
  const groups = normalizeGroups(input)

  return {
    schemaVersion: SCHEMA_VERSION,
    rotationMode: normalizeRotationMode(input),
    rotateIntervalSeconds: normalizeInterval(input.rotateIntervalSeconds ?? input.rotate_content_time),
    groups,
    timeBlocks: normalizeTimeBlocks(input, groups[0].id),
  }
}
