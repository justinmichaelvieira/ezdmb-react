interface TextRendererProps {
  text: string
}

export function TextRenderer({ text }: TextRendererProps) {
  return <pre className="board-media board-media--text">{text}</pre>
}
