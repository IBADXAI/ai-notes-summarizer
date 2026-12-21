import { useEffect, useState } from 'react'
import { History, LogOut } from 'lucide-react'
import { api, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import DocumentWorkspace from './DocumentWorkspace'
import SavedHistory from './SavedHistory'
import { useSavedNotes } from './useSavedNotes'

export default function Dashboard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const history = useSavedNotes(onLogout)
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="page-title">Dashboard</h1>
          <a className="workspace-action text-accent" href="#history">
            <History /> History {history.notes ? '(' + history.notes.length + ')' : ''}
          </a>
        </div>
        <p className="mt-2 wrap-anywhere text-muted">Welcome, {user.name || user.email}</p>
        <DocumentWorkspace onLogout={onLogout} history={history} />
        {error && (
          <p className="error mt-5" role="alert">
            {error}
          </p>
        )}
        <SavedHistory history={history} />
      </main>
    </div>
  )
}
