import { useEffect, useRef, useState, type PropsWithChildren } from 'react'
import { createDefaultConfig, type AppConfig, type ContentItem } from '../domain/config'
import { contentKindFromName } from '../domain/media'
import { replaceAppState, type MediaRecord } from '../services/storage/appRepository'
import { getConfig, saveConfig } from '../services/storage/configRepository'
import { getAllMedia } from '../services/storage/mediaRepository'
import { AppControllerContext, type AppControllerValue } from './appContext'

export interface AppStorageRepository {
  loadConfig(): Promise<AppConfig>
  saveConfig(config: AppConfig): Promise<void>
  listMedia(): Promise<MediaRecord[]>
  replaceState(config: AppConfig, media: MediaRecord[]): Promise<void>
}

const defaultRepository: AppStorageRepository = {
  loadConfig: getConfig,
  saveConfig,
  listMedia: getAllMedia,
  replaceState: replaceAppState,
}

function makeMediaId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `media-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The board could not save this change.'
}

export function AppProvider({
  children,
  repository = defaultRepository,
}: PropsWithChildren<{ repository?: AppStorageRepository }>) {
  const [config, setConfig] = useState<AppConfig>(createDefaultConfig)
  const configRef = useRef(config)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedGroupId, setSelectedGroupId] = useState('default')

  useEffect(() => {
    let cancelled = false
    void repository.loadConfig().then(
      (loaded) => {
        if (cancelled) return
        configRef.current = loaded
        setConfig(loaded)
        setSelectedGroupId(loaded.groups[0]?.id ?? 'default')
        setIsLoading(false)
      },
      (loadError: unknown) => {
        if (cancelled) return
        setError(errorMessage(loadError))
        setIsLoading(false)
      },
    )
    return () => { cancelled = true }
  }, [repository])

  const selectedGroup = config.groups.find((group) => group.id === selectedGroupId) ?? config.groups[0]
  const selectedId = selectedGroup?.id ?? 'default'

  const updateConfig = async (updater: AppConfig | ((current: AppConfig) => AppConfig)) => {
    const previous = configRef.current
    const next = typeof updater === 'function' ? updater(previous) : updater
    configRef.current = next
    setConfig(next)
    try {
      await repository.saveConfig(next)
      setError(null)
    } catch (saveError) {
      if (configRef.current === next) {
        configRef.current = previous
        setConfig(previous)
      }
      setError(errorMessage(saveError))
      throw saveError
    }
  }

  const importFiles = async (files: readonly File[]) => {
    if (files.length === 0) return
    const rejected = files.find((file) => contentKindFromName(file.name) === 'presentation')
    if (rejected) {
      setError(`Convert ${rejected.name} to PDF before adding it to the board.`)
      return
    }
    const unsupported = files.find((file) => !contentKindFromName(file.name))
    if (unsupported) {
      setError(`${unsupported.name} is not a supported content file.`)
      return
    }

    const addedAt = Date.now()
    const records = files.map<MediaRecord>((file) => ({
      id: makeMediaId(),
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      blob: file,
      addedAt,
    }))
    const imported = records.map<ContentItem>((record) => ({
      id: record.id,
      name: record.name,
      kind: contentKindFromName(record.name) as ContentItem['kind'],
      mediaId: record.id,
    }))

    try {
      const existing = await repository.listMedia()
      const current = configRef.current
      const next: AppConfig = {
        ...current,
        groups: current.groups.map((group) =>
          group.id === selectedId ? { ...group, content: [...group.content, ...imported] } : group,
        ),
      }
      await repository.replaceState(next, [...existing, ...records])
      configRef.current = next
      setConfig(next)
      setError(null)
    } catch (importError) {
      setError(errorMessage(importError))
      throw importError
    }
  }

  const addWebPage = async (value: string): Promise<boolean> => {
    let url: URL
    try {
      url = new URL(value.trim())
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('Enter a valid HTTP or HTTPS URL.')
      }
    } catch {
      setError('Enter a valid HTTP or HTTPS URL.')
      return false
    }

    await updateConfig((current) => ({
      ...current,
      groups: current.groups.map((group) => group.id === selectedId
        ? {
            ...group,
            content: [...group.content, {
              id: makeMediaId(),
              name: url.hostname,
              kind: 'web',
              url: url.toString(),
            }],
          }
        : group),
    }))
    return true
  }

  const removeContent = async (itemId: string) => {
    await updateConfig((current) => ({
      ...current,
      groups: current.groups.map((group) => ({
        ...group,
        content: group.content.filter((item) => item.id !== itemId),
      })),
    }))
  }

  const moveContent = async (itemId: string, direction: -1 | 1) => {
    await updateConfig((current) => ({
      ...current,
      groups: current.groups.map((group) => {
        const index = group.content.findIndex((item) => item.id === itemId)
        const destination = index + direction
        if (index < 0 || destination < 0 || destination >= group.content.length) return group
        const content = [...group.content]
        const [moved] = content.splice(index, 1)
        content.splice(destination, 0, moved)
        return { ...group, content }
      }),
    }))
  }

  const applyBoardState = async (nextConfig: AppConfig, media: MediaRecord[]) => {
    try {
      await repository.replaceState(nextConfig, media)
      configRef.current = nextConfig
      setConfig(nextConfig)
      setSelectedGroupId(nextConfig.groups[0]?.id ?? 'default')
      setError(null)
    } catch (bundleError) {
      setError(errorMessage(bundleError))
      throw bundleError
    }
  }

  const getBoardSnapshot = async () => ({
    config: configRef.current,
    media: await repository.listMedia(),
  })

  const value: AppControllerValue = {
    config,
    isLoading,
    error,
    selectedGroupId: selectedId,
    selectGroup: setSelectedGroupId,
    updateConfig,
    importFiles,
    addWebPage,
    removeContent,
    moveContent,
    applyBoardState,
    getBoardSnapshot,
  }

  return <AppControllerContext.Provider value={value}>{children}</AppControllerContext.Provider>
}
