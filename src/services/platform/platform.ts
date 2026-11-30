export interface PlatformAdapter {
  readonly isNative: boolean
  enterDisplayMode(): Promise<void>
  leaveDisplayMode(): Promise<void>
  onResume(listener: () => void): Promise<() => void>
  saveAndShare(blob: Blob, filename: string): Promise<boolean>
  openExternal(url: string): Promise<void>
}
