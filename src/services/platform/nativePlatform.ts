import { App } from '@capacitor/app'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { ScreenOrientation } from '@capacitor/screen-orientation'
import { Share } from '@capacitor/share'
import { StatusBar } from '@capacitor/status-bar'
import type { PlatformAdapter } from './platform'

export interface NativePlatformDependencies {
  hideStatusBar(): Promise<void>
  showStatusBar(): Promise<void>
  lockOrientation(): Promise<void>
  unlockOrientation(): Promise<void>
  keepAwake(): Promise<void>
  allowSleep(): Promise<void>
  subscribeResume(listener: () => void): Promise<() => void>
  writeAndShare(blob: Blob, filename: string): Promise<boolean>
  openExternal(url: string): Promise<void>
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

async function defaultWriteAndShare(blob: Blob, filename: string): Promise<boolean> {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_')
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const written = await Filesystem.writeFile({
    path: safeName,
    data: bytesToBase64(bytes),
    directory: Directory.Cache,
  })
  await Share.share({ files: [written.uri], title: filename, dialogTitle: 'Save ezdmb bundle' })
  return true
}

const defaultDependencies: NativePlatformDependencies = {
  hideStatusBar: () => StatusBar.hide(),
  showStatusBar: () => StatusBar.show(),
  lockOrientation: () => ScreenOrientation.lock({ orientation: 'landscape' }),
  unlockOrientation: () => ScreenOrientation.unlock(),
  keepAwake: () => KeepAwake.keepAwake(),
  allowSleep: () => KeepAwake.allowSleep(),
  subscribeResume: async (listener) => {
    const handle = await App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) listener()
    })
    return () => { void handle.remove() }
  },
  writeAndShare: defaultWriteAndShare,
  openExternal: async (url) => {
    window.open(url, '_system')
  },
}

export function createNativePlatform(
  overrides: NativePlatformDependencies,
): PlatformAdapter {
  return {
    isNative: true,
    enterDisplayMode: async () => {
      await Promise.allSettled([
        overrides.hideStatusBar(),
        overrides.lockOrientation(),
        overrides.keepAwake(),
      ])
    },
    leaveDisplayMode: async () => {
      await Promise.allSettled([
        overrides.showStatusBar(),
        overrides.unlockOrientation(),
        overrides.allowSleep(),
      ])
    },
    onResume: async (listener) => overrides.subscribeResume(listener),
    saveAndShare: (blob, filename) => overrides.writeAndShare(blob, filename),
    openExternal: (url) => overrides.openExternal(url),
  }
}

export const nativePlatform = createNativePlatform(defaultDependencies)
