import type { PlatformAdapter } from './platform'

interface WebPlatformDependencies {
  requestFullscreen(): Promise<void>
  exitFullscreen(): Promise<void>
  subscribeResume(listener: () => void): () => void
  canShare(blob: Blob, filename: string): boolean
  share(blob: Blob, filename: string): Promise<void>
  download(blob: Blob, filename: string): void
  openExternal(url: string): void
}

function webDependencies(): WebPlatformDependencies {
  return {
    requestFullscreen: async () => {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
    },
    exitFullscreen: async () => {
      if (document.fullscreenElement) await document.exitFullscreen?.()
    },
    subscribeResume: (listener) => {
      const onVisibility = () => {
        if (document.visibilityState !== 'hidden') listener()
      }
      document.addEventListener('visibilitychange', onVisibility)
      window.addEventListener('focus', listener)
      return () => {
        document.removeEventListener('visibilitychange', onVisibility)
        window.removeEventListener('focus', listener)
      }
    },
    canShare: (blob, filename) => {
      if (!navigator.canShare || !navigator.share) return false
      const file = new File([blob], filename, { type: blob.type })
      return navigator.canShare({ files: [file] })
    },
    share: async (blob, filename) => {
      await navigator.share({ files: [new File([blob], filename, { type: blob.type })], title: filename })
    },
    download: (blob, filename) => {
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      link.click()
      URL.revokeObjectURL(objectUrl)
    },
    openExternal: (url) => {
      window.open(url, '_blank', 'noopener,noreferrer')
    },
  }
}

export function createWebPlatform(overrides: Partial<WebPlatformDependencies> = {}): PlatformAdapter {
  const dependencies = { ...webDependencies(), ...overrides }
  return {
    isNative: false,
    enterDisplayMode: async () => {
      await dependencies.requestFullscreen().catch(() => undefined)
    },
    leaveDisplayMode: async () => {
      await dependencies.exitFullscreen().catch(() => undefined)
    },
    onResume: async (listener) => dependencies.subscribeResume(listener),
    saveAndShare: async (blob, filename) => {
      if (dependencies.canShare(blob, filename)) {
        await dependencies.share(blob, filename)
      } else {
        dependencies.download(blob, filename)
      }
      return true
    },
    openExternal: async (url) => dependencies.openExternal(url),
  }
}

export const webPlatform = createWebPlatform()
