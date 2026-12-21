import { useEffect, useState } from 'react'
import { Bookmark, LogOut } from 'lucide-react'
import { api, ApiError, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import DocumentWorkspace from './DocumentWorkspace'

type Summary = { id: number; title: string; content: string }

export default function Dashboard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [summaries, setSummaries] = useState<Summary[]>()
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    document.title = 'Dashboard | AI Notes Summarizer'
    const controller = new AbortController()
    api<Summary[]>('/summaries', { signal: controller.signal })
      .then(setSummaries)
      .catch((err) => {
        if (controller.signal.aborted) return
        if (err instanceof ApiError && err.status === 401) onLogout()
        else setError(errorMessage(err))
      })
    return () => controller.abort()
  }, [user.id, onLogout])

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
        <DocumentWorkspace onLogout={onLogout} />
        {error && (
          <p className="error mt-5" role="alert">
            {error}
          </p>
        )}
        <section className="mt-9 grid gap-4" aria-labelledby="summaries-heading">
          <h2 id="summaries-heading" className="workspace-heading">
            <Bookmark aria-hidden="true" />
            Saved summaries
          </h2>
          {summaries?.length === 0 && (
            <div className="workspace-card px-6 py-7 text-center">
              <h3 className="font-semibold">No summaries yet</h3>
              <p className="mt-1 text-sm text-muted">Your saved summaries will appear here.</p>
            </div>
          )}
          {summaries?.map((summary) => (
            <article key={summary.id} className="workspace-card p-6 wrap-anywhere">
              <h3 className="font-display text-xl font-bold">{summary.title}</h3>
              <p className="mt-3 whitespace-pre-wrap text-secondary">{summary.content}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}
