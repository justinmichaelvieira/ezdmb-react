import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppConfig, ContentItem } from '../../domain/config'
import { getMedia } from '../../services/storage/mediaRepository'
import { getPlatformAdapter } from '../../services/platform/capacitor'
import { acquireWakeLock, releaseWakeLock } from '../../services/platform/wakeLock'
import { usePlatformLifecycle } from '../../services/platform/usePlatformLifecycle'
import type { MediaRecord } from '../../services/storage/appRepository'
import { BoardCanvas, type ResolvedFrame } from './BoardCanvas'
import { useRotation } from './useRotation'

export interface BoardPageProps {
  config: AppConfig
  loadMedia?: (id: string) => Promise<MediaRecord | undefined>
}

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result ?? '')))
    reader.addEventListener('error', () => reject(reader.error ?? new Error('Could not read text content.')))
    reader.readAsText(blob)
  })
}

async function resolveFrame(
  item: ContentItem,
  loadMedia: (id: string) => Promise<MediaRecord | undefined>,
): Promise<ResolvedFrame> {
  if (item.kind === 'web' && item.url) return { item }
  if (item.kind === 'unavailable') throw new Error(`Convert ${item.name} to PDF before adding it to the board.`)
  if (!item.mediaId) throw new Error(`${item.name} is unavailable on this device.`)

  const media = await loadMedia(item.mediaId)
  if (!media) throw new Error(`${item.name} is unavailable on this device.`)
  if (item.kind === 'text') return { item, text: await readBlobText(media.blob) }
  return { item, objectUrl: URL.createObjectURL(media.blob) }
}

export function BoardPage({ config, loadMedia = getMedia }: BoardPageProps) {
  const platform = getPlatformAdapter()
  const { onResume } = usePlatformLifecycle(platform)
  const rotation = useRotation({ config, onResume })
  const activeItem = useMemo(
    () => config.groups.flatMap((group) => group.content).find((item) => item.id === rotation.activeItemId),
    [config, rotation.activeItemId],
  )
  const [frame, setFrame] = useState<ResolvedFrame | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const renderedUrlRef = useRef<string | undefined>(undefined)
  const createdUrlsRef = useRef(new Set<string>())

  useEffect(() => {
    const syncWakeLock = () => {
      if (document.visibilityState === 'hidden') void releaseWakeLock()
      else void acquireWakeLock()
    }
    syncWakeLock()
    document.addEventListener('visibilitychange', syncWakeLock)
    return () => {
      document.removeEventListener('visibilitychange', syncWakeLock)
      void releaseWakeLock()
    }
  }, [])

  useEffect(() => {
    if (!activeItem || activeItem.kind === 'unavailable') return
    let cancelled = false

    void resolveFrame(activeItem, loadMedia).then(
      (nextFrame) => {
        if (cancelled) {
          if (nextFrame.objectUrl) URL.revokeObjectURL(nextFrame.objectUrl)
          return
        }
        if (nextFrame.objectUrl) createdUrlsRef.current.add(nextFrame.objectUrl)
        setFrame(nextFrame)
        setLoadError(null)
      },
      (error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : `${activeItem.name} could not be displayed.`)
        }
      },
    )

    return () => {
      cancelled = true
    }
  }, [activeItem, loadMedia])

  useEffect(() => {
    const previous = renderedUrlRef.current
    if (previous && previous !== frame?.objectUrl) {
      URL.revokeObjectURL(previous)
      createdUrlsRef.current.delete(previous)
    }
    renderedUrlRef.current = frame?.objectUrl
  }, [frame])

  useEffect(() => () => {
    createdUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const unsupportedMessage = activeItem?.kind === 'unavailable'
    ? `Convert ${activeItem.name} to PDF before displaying it.`
    : null

  return (
    <main className="board-page">
      <BoardCanvas frame={frame} message={unsupportedMessage ?? loadError} />
    </main>
  )
}
