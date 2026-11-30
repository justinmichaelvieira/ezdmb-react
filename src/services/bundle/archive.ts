import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { normalizeConfig, type AppConfig } from '../../domain/config'
import { contentKindFromName } from '../../domain/media'
import type { MediaRecord } from '../storage/appRepository'
import { normalizeLegacyBundle } from './legacyConfig'
import { BundleArchiveError, DEFAULT_BUNDLE_LIMITS, type BundleLimits } from './limits'

export interface ImportedBundle {
  config: AppConfig
  mediaRecords: MediaRecord[]
}

interface BundleManifestEntry {
  id: string
  name: string
  path: string
  mimeType: string
  size: number
  addedAt: number
}

interface BundleManifest {
  format: 'ezdmb-react'
  version: 1
  config: 'dmb_config.json'
  media: BundleManifestEntry[]
}

function safeArchivePath(path: string): boolean {
  const normalized = path.replace(/\\/g, '/')
  return !normalized.startsWith('/')
    && !/^[A-Za-z]:/.test(normalized)
    && normalized.split('/').every((segment) => segment !== '..' && segment !== '')
}

function parseJson(bytes: Uint8Array, label: string): unknown {
  try {
    return JSON.parse(strFromU8(bytes))
  } catch (error) {
    throw new BundleArchiveError(`The bundle contains an invalid ${label}.`, { cause: error })
  }
}

function validateArchiveEntries(
  data: Uint8Array,
  limits: BundleLimits,
): Record<string, Uint8Array> {
  let fileCount = 0
  let totalSize = 0
  try {
    return unzipSync(data, {
      filter(file) {
        if (!safeArchivePath(file.name) && !file.name.endsWith('/')) {
          throw new BundleArchiveError(`Unsafe bundle path: ${file.name}`)
        }
        if (file.name.endsWith('/')) return false
        fileCount += 1
        totalSize += file.originalSize
        if (fileCount > limits.maxFiles) throw new BundleArchiveError(`The bundle exceeds the ${limits.maxFiles}-file limit.`)
        if (totalSize > limits.maxUncompressedBytes) throw new BundleArchiveError('The bundle exceeds the uncompressed size limit.')
        return true
      },
    })
  } catch (error) {
    if (error instanceof BundleArchiveError) throw error
    throw new BundleArchiveError('The selected file is not a valid ZIP bundle.', { cause: error })
  }
}

function isManifest(value: unknown): value is BundleManifest {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<BundleManifest>
  return candidate.format === 'ezdmb-react'
    && candidate.version === 1
    && candidate.config === 'dmb_config.json'
    && Array.isArray(candidate.media)
}

async function normalizeReactBundle(
  rawManifest: unknown,
  rawConfig: unknown,
  entries: Record<string, Uint8Array>,
): Promise<ImportedBundle> {
  if (!isManifest(rawManifest)) throw new BundleArchiveError('The bundle manifest is not supported.')
  const config = normalizeConfig(rawConfig)
  const records: MediaRecord[] = []
  const seenPaths = new Set<string>()

  for (const item of rawManifest.media) {
    if (!item || typeof item !== 'object') throw new BundleArchiveError('The bundle manifest contains invalid media.')
    if (!item.id || !item.name || !safeArchivePath(item.path) || seenPaths.has(item.path)) {
      throw new BundleArchiveError('The bundle manifest contains ambiguous media paths.')
    }
    seenPaths.add(item.path)
    const kind = contentKindFromName(item.name)
    if (!kind || kind === 'presentation') throw new BundleArchiveError(`Unsupported bundle file: ${item.name}`)
    const bytes = entries[item.path]
    if (!bytes) throw new BundleArchiveError(`The bundle is missing media file: ${item.path}`)
    if (bytes.byteLength !== item.size) throw new BundleArchiveError(`The bundle media size does not match: ${item.name}`)
    records.push({
      id: item.id,
      name: item.name,
      mimeType: item.mimeType,
      size: item.size,
      blob: new Blob([new Uint8Array(bytes)], { type: item.mimeType }),
      addedAt: item.addedAt,
    })
  }

  const mediaIds = new Set(records.map((record) => record.id))
  for (const group of config.groups) {
    for (const item of group.content) {
      if (item.kind !== 'web' && item.kind !== 'unavailable' && (!item.mediaId || !mediaIds.has(item.mediaId))) {
        throw new BundleArchiveError(`The bundle is missing the file referenced by ${item.name}.`)
      }
    }
  }

  const allowed = new Set(['manifest.json', 'dmb_config.json', ...seenPaths])
  const unexpected = Object.keys(entries).find((path) => !allowed.has(path))
  if (unexpected) throw new BundleArchiveError(`The bundle contains an unexpected file: ${unexpected}`)
  return { config, mediaRecords: records }
}

export async function importBundle(
  blob: Blob,
  limits: BundleLimits = DEFAULT_BUNDLE_LIMITS,
): Promise<ImportedBundle> {
  const entries = validateArchiveEntries(new Uint8Array(await blob.arrayBuffer()), limits)
  const configBytes = entries['dmb_config.json']
  if (!configBytes) throw new BundleArchiveError('The bundle does not contain dmb_config.json.')
  const rawConfig = parseJson(configBytes, 'dmb_config.json')

  if (entries['manifest.json']) {
    return normalizeReactBundle(parseJson(entries['manifest.json'], 'manifest'), rawConfig, entries)
  }
  return normalizeLegacyBundle(rawConfig, entries)
}

function safeFileName(name: string): string {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '')
  return safe || 'content'
}

export async function exportBundle(
  rawConfig: AppConfig,
  mediaRecords: readonly MediaRecord[],
): Promise<Blob> {
  const config = normalizeConfig(rawConfig)
  const referencedIds = new Set(
    config.groups.flatMap((group) => group.content)
      .map((item) => item.mediaId)
      .filter((id): id is string => Boolean(id)),
  )
  const records = [...mediaRecords]
    .filter((record) => referencedIds.has(record.id))
    .sort((left, right) => left.id.localeCompare(right.id))
  if (records.length !== referencedIds.size) {
    throw new BundleArchiveError('Cannot export because one or more referenced content files are missing.')
  }

  const entries: Record<string, Uint8Array> = {
    'dmb_config.json': strToU8(JSON.stringify(config)),
  }
  const manifest: BundleManifest = {
    format: 'ezdmb-react',
    version: 1,
    config: 'dmb_config.json',
    media: [],
  }

  await Promise.all(records.map(async (record, index) => {
    const path = `media/${String(index).padStart(4, '0')}-${safeFileName(record.name)}`
    entries[path] = new Uint8Array(await record.blob.arrayBuffer())
    manifest.media.push({
      id: record.id,
      name: record.name,
      path,
      mimeType: record.mimeType,
      size: record.size,
      addedAt: record.addedAt,
    })
  }))
  manifest.media.sort((left, right) => left.path.localeCompare(right.path))
  entries['manifest.json'] = strToU8(JSON.stringify(manifest))
  return new Blob([zipSync(entries, { level: 6 })], { type: 'application/zip' })
}
