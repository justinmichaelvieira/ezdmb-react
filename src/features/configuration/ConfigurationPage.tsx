import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAppConfig } from '../../app/useAppController'
import { exportBundle, importBundle } from '../../services/bundle/archive'
import { downloadBundle } from '../../services/bundle/download'
import { ContentPanel } from './ContentPanel'
import { GroupPanel } from './GroupPanel'
import { ModePanel } from './ModePanel'
import { SchedulePanel } from './SchedulePanel'

function BundleToolbar() {
  const { applyBoardState, getBoardSnapshot } = useAppConfig()
  const [bundleUrl, setBundleUrl] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const apply = async (blob: Blob) => {
    setBusy(true)
    try {
      const imported = await importBundle(blob)
      await applyBoardState(imported.config, imported.mediaRecords)
      setMessage('Bundle imported successfully.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The bundle could not be imported.')
    } finally {
      setBusy(false)
    }
  }

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    if (file) void apply(file)
    event.currentTarget.value = ''
  }

  const onUrlImport = (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    void downloadBundle(bundleUrl)
      .then(apply)
      .catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : 'The bundle could not be downloaded.')
      })
      .finally(() => setBusy(false))
  }

  const onExport = async () => {
    setBusy(true)
    try {
      const snapshot = await getBoardSnapshot()
      const blob = await exportBundle(snapshot.config, snapshot.media)
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = 'ezdmb_bundle.zip'
      link.click()
      URL.revokeObjectURL(objectUrl)
      setMessage('Bundle exported successfully.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The bundle could not be exported.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel bundle-panel" aria-labelledby="bundle-heading">
      <div><span className="eyebrow">Portable setup</span><h2 id="bundle-heading">Bundle import and export</h2></div>
      <div className="bundle-actions">
        <label className="button file-picker">
          <span>Import ZIP</span>
          <input aria-label="Import bundle file" type="file" accept="application/zip,.zip" onChange={onFile} disabled={busy} />
        </label>
        <button className="button" type="button" onClick={() => void onExport()} disabled={busy}>Export ZIP</button>
      </div>
      <form className="bundle-url" onSubmit={onUrlImport}>
        <label className="field"><span>Bundle URL</span><input type="url" value={bundleUrl} onChange={(event) => setBundleUrl(event.target.value)} placeholder="https://example.com/menu.zip" /></label>
        <button className="button button--primary" type="submit" disabled={busy || !bundleUrl.trim()}>Import URL</button>
      </form>
      {message ? <p className="bundle-message" role="status">{message}</p> : null}
    </section>
  )
}

export function ConfigurationPage() {
  const { isLoading, error } = useAppConfig()

  if (isLoading) {
    return <main className="loading-page"><p>Loading your local board…</p></main>
  }

  return (
    <main className="configuration-page">
      <header className="configuration-header">
        <div>
          <span className="eyebrow">ezdmb studio</span>
          <h1>Configure your board</h1>
          <p>Everything stays on this device unless you choose to export it.</p>
        </div>
        <Link className="button button--display" to="/display">Open display</Link>
      </header>
      {error ? <div className="error-banner" role="status">{error}</div> : null}
      <div className="configuration-grid">
        <BundleToolbar />
        <ModePanel />
        <ContentPanel />
        <GroupPanel />
        <SchedulePanel />
      </div>
    </main>
  )
}
