import { StorageOperationError, openEzdmbDatabase, type StoredMediaRecord } from './database'

export interface MediaMetadata {
  id: string
  name: string
  mimeType: string
  addedAt: number
}

export async function getMedia(id: string): Promise<StoredMediaRecord | undefined> {
  try {
    const database = await openEzdmbDatabase()
    return await database.get('media', id)
  } catch (error) {
    throw new StorageOperationError('Could not load media from local storage.', { cause: error })
  }
}

export async function getAllMedia(): Promise<StoredMediaRecord[]> {
  try {
    const database = await openEzdmbDatabase()
    return await database.getAll('media')
  } catch (error) {
    throw new StorageOperationError('Could not list local media.', { cause: error })
  }
}

export async function putMedia(blob: Blob, metadata: MediaMetadata): Promise<void> {
  try {
    const database = await openEzdmbDatabase()
    await database.put('media', {
      ...metadata,
      size: blob.size,
      blob,
    })
  } catch (error) {
    throw new StorageOperationError('Could not save media. Check available device storage.', { cause: error })
  }
}

export async function deleteMedia(id: string): Promise<void> {
  try {
    const database = await openEzdmbDatabase()
    await database.delete('media', id)
  } catch (error) {
    throw new StorageOperationError('Could not remove media from local storage.', { cause: error })
  }
}
