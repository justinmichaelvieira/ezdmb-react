interface ImageRendererProps {
  source: string
  name: string
}

export function ImageRenderer({ source, name }: ImageRendererProps) {
  return <img className="board-media board-media--image" style={{ objectFit: 'fill' }} src={source} alt={name} />
}
