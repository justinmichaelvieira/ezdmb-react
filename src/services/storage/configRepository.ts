import { createDefaultConfig, normalizeConfig, type AppConfig } from '../../domain/config'
import { StorageOperationError, openEzdmbDatabase } from './database'

const CONFIG_KEY = 'current'

export async function getConfig(): Promise<AppConfig> {
  try {
    const database = await openEzdmbDatabase()
    const stored = await database.get('config', CONFIG_KEY)
    if (stored) return normalizeConfig(stored)

    const defaults = createDefaultConfig()
    await database.put('config', defaults, CONFIG_KEY)
    return defaults
  } catch (error) {
    throw new StorageOperationError('Could not load the ezdmb configuration.', { cause: error })
  }
}

export async function saveConfig(config: AppConfig): Promise<void> {
  try {
    const database = await openEzdmbDatabase()
    await database.put('config', normalizeConfig(config), CONFIG_KEY)
  } catch (error) {
    throw new StorageOperationError('Could not save the ezdmb configuration. Check available device storage.', { cause: error })
  }
}
