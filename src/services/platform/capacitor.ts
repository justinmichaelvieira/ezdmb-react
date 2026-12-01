import { Capacitor } from '@capacitor/core'
import { nativePlatform } from './nativePlatform'
import type { PlatformAdapter } from './platform'
import { webPlatform } from './webPlatform'

export function getPlatformAdapter(): PlatformAdapter {
  return Capacitor.isNativePlatform() ? nativePlatform : webPlatform
}
