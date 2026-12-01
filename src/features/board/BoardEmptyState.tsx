interface BoardEmptyStateProps {
  message?: string
}

export function BoardEmptyState({ message }: BoardEmptyStateProps) {
  return (
    <div className="board-empty">
      <div className="board-empty__mark" aria-hidden="true">ez</div>
      <h1>{message ? 'No content can be shown' : 'Your board is ready'}</h1>
      <p>{message ?? 'Add images, text, video, PDF, or a web page from the configuration screen.'}</p>
    </div>
  )
}
