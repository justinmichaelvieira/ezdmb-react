import { useRef, useState } from 'react'

interface VideoRendererProps {
  source: string
  name: string
}

export function VideoRenderer({ source, name }: VideoRendererProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  const enableMedia = () => {
    setError(null)
    void videoRef.current?.play().catch(() => {
      setError('This browser blocked playback. Check sound and gesture permissions.')
    })
  }

  return (
    <div className="board-video-wrap">
      <video
        ref={videoRef}
        className="board-media board-media--video"
        data-testid="board-video"
        src={source}
        aria-label={name}
        autoPlay
        loop
        playsInline
        onError={() => setError('Unable to play this video in the current browser.')}
      />
      <button className="board-media-enable" type="button" onClick={enableMedia}>
        Enable media
      </button>
      {error ? <span className="board-inline-error" role="status">{error}</span> : null}
    </div>
  )
}
