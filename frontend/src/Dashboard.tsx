import { useEffect, useState } from 'react'
import { History, LogOut, NotebookPen } from 'lucide-react'
import { api, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import DocumentWorkspace from './DocumentWorkspace'
import SavedHistory from './SavedHistory'
import { useSavedNotes } from './useSavedNotes'

const tabs = [
  { id: 'workspace', label: 'Workspace', icon: NotebookPen },
  { id: 'history', label: 'Saved Notes History', icon: History },
] as const

export default function Dashboard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const history = useSavedNotes(onLogout)
  const [active, setActive] = useState<(typeof tabs)[number]['id']>('workspace')
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    document.title = 'Dashboard | AI Notes Summarizer'
  }, [])

  async function logout() {
    setLoggingOut(true)
    try {
      await api('/auth/logout', { method: 'POST' })
      onLogout()
    } catch (err) {
      setError(errorMessage(err))
      setLoggingOut(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-5 py-5 sm:px-8">
          <Brand />
          <div className="flex items-center gap-3 sm:gap-5">
            <ThemeToggle />
            <div className="hidden max-w-56 truncate border-l border-line pl-5 text-sm md:block">
              <p className="truncate font-semibold">{user.name || user.email}</p>
              {user.name && <p className="truncate text-xs text-muted">{user.email}</p>}
            </div>
            <button
              className="icon-button gap-2 sm:w-auto sm:rounded-xl sm:px-4"
              aria-label="Log out"
              onClick={logout}
              disabled={loggingOut}
            >
              <LogOut size={17} />
              <span className="hidden text-sm font-semibold sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <h1 className="page-title">Dashboard</h1>
        <p className="mt-2 wrap-anywhere text-muted">Welcome, {user.name || user.email}</p>
        <div
          role="tablist"
          aria-label="Dashboard"
          className="mt-6 flex gap-4 border-b border-line sm:gap-7"
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              id={id + '-tab'}
              type="button"
              role="tab"
              aria-selected={active === id}
              aria-controls={id + '-panel'}
              tabIndex={active === id ? 0 : -1}
              onClick={() => setActive(id)}
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                event.preventDefault()
                const other = id === 'workspace' ? 'history' : 'workspace'
                const next =
                  event.key === 'Home' ? 'workspace' : event.key === 'End' ? 'history' : other
                setActive(next)
                document.getElementById(next + '-tab')?.focus()
              }}
              className="flex items-center gap-2 border-b-2 border-transparent py-3 text-sm font-semibold text-muted hover:text-ink aria-selected:border-accent aria-selected:text-accent"
            >
              <Icon size={17} aria-hidden="true" className="hidden sm:block" />
              {label}
              {id === 'history' && history.notes && (
                <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent">
                  {history.notes.length}
                </span>
              )}
            </button>
          ))}
        </div>
        {error && (
          <p className="error mt-5" role="alert">
            {error}
          </p>
        )}
        {/* Keep the draft and search query mounted while switching tabs. */}
        <div
          id="workspace-panel"
          role="tabpanel"
          aria-labelledby="workspace-tab"
          hidden={active !== 'workspace'}
        >
          <DocumentWorkspace onLogout={onLogout} history={history} />
        </div>
        <div
          id="history-panel"
          role="tabpanel"
          aria-labelledby="history-tab"
          hidden={active !== 'history'}
        >
          <SavedHistory history={history} />
        </div>
      </main>
    </div>
  )
}
