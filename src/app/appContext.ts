import { createContext } from 'react'
import type { AppConfig } from '../domain/config'

export interface AppControllerValue {
  config: AppConfig
  isLoading: boolean
  error: string | null
  selectedGroupId: string
  selectGroup(groupId: string): void
  updateConfig(updater: AppConfig | ((current: AppConfig) => AppConfig)): Promise<void>
  importFiles(files: readonly File[]): Promise<void>
  removeContent(itemId: string): Promise<void>
  moveContent(itemId: string, direction: -1 | 1): Promise<void>
}

export const AppControllerContext = createContext<AppControllerValue | null>(null)
