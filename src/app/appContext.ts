import { createContext } from 'react'
import type { AppConfig } from '../domain/config'
import type { MediaRecord } from '../services/storage/appRepository'

export interface AppControllerValue {
  config: AppConfig
  isLoading: boolean
  error: string | null
  selectedGroupId: string
  selectGroup(groupId: string): void
  updateConfig(updater: AppConfig | ((current: AppConfig) => AppConfig)): Promise<void>
  importFiles(files: readonly File[]): Promise<void>
  addWebPage(url: string): Promise<boolean>
  removeContent(itemId: string): Promise<void>
  moveContent(itemId: string, direction: -1 | 1): Promise<void>
  applyBoardState(config: AppConfig, media: MediaRecord[]): Promise<void>
  getBoardSnapshot(): Promise<{ config: AppConfig; media: MediaRecord[] }>
}

export const AppControllerContext = createContext<AppControllerValue | null>(null)
