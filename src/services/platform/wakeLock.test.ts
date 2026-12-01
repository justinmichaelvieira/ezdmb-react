import { afterEach, vi } from 'vitest'
import { acquireWakeLock, releaseWakeLock } from './wakeLock'

function installWakeLock(request: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request },
  })
}

afterEach(async () => {
  await releaseWakeLock()
  Reflect.deleteProperty(navigator, 'wakeLock')
  vi.restoreAllMocks()
})

describe('browser wake lock', () => {
  it('returns null when the browser does not expose the Wake Lock API', async () => {
    Reflect.deleteProperty(navigator, 'wakeLock')

    await expect(acquireWakeLock()).resolves.toBeNull()
  })

  it('reuses the active sentinel and reacquires after release', async () => {
    const first = {
      released: false,
      release: vi.fn(async () => undefined),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      type: 'screen',
      dispatchEvent: vi.fn(),
      onrelease: null,
    } as unknown as WakeLockSentinel
    const second = { ...first, release: vi.fn(async () => undefined) } as WakeLockSentinel
    const request = vi.fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second)
    installWakeLock(request)

    await expect(acquireWakeLock()).resolves.toBe(first)
    await expect(acquireWakeLock()).resolves.toBe(first)
    expect(request).toHaveBeenCalledTimes(1)

    await releaseWakeLock()
    expect(first.release).toHaveBeenCalledOnce()
    await expect(acquireWakeLock()).resolves.toBe(second)
    expect(request).toHaveBeenCalledTimes(2)
  })
})
