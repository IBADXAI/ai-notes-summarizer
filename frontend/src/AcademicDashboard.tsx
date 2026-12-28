import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  CalendarDays,
  ChevronRight,
  FileText,
  GraduationCap,
  Headphones,
  House,
  KeyRound,
  LogOut,
  Upload,
} from 'lucide-react'
import Recovery from './Recovery'
import { api, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import Notebooks, { Reader, type Book, type Preview } from './Notebooks'
import SummaryWorkspace from './SummaryWorkspace'
import SavedHistory, { HistoryDialog, type Selection } from './SavedHistory'
import StudyTools from './StudyTools'
import AudioNotes from './AudioNotes'
import { useSavedNotes, type History, type SavedNote } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'
import './workspace.css'
import './reading.css'
import './academic.css'

const sections = [
  ['home', 'Dashboard', House],
  ['documents', 'My Documents', BookOpen],
  ['summary', 'AI Summarizer', FileText],
  ['study', 'Study Tools', GraduationCap],
  ['audio', 'Audio Notes', Headphones],
] as const
type Section = (typeof sections)[number][0]
type Overview = {
  documents: number
  generated: number
  recent: { id: number; filename: string; notebook: string; notebook_id: number }[]
}

function OverviewPanel({
  history,
  navigate,
  openNote,
  name,
}: {
  history: History
  navigate: (section: Section) => void
  openNote: (note: SavedNote) => void
  name: string
}) {
  const [data, setData] = useState<Overview>()
  const [preview, setPreview] = useState<Preview>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const { handleError } = history
  async function readDocument(doc: Overview['recent'][number]) {
    setError('')
    setLoading(true)
    try {
      setPreview(await api<Preview>('/notebooks/' + doc.notebook_id + '/sources/' + doc.id))
    } catch (err) {
      setError(handleError(err))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    const request = new AbortController()
    setError('')
    api<Overview>('/academic/dashboard', { signal: request.signal })
      .then(setData)
      .catch((err) => {
        if (!request.signal.aborted) setError(handleError(err))
      })
    return () => request.abort()
  }, [handleError, retry])
  return (
    <section>
      <header className="academic-welcome">
        <div>
          <p className="eyebrow">Study dashboard</p>
          <h1 className="page-title">
            Welcome, {name}
            <span>.</span>
          </h1>
          <p className="academic-subtitle">
            Turn your lecture notes into summaries, quizzes and flashcards.
          </p>
          <div className="welcome-actions">
            <button className="primary-button" onClick={() => navigate('documents')}>
              <Upload /> Upload documents
            </button>
            <button className="workspace-action" onClick={() => navigate('summary')}>
              Open summarizer <ArrowUpRight />
            </button>
          </div>
        </div>
        <div className="welcome-art">
          <img src="/books.svg" alt="" />
        </div>
      </header>
      {error ? (
        <p role="alert" className="error">
          {error}{' '}
          <button className="text-link" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </p>
      ) : !data ? (
        <p role="status">Loading study activity…</p>
      ) : null}
      <div className="academic-grid mt-6">
        <section className="panel academic-card">
          <h2 className="workspace-heading">
            Recent documents {data && <small>{data.documents} total</small>}
          </h2>
          {data?.recent.length ? (
            <ul>
              {data.recent.map((doc) => (
                <li key={doc.id}>
                  <button
                    className="overview-row"
                    onClick={() => readDocument(doc)}
                    disabled={loading}
                  >
                    <FileText />
                    <span>
                      {doc.filename}
                      <small>{doc.notebook}</small>
                    </span>
                    <ChevronRight />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            data && <p>Upload a lecture to start.</p>
          )}
          {loading && <p role="status">Opening document…</p>}
        </section>
        <section className="panel academic-card">
          <h2 className="workspace-heading">
            Saved summaries {data && <small>{data.generated} total</small>}
          </h2>
          {history.loadError ? (
            <p role="alert">{history.loadError}</p>
          ) : history.notes === undefined ? (
            <p role="status">Loading saved notes…</p>
          ) : history.notes.some((note) => note.engine_used) ? (
            <ul>
              {history.notes
                .filter((note) => note.engine_used)
                .slice(0, 5)
                .map((note) => (
                  <li key={note.id}>
                    <button
                      className="overview-row"
                      aria-label={note.title}
                      onClick={() => openNote(note)}
                    >
                      <Bookmark />
                      <span>
                        {note.title}
                        <small>
                          Saved{' '}
                          {new Date(note.created_at).toLocaleDateString(undefined, {
                            dateStyle: 'medium',
                          })}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <p>Save a summary to reopen it here.</p>
          )}
        </section>
      </div>
      {preview && <Reader preview={preview} close={() => setPreview(undefined)} />}
    </section>
  )
}

export default function AcademicDashboard({
  user,
  onLogout,
  signupCode,
  clearCode,
}: {
  user: User
  onLogout: () => void
  signupCode?: string
  clearCode: () => void
}) {
  const [recovery, setRecovery] = useState(false)
  const history = useSavedNotes(onLogout)
  const [active, setActive] = useState<Section>('home')
  const [opened, setOpened] = useState(false)
  const [audio, setAudio] = useState(false)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [saved, setSaved] = useState<Selection>()
  const [input, setInput] = useState<{ source: TextPreview; book?: Book }>()
  const [paste, setPaste] = useState('')
  const [reading, setReading] = useState(false)
  const [pasteError, setPasteError] = useState('')
  async function previewPaste() {
    setPasteError('')
    if (!paste.trim()) return setPasteError('Paste some readable text first.')
    const data = new FormData()
    data.append('file', new File([paste], 'Pasted notes.txt', { type: 'text/plain' }))
    setReading(true)
    try {
      const source = await api<TextPreview>('/documents/upload', { method: 'POST', body: data })
      setInput({ source })
    } catch (err) {
      setPasteError(history.handleError(err))
    } finally {
      setReading(false)
    }
  }
  const visible = sections.filter(([id]) => id !== 'audio' || audio)
  useEffect(() => {
    document.title = 'NUKTA Academic · Study Assistant'
    const controller = new AbortController()
    api<string[]>('/academic/narrators', { signal: controller.signal })
      .then((voices) => setAudio(voices.length > 0))
      .catch(() => {})
    return () => controller.abort()
  }, [])
  function navigate(section: Section) {
    if (section === 'documents') setOpened(true)
    setActive(section)
    window.scrollTo(0, 0)
  }
  async function logout() {
    setSigningOut(true)
    try {
      await api('/auth/logout', { method: 'POST' })
      onLogout()
    } catch (err) {
      setError(history.handleError(err))
      setSigningOut(false)
    }
  }
  return (
    <>
      <div className="dashboard academic">
        <aside className="side">
          <Brand />
          <p className="nav-label">Workspace</p>
          <nav role="tablist" aria-label="Study workspace">
            {visible.map(([id, label, Icon], index) => (
              <button
                key={id}
                id={id + '-tab'}
                role="tab"
                aria-controls={id + '-panel'}
                aria-label={label}
                aria-selected={active === id}
                tabIndex={active === id ? 0 : -1}
                onClick={() => navigate(id)}
                title={label}
                onKeyDown={(event) => {
                  const last = visible.length - 1
                  const keys: Record<string, number> = {
                    ArrowRight: index + 1,
                    ArrowDown: index + 1,
                    ArrowLeft: index - 1,
                    ArrowUp: index - 1,
                    Home: 0,
                    End: last,
                  }
                  const target = keys[event.key]
                  if (target === undefined) return
                  event.preventDefault()
                  const next = visible[(target + visible.length) % visible.length][0]
                  navigate(next)
                  document.getElementById(next + '-tab')?.focus()
                }}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="profile">
            <span className="initial" aria-hidden="true">
              {(user.name || 'Student')
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => Array.from(part)[0])
                .join('')
                .toUpperCase()}
            </span>
            <div className="identity">
              <strong>{user.name || 'Student'}</strong>
              <span>Local account</span>
            </div>
          </div>
        </aside>
        <main className="work-area">
          <div className="academic-top">
            <span className="workspace-date">
              <CalendarDays size={16} />
              {new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </span>
            <button className="workspace-action" onClick={() => setRecovery(true)}>
              <KeyRound /> Recovery code
            </button>
            <ThemeToggle />
            <button
              className="icon-button"
              aria-label="Log out"
              title="Log out"
              disabled={signingOut}
              onClick={logout}
            >
              <LogOut size={18} />
            </button>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {visible.map(([id]) => (
            <div
              role="tabpanel"
              key={id}
              id={id + '-panel'}
              aria-labelledby={id + '-tab'}
              hidden={active !== id}
            >
              {id === 'home' && active === id && (
                <OverviewPanel
                  history={history}
                  navigate={navigate}
                  openNote={(note) => setSaved({ action: 'open', note })}
                  name={user.name || 'student'}
                />
              )}
              {id === 'documents' && opened && (
                <Notebooks
                  history={history}
                  onRemoved={(id) => {
                    if (input?.book?.id === id) setInput(undefined)
                    history.refresh()
                  }}
                  summarize={(source, book) => {
                    setInput({ source, book })
                    navigate('summary')
                  }}
                />
              )}
              {id === 'summary' && (
                <>
                  {input ? (
                    <>
                      <h1 className="page-title">
                        AI Summarizer<span>.</span>
                      </h1>
                      <p>
                        <strong>{input.book?.title ?? 'Pasted notes'}</strong> ·{' '}
                        {input.source.word_count} words
                      </p>
                      <button className="text-link my-3" onClick={() => setInput(undefined)}>
                        {input.book ? 'Change source' : 'Edit pasted text'}
                      </button>
                      <details
                        className="source-details"
                        open={!input.book}
                        key={input.source.filename}
                      >
                        <summary>Extracted text preview</summary>
                        <div
                          className="reader whitespace-pre-wrap wrap-anywhere max-h-60 overflow-auto"
                          tabIndex={0}
                        >
                          {input.source.text}
                        </div>
                      </details>
                      <SummaryWorkspace
                        key={input.book?.id ?? 'paste'}
                        preview={input.source}
                        notebook={input.book?.title ?? 'Pasted notes'}
                        notebookId={input.book?.id}
                        history={history}
                        onLogout={onLogout}
                      />
                    </>
                  ) : (
                    <section>
                      <h1 className="page-title">
                        AI Summarizer<span>.</span>
                      </h1>
                      <p className="academic-subtitle">
                        Select a lecture in My Documents and click <strong>Prepare summary</strong>.
                        Choose Standard Summary or set a reading time with Smart Adaptive Summary.
                      </p>
                      <button
                        className="primary-button"
                        disabled={reading}
                        onClick={() => navigate('documents')}
                      >
                        Choose documents
                      </button>
                      <section className="panel academic-card mt-5 book-reader">
                        <label htmlFor="paste" className="workspace-heading">
                          Or paste text
                        </label>
                        <textarea
                          id="paste"
                          rows={7}
                          value={paste}
                          disabled={reading}
                          onChange={(event) => {
                            setPaste(event.target.value)
                            setPasteError('')
                          }}
                          placeholder="Paste your lecture notes here…"
                        />
                        <p className="academic-subtitle">
                          Preview only. Use My Documents to keep a source for quizzes.
                        </p>
                        <button
                          className="primary-button"
                          disabled={reading}
                          onClick={previewPaste}
                        >
                          {reading ? 'Reading…' : 'Preview text'}
                        </button>
                        {pasteError && (
                          <p role="alert" className="error mt-3">
                            {pasteError}
                          </p>
                        )}
                      </section>
                    </section>
                  )}
                  <details className="panel academic-card mt-5">
                    <summary>Saved summaries</summary>
                    <SavedHistory history={history} select={setSaved} />
                  </details>
                </>
              )}
              {id === 'study' && active === id && (
                <StudyTools history={history} openDocs={() => navigate('documents')} />
              )}
              {id === 'audio' && active === id && <AudioNotes history={history} />}
            </div>
          ))}
        </main>
      </div>
      {(signupCode || recovery) && (
        <Recovery
          initialCode={signupCode}
          close={() => {
            clearCode()
            setRecovery(false)
          }}
        />
      )}
      {saved && (
        <HistoryDialog selection={saved} history={history} close={() => setSaved(undefined)} />
      )}
    </>
  )
}
