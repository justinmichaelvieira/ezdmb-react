import { Link } from 'react-router-dom'
import { useAppConfig } from '../../app/useAppController'
import { ContentPanel } from './ContentPanel'
import { GroupPanel } from './GroupPanel'
import { ModePanel } from './ModePanel'
import { SchedulePanel } from './SchedulePanel'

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
        <ModePanel />
        <ContentPanel />
        <GroupPanel />
        <SchedulePanel />
      </div>
    </main>
  )
}
