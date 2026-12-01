import { useContext } from 'react'
import { AppControllerContext } from './appContext'

export function useAppConfig() {
  const controller = useContext(AppControllerContext)
  if (!controller) throw new Error('useAppConfig must be used inside AppProvider.')
  return controller
}

export function useImportFiles() {
  return useAppConfig().importFiles
}
