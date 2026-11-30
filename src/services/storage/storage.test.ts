// @vitest-environment node
import 'fake-indexeddb/auto'
import { deleteDB } from 'idb'
import { afterEach, beforeEach, vi } from 'vitest'
import { createDefaultConfig } from '../../domain/config'
import {
  DB_NAME,
  StorageOperationError,
  closeDatabase,
} from './database'
import { getConfig, saveConfig } from './configRepository'
import { getMedia, putMedia } from './mediaRepository'
import { replaceAppState, type MediaRecord } from './appRepository'

function changedConfig(seconds: number) {
  return { ...createDefaultConfig(), rotateIntervalSeconds: seconds }
}

function mediaRecord(id: string, contents: string): MediaRecord {
  return {
    id,
    name: `${id}.txt`,
    mimeType: 'text/plain',
    size: contents.length,
    blob: new Blob([contents], { type: 'text/plain' }),
    addedAt: 1,
  }
}

beforeEach(async () => {
  await closeDatabase()
  await deleteDB(DB_NAME)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await closeDatabase()
  await deleteDB(DB_NAME)
})

describe('storage repositories', () => {
  it('returns and persists the default configuration on first use', async () => {
    await expect(getConfig()).resolves.toEqual(createDefaultConfig())

    await saveConfig(changedConfig(42))

    await expect(getConfig()).resolves.toEqual(changedConfig(42))
  })

  it('stores and retrieves app-owned media blobs', async () => {
    const record = mediaRecord('menu', 'daily special')

    await putMedia(record.blob, {
      id: record.id,
      name: record.name,
      mimeType: record.mimeType,
      addedAt: record.addedAt,
    })

    const stored = await getMedia('menu')
    expect(stored).toMatchObject({
      id: 'menu',
      name: 'menu.txt',
      mimeType: 'text/plain',
      size: 13,
    })
    await expect(stored?.blob.text()).resolves.toBe('daily special')
    await expect(getMedia('missing')).resolves.toBeUndefined()
  })

  it('replaces config and media together', async () => {
    await saveConfig(changedConfig(5))
    await putMedia(new Blob(['old']), {
      id: 'old',
      name: 'old.txt',
      mimeType: 'text/plain',
      addedAt: 1,
    })

    await replaceAppState(changedConfig(60), [mediaRecord('new', 'new content')])

    await expect(getConfig()).resolves.toEqual(changedConfig(60))
    await expect(getMedia('old')).resolves.toBeUndefined()
    await expect(getMedia('new')).resolves.toMatchObject({ id: 'new' })
  })

  it('rolls back the entire replacement when a media write fails', async () => {
    const oldConfig = changedConfig(25)
    await saveConfig(oldConfig)
    await putMedia(new Blob(['old']), {
      id: 'old',
      name: 'old.txt',
      mimeType: 'text/plain',
      addedAt: 1,
    })

    const originalPut = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey,
    ) {
      if ((value as MediaRecord)?.id === 'fail') {
        throw new DOMException('Storage quota exceeded', 'QuotaExceededError')
      }
      return key === undefined
        ? originalPut.call(this, value)
        : originalPut.call(this, value, key)
    })

    await expect(
      replaceAppState(changedConfig(99), [
        mediaRecord('staged', 'new'),
        mediaRecord('fail', 'too large'),
      ]),
    ).rejects.toBeInstanceOf(StorageOperationError)

    await expect(getConfig()).resolves.toEqual(oldConfig)
    await expect(getMedia('old')).resolves.toMatchObject({ id: 'old' })
    await expect(getMedia('staged')).resolves.toBeUndefined()
  })
})
