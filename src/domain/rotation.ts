import type { AppConfig, ContentItem } from './config'
import { getActiveGroup } from './schedule'

export interface RotationState {
  activeItemId: string | null
  activeGroupId: string | null
  isEmpty: boolean
  rotationVersion: number
  nextAt: number
  currentIndex: number
  lastItemId: string | null
  itemSignature: string
}

function activeContent(config: AppConfig, now: number): {
  groupId: string | null
  items: ContentItem[]
} {
  if (config.rotationMode === 'schedule') {
    const group = getActiveGroup(config, new Date(now))
    return { groupId: group?.id ?? null, items: group?.content ?? [] }
  }

  const items = config.groups.flatMap((group) => group.content)
  return { groupId: null, items: config.rotationMode === 'none' ? items.slice(0, 1) : items }
}

function signature(config: AppConfig, groupId: string | null, items: ContentItem[]): string {
  return `${config.rotationMode}:${groupId ?? ''}:${items.map((item) => item.id).join(',')}`
}

function withSelectedItem(
  state: RotationState,
  itemId: string | null,
  groupId: string | null,
  nextAt: number,
  currentIndex: number,
  itemSignature: string,
  versionIncrement = itemId !== null && itemId !== state.activeItemId ? 1 : 0,
): RotationState {
  const lastItemId = itemId ?? state.lastItemId
  const activeItemId = itemId ?? state.lastItemId
  return {
    activeItemId,
    activeGroupId: groupId,
    isEmpty: activeItemId === null,
    rotationVersion: state.rotationVersion + versionIncrement,
    nextAt,
    currentIndex,
    lastItemId,
    itemSignature,
  }
}

export function createRotationState(config: AppConfig, now: number): RotationState {
  const { groupId, items } = activeContent(config, now)
  const itemId = items[0]?.id ?? null
  const intervalMs = config.rotateIntervalSeconds * 1000

  return {
    activeItemId: itemId,
    activeGroupId: groupId,
    isEmpty: itemId === null,
    rotationVersion: 0,
    nextAt: now + intervalMs,
    currentIndex: 0,
    lastItemId: itemId,
    itemSignature: signature(config, groupId, items),
  }
}

export function advanceRotation(
  state: RotationState,
  config: AppConfig,
  now: number,
): RotationState {
  const { groupId, items } = activeContent(config, now)
  const nextSignature = signature(config, groupId, items)
  const intervalMs = Math.max(config.rotateIntervalSeconds, 1) * 1000

  if (nextSignature !== state.itemSignature) {
    const itemId = items[0]?.id ?? null
    return withSelectedItem(state, itemId, groupId, now + intervalMs, 0, nextSignature)
  }

  if (config.rotationMode === 'schedule' && groupId === null) {
    return withSelectedItem(
      state,
      null,
      null,
      state.nextAt,
      state.currentIndex,
      state.itemSignature,
      0,
    )
  }

  if (config.rotationMode === 'none' || items.length === 0 || now < state.nextAt) {
    return state
  }

  const missedSteps = Math.floor((now - state.nextAt) / intervalMs) + 1
  const steps = missedSteps > 3 ? 1 : missedSteps
  const currentIndex = (state.currentIndex + steps) % items.length
  const itemId = items[currentIndex].id

  return withSelectedItem(
    state,
    itemId,
    groupId,
    missedSteps > 3 ? now + intervalMs : state.nextAt + steps * intervalMs,
    currentIndex,
    nextSignature,
    steps,
  )
}
