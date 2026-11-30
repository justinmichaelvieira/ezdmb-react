import { normalizeConfig, type AppConfig, type ContentItem } from '../../domain/config'
import { contentKindFromName, displayNameFromSource, type ContentKind } from '../../domain/media'
import type { MediaRecord } from '../storage/appRepository'
import { BundleArchiveError } from './limits'

function basename(value: string): string {
  return value.split(/[\\/]/).pop() ?? value
}

function stableMediaId(name: string, index: number): string {
  let hash = 2166136261
  for (const char of `${index}:${name}`) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return `legacy-${(hash >>> 0).toString(36)}`
}

function mimeTypeForKind(kind: ContentKind): string {
  if (kind === 'image') return 'image/*'
  if (kind === 'text') return 'text/plain'
  if (kind === 'video') return 'video/*'
  if (kind === 'pdf') return 'application/pdf'
  if (kind === 'web') return 'text/html'
  return 'application/octet-stream'
}

export async function normalizeLegacyBundle(
  rawConfig: unknown,
  entries: Record<string, Uint8Array>,
): Promise<{ config: AppConfig; mediaRecords: MediaRecord[] }> {
  const config = normalizeConfig(rawConfig)
  const mediaEntries = Object.entries(entries).filter(([path]) => path !== 'dmb_config.json')
  const byBasename = new Map<string, [string, Uint8Array]>()

  for (const entry of mediaEntries) {
    const [path, bytes] = entry
    const name = basename(path).toLocaleLowerCase()
    if (byBasename.has(name)) throw new BundleArchiveError(`The bundle contains duplicate file names: ${basename(path)}`)
    const kind = contentKindFromName(path)
    if (!kind || kind === 'presentation') {
      throw new BundleArchiveError(`Unsupported bundle file: ${path}. Convert presentations to PDF before exporting.`)
    }
    byBasename.set(name, [path, bytes])
  }

  const mediaRecords: MediaRecord[] = []
  let mediaIndex = 0
  const groups = config.groups.map((group) => ({
    ...group,
    content: group.content.map((item): ContentItem => {
      if (item.kind === 'web') return item
      const source = item.legacyPath ?? item.name
      const match = byBasename.get(basename(source).toLocaleLowerCase())
      if (!match) throw new BundleArchiveError(`The bundle is missing content file: ${basename(source)}`)
      const [path, bytes] = match
      const detected = contentKindFromName(path)
      if (!detected || detected === 'presentation') throw new BundleArchiveError(`Unsupported bundle file: ${path}`)
      const id = stableMediaId(path, mediaIndex)
      mediaIndex += 1
      mediaRecords.push({
        id,
        name: basename(path),
        mimeType: mimeTypeForKind(detected),
        size: bytes.byteLength,
        blob: new Blob([new Uint8Array(bytes)], { type: mimeTypeForKind(detected) }),
        addedAt: Date.now(),
      })
      return {
        id,
        name: displayNameFromSource(path),
        kind: detected,
        mediaId: id,
      }
    }),
  }))

  return { config: { ...config, groups }, mediaRecords }
}
