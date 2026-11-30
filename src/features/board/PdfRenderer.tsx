interface PdfRendererProps {
  source: string
  name: string
}

export function PdfRenderer({ source, name }: PdfRendererProps) {
  return (
    <object className="board-media board-media--pdf" data={source} type="application/pdf" title={name}>
      <p>PDF preview is not available in this browser.</p>
    </object>
  )
}
