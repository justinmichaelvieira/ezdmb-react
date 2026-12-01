import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useAppConfig } from '../../app/useAppController'

export function ContentPanel() {
  const controller = useAppConfig()
  const [webUrl, setWebUrl] = useState('')
  const group = controller.config.groups.find((candidate) => candidate.id === controller.selectedGroupId) ?? controller.config.groups[0]
  const content = group?.content ?? []

  const onFiles = (event: ChangeEvent<HTMLInputElement>) => {
    void controller.importFiles(Array.from(event.currentTarget.files ?? []))
    event.currentTarget.value = ''
  }

  const onWebPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void controller.addWebPage(webUrl).then((added) => {
      if (added) setWebUrl('')
    })
  }

  return (
    <section className="panel content-panel" aria-labelledby="content-heading">
      <div className="panel__heading">
        <div>
          <span className="eyebrow">Content library</span>
          <h2 id="content-heading">Display this content</h2>
        </div>
        <label className="button button--primary file-picker">
          <span>Add content</span>
          <input
            aria-label="Add content"
            type="file"
            multiple
            accept="image/*,.txt,.mp4,.m4v,.mov,.avi,.mkv,.webm,.wmv,.mpeg,.mpg,.3gp,.pdf,.ppt,.pptx"
            onChange={onFiles}
          />
        </label>
      </div>

      {controller.config.groups.length > 1 ? (
        <label className="field field--inline">
          <span>Content group</span>
          <select
            value={controller.selectedGroupId}
            onChange={(event) => controller.selectGroup(event.target.value)}
          >
            {controller.config.groups.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>{candidate.name}</option>
            ))}
          </select>
        </label>
      ) : null}

      <form className="web-url-form" onSubmit={onWebPage}>
        <label className="field">
          <span>Web page URL</span>
          <input
            type="url"
            value={webUrl}
            onChange={(event) => setWebUrl(event.target.value)}
            placeholder="https://example.com"
            required
          />
        </label>
        <button className="button" type="submit">Add web page</button>
      </form>

      {content.length === 0 ? (
        <div className="content-empty">
          <h3>Add your first content</h3>
          <p>Choose images, text, videos, or PDFs from this device, or add a web page URL. PowerPoint files should be converted to PDF first.</p>
        </div>
      ) : (
        <ol className="content-list">
          {content.map((item, index) => (
            <li key={item.id} className="content-row">
              <span className={`content-kind content-kind--${item.kind}`} aria-hidden="true" />
              <span className="content-row__identity">
                <strong>{item.name}</strong>
                <small>{item.kind}</small>
              </span>
              <span className="content-row__actions">
                <button type="button" aria-label={`Move ${item.name} up`} disabled={index === 0} onClick={() => void controller.moveContent(item.id, -1)}>↑</button>
                <button type="button" aria-label={`Move ${item.name} down`} disabled={index === content.length - 1} onClick={() => void controller.moveContent(item.id, 1)}>↓</button>
                <button type="button" aria-label={`Remove ${item.name}`} onClick={() => void controller.removeContent(item.id)}>×</button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
