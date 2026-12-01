import { Link, Route, Routes } from 'react-router-dom'
import { useAppConfig } from './useAppController'
import { BoardPage } from '../features/board/BoardPage'
import { ConfigurationPage } from '../features/configuration/ConfigurationPage'

function HomePage() {
  return (
    <main className="home-page">
      <div className="home-page__card">
        <span className="eyebrow">Local-first digital signage</span>
        <h1>ezdmb</h1>
        <p>A dead-simple menu board for web, tablet, and mobile.</p>
        <div className="home-page__actions">
          <Link className="button button--primary" to="/configure">Configure board</Link>
          <Link className="button button--display" to="/display">Open display</Link>
        </div>
      </div>
    </main>
  )
}

function DisplayRoute() {
  const { config, isLoading } = useAppConfig()
  if (isLoading) return <main className="loading-page">Loading your local board…</main>
  return <BoardPage config={config} />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/configure" element={<ConfigurationPage />} />
      <Route path="/display" element={<DisplayRoute />} />
    </Routes>
  )
}
