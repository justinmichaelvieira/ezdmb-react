import type { ContentItem } from '../../domain/config'
import { BoardEmptyState } from './BoardEmptyState'
import { ImageRenderer } from './ImageRenderer'
import { PdfRenderer } from './PdfRenderer'
import { TextRenderer } from './TextRenderer'
import { VideoRenderer } from './VideoRenderer'
import { WebRenderer } from './WebRenderer'

export interface ResolvedFrame {
  item: ContentItem
  objectUrl?: string
  text?: string
}

interface BoardCanvasProps {
  frame?: ResolvedFrame | null
  message?: string | null
}

export function BoardCanvas({ frame, message }: BoardCanvasProps) {
  let content = null

  if (frame) {
    switch (frame.item.kind) {
      case 'image':
        content = frame.objectUrl ? <ImageRenderer source={frame.objectUrl} name={frame.item.name} /> : null
        break
      case 'text':
        content = <TextRenderer text={frame.text ?? ''} />
        break
      case 'video':
        content = frame.objectUrl ? <VideoRenderer source={frame.objectUrl} name={frame.item.name} /> : null
        break
      case 'pdf':
        content = frame.objectUrl ? <PdfRenderer source={frame.objectUrl} name={frame.item.name} /> : null
        break
      case 'web':
        content = frame.item.url ? <WebRenderer source={frame.item.url} name={frame.item.name} /> : null
        break
      case 'unavailable':
        content = null
        break
    }
  }

  return (
    <section className="board-canvas" aria-label="Digital menu board">
      {content ?? (!message ? <BoardEmptyState /> : null)}
      {message ? <div className="board-notice" role="status">{message}</div> : null}
    </section>
  )
}
