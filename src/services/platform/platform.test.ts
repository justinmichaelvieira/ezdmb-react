import { vi } from 'vitest'
import { createNativePlatform } from './nativePlatform'
import { createWebPlatform } from './webPlatform'

describe('web platform adapter', () => {
  it('uses fullscreen, external browser, and download fallbacks', async () => {
    const requestFullscreen = vi.fn(async () => undefined)
    const exitFullscreen = vi.fn(async () => undefined)
    const download = vi.fn()
    const openExternal = vi.fn()
    const adapter = createWebPlatform({
      requestFullscreen,
      exitFullscreen,
      download,
      openExternal,
      canShare: () => false,
      share: vi.fn(),
    })

    expect(adapter.isNative).toBe(false)
    await adapter.enterDisplayMode()
    await adapter.leaveDisplayMode()
    await adapter.openExternal('https://example.com')
    await adapter.saveAndShare(new Blob(['bundle']), 'bundle.zip')

    expect(requestFullscreen).toHaveBeenCalledOnce()
    expect(exitFullscreen).toHaveBeenCalledOnce()
    expect(openExternal).toHaveBeenCalledWith('https://example.com')
    expect(download).toHaveBeenCalledOnce()
  })

  it('subscribes to resume events and removes the listener', async () => {
    const remove = vi.fn()
    const subscribeResume = vi.fn(() => remove)
    const adapter = createWebPlatform({ subscribeResume })
    const listener = vi.fn()

    const unsubscribe = await adapter.onResume(listener)
    expect(subscribeResume).toHaveBeenCalledWith(listener)
    unsubscribe()
    expect(remove).toHaveBeenCalledOnce()
  })
})

describe('native platform adapter', () => {
  it('enters and leaves native display mode through mobile capabilities', async () => {
    const calls = {
      hideStatusBar: vi.fn(async () => undefined),
      showStatusBar: vi.fn(async () => undefined),
      lockOrientation: vi.fn(async () => undefined),
      unlockOrientation: vi.fn(async () => undefined),
      keepAwake: vi.fn(async () => undefined),
      allowSleep: vi.fn(async () => undefined),
      subscribeResume: vi.fn(async () => vi.fn()),
      writeAndShare: vi.fn(async () => true),
      openExternal: vi.fn(async () => undefined),
    }
    const adapter = createNativePlatform(calls)

    await adapter.enterDisplayMode()
    await adapter.leaveDisplayMode()

    expect(adapter.isNative).toBe(true)
    expect(calls.hideStatusBar).toHaveBeenCalledOnce()
    expect(calls.lockOrientation).toHaveBeenCalledOnce()
    expect(calls.keepAwake).toHaveBeenCalledOnce()
    expect(calls.showStatusBar).toHaveBeenCalledOnce()
    expect(calls.unlockOrientation).toHaveBeenCalledOnce()
    expect(calls.allowSleep).toHaveBeenCalledOnce()
  })

  it('returns removable app-resume subscriptions and shares files', async () => {
    const unsubscribe = vi.fn()
    const subscribeResume = vi.fn(async () => unsubscribe)
    const writeAndShare = vi.fn(async () => true)
    const adapter = createNativePlatform({
      hideStatusBar: vi.fn(), showStatusBar: vi.fn(),
      lockOrientation: vi.fn(), unlockOrientation: vi.fn(),
      keepAwake: vi.fn(), allowSleep: vi.fn(),
      subscribeResume,
      writeAndShare,
      openExternal: vi.fn(),
    })
    const listener = vi.fn()

    const remove = await adapter.onResume(listener)
    await expect(adapter.saveAndShare(new Blob(['zip']), 'bundle.zip')).resolves.toBe(true)
    remove()

    expect(subscribeResume).toHaveBeenCalledWith(listener)
    expect(writeAndShare).toHaveBeenCalledOnce()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
