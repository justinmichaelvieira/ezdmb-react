let activeSentinel: WakeLockSentinel | null = null

export async function acquireWakeLock(): Promise<WakeLockSentinel | null> {
  if (activeSentinel && !activeSentinel.released) return activeSentinel
  if (!('wakeLock' in navigator)) return null

  try {
    activeSentinel = await navigator.wakeLock.request('screen')
    activeSentinel.addEventListener('release', () => {
      activeSentinel = null
    }, { once: true })
    return activeSentinel
  } catch {
    activeSentinel = null
    return null
  }
}

export async function releaseWakeLock(): Promise<void> {
  const sentinel = activeSentinel
  activeSentinel = null
  if (sentinel && !sentinel.released) await sentinel.release().catch(() => undefined)
}
