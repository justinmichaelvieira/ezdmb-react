interface WebRendererProps {
  source: string
  name: string
}

export function WebRenderer({ source, name }: WebRendererProps) {
  return (
    <iframe
      className="board-media board-media--web"
      src={source}
      title={name}
      sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
      referrerPolicy="no-referrer"
    />
  )
}
