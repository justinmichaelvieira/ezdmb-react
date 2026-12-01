import { normalizeConfig, type AppConfig } from '../../domain/config'
import {
  StorageOperationError,
  openEzdmbDatabase,
  type StoredMediaRecord,
} from './database'

export type MediaRecord = StoredMediaRecord

export async function replaceAppState(
  config: AppConfig,
  mediaRecords: readonly MediaRecord[],
): Promise<void> {
  const database = await openEzdmbDatabase()
  const transaction = database.transaction(['config', 'media'], 'readwrite')

  try {
    await transaction.objectStore('media').clear()
    for (const record of mediaRecords) {
      if (!(record.blob instanceof Blob)) {
        throw new StorageOperationError(`Media record ${record.id} has no file data.`)
      }
      await transaction.objectStore('media').put(record)
    }
    await transaction.objectStore('config').put(normalizeConfig(config), 'current')
    await transaction.done
  } catch (error) {
    try {
      transaction.abort()
    } catch {
      // The transaction may already be inactive after an IndexedDB request error.
    }
    await transaction.done.catch(() => undefined)
    if (error instanceof StorageOperationError) throw error
    throw new StorageOperationError('Could not replace the local board state. Your previous content was kept.', { cause: error })
  }
}
