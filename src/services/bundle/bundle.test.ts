// @vitest-environment node
import { strToU8, zipSync } from 'fflate'
import { afterEach, vi } from 'vitest'
import { createDefaultConfig, type AppConfig } from '../../domain/config'
import type { MediaRecord } from '../storage/appRepository'
import { importBundle, exportBundle } from './archive'
import { downloadBundle } from './download'
import { BundleArchiveError } from './limits'

function zipBlob(entries: Record<string, Uint8Array>): Blob {
  return new Blob([zipSync(entries)], { type: 'application/zip' })
}

function legacyBundle(extra: Record<string, Uint8Array> = {}, config: unknown = {
  rotate_content: true,
  rotate_content_time: 15,
  content_groups: [{ id: 'default', name: 'Default', content: ['C:\\menus\\menu.jpg'] }],
  time_blocks: { repeat: 'None', daily: [], weekly: {}, dated: {} },
}): Blob {
  return zipBlob({
    'dmb_config.json': strToU8(JSON.stringify(config)),
    'menu.jpg': strToU8('image'),
    ...extra,
  })
}

function record(id: string, name: string, data: string): MediaRecord {
  return {
    id,
    name,
    mimeType: name.endsWith('.txt') ? 'text/plain' : 'image/jpeg',
    size: data.length,
    blob: new Blob([data], { type: name.endsWith('.txt') ? 'text/plain' : 'image/jpeg' }),
    addedAt: 123,
  }
}

afterEach(() => vi.restoreAllMocks())

describe('bundle archives', () => {
  it('imports a legacy Python bundle and binds files to normalized items', async () => {
    const imported = await importBundle(legacyBundle())

    expect(imported.config.rotationMode).toBe('interval')
    expect(imported.config.groups[0].content[0]).toMatchObject({
      name: 'menu.jpg',
      kind: 'image',
    })
    expect(imported.config.groups[0].content[0].mediaId).toBeTruthy()
    expect(imported.mediaRecords).toHaveLength(1)
    expect(new TextDecoder().decode(await imported.mediaRecords[0].blob.arrayBuffer())).toBe('image')
  })

  it('round-trips a React bundle without losing config or media', async () => {
    const media = record('photo', 'menu.jpg', 'photo-data')
    const config: AppConfig = {
      ...createDefaultConfig(),
      groups: [{
        id: 'default',
        name: 'Default',
        content: [{ id: 'photo', name: 'menu.jpg', kind: 'image', mediaId: 'photo' }],
      }],
    }

    const imported = await importBundle(await exportBundle(config, [media]))

    expect(imported.config).toEqual(config)
    expect(imported.mediaRecords).toHaveLength(1)
    await expect(imported.mediaRecords[0].blob.text()).resolves.toBe('photo-data')
  })

  it.each([
    ['duplicate basenames', () => legacyBundle({
      'other/menu.jpg': strToU8('duplicate'),
    }), undefined],
    ['path traversal', () => legacyBundle({
      '../escape.txt': strToU8('escape'),
    }), undefined],
    ['unsupported media', () => legacyBundle({
      'deck.pptx': strToU8('deck'),
    }, {
      rotate_content: true,
      rotate_content_time: 15,
      imported_content: ['deck.pptx'],
    }), undefined],
    ['malformed config', () => zipBlob({
      'dmb_config.json': strToU8('{not json'),
      'menu.jpg': strToU8('image'),
    }), undefined],
    ['file count limit', () => legacyBundle(), { maxFiles: 1, maxUncompressedBytes: 1000 }],
    ['uncompressed size limit', () => legacyBundle(), { maxFiles: 10, maxUncompressedBytes: 4 }],
  ] as const)('rejects %s', async (_name, bundle, limits) => {
    await expect(importBundle(bundle(), limits)).rejects.toBeInstanceOf(BundleArchiveError)
  })
})

describe('downloadBundle', () => {
  it('rejects non-HTTP protocols', async () => {
    await expect(downloadBundle('file:///menu.zip')).rejects.toThrow('HTTP or HTTPS')
  })

  it('surfaces HTTP and CORS-like failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(downloadBundle('https://example.com/menu.zip')).rejects.toThrow(
      'CORS or network',
    )
  })
})
