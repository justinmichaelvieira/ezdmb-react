import { useEffect, useRef, useState } from 'react'
import type { AppConfig } from '../../domain/config'
import { advanceRotation, createRotationState } from '../../domain/rotation'

export type ResumeSubscription = (listener: () => void) => () => void

export interface UseRotationOptions {
  config: AppConfig
  now?: () => number
  onResume?: ResumeSubscription
}

export interface UseRotationResult {
  activeItemId: string | null
  activeGroupId: string | null
  isEmpty: boolean
  rotationVersion: number
}

export function useRotation({
  config,
  now = Date.now,
  onResume,
}: UseRotationOptions): UseRotationResult {
  const [state, setState] = useState(() => createRotationState(config, now()))
  const configRef = useRef(config)
  const nowRef = useRef(now)

  useEffect(() => {
    configRef.current = config
    nowRef.current = now
  }, [config, now])

  useEffect(() => {
    const tick = () => {
      setState((current) => advanceRotation(current, configRef.current, nowRef.current()))
    }

    const timer = window.setInterval(tick, 1_000)
    const unsubscribeResume = onResume?.(tick)
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') tick()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(timer)
      unsubscribeResume?.()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [onResume])

  return {
    activeItemId: state.activeItemId,
    activeGroupId: state.activeGroupId,
    isEmpty: state.isEmpty,
    rotationVersion: state.rotationVersion,
  }
}
