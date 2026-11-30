import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { AppConfig } from '../../domain/config'

export const DB_NAME = 'ezdmb-react'
export const DB_VERSION = 1

export interface StoredMediaRecord {
  id: string
  name: string
  mimeType: string
  size: number
  blob: Blob
  addedAt: number
}

interface EzdmbDatabase extends DBSchema {
  config: {
    key: string
    value: AppConfig
  }
  media: {
    key: string
    value: StoredMediaRecord
  }
}

let databasePromise: Promise<IDBPDatabase<EzdmbDatabase>> | undefined

export class StorageOperationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageOperationError'
  }
}

export function openEzdmbDatabase(): Promise<IDBPDatabase<EzdmbDatabase>> {
  databasePromise ??= openDB<EzdmbDatabase>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore('config')
      database.createObjectStore('media', { keyPath: 'id' })
    },
  })
  return databasePromise
}

export async function closeDatabase(): Promise<void> {
  const pending = databasePromise
  databasePromise = undefined
  if (pending) {
    const database = await pending
    database.close()
  }
}
