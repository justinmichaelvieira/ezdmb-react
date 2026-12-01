import { useCallback, useEffect } from 'react'
import type { ResumeSubscription } from '../../features/board/useRotation'
import type { PlatformAdapter } from './platform'

export function usePlatformLifecycle(adapter: PlatformAdapter): {
  onResume: ResumeSubscription
} {
  useEffect(() => {
    void adapter.enterDisplayMode()
    return () => {
      void adapter.leaveDisplayMode()
    }
  }, [adapter])

  const onResume = useCallback<ResumeSubscription>((listener) => {
    let disposed = false
    let removeListener: (() => void) | undefined
    void adapter.onResume(listener).then((cleanup) => {
      if (disposed) cleanup()
      else removeListener = cleanup
    })
    return () => {
      disposed = true
      removeListener?.()
    }
  }, [adapter])

  return { onResume }
}
