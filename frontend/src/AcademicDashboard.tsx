import { useEffect, useState } from 'react'
import {
  BookOpen,
  FileText,
  GraduationCap,
  Headphones,
  House,
  LogOut,
  MessagesSquare,
  Settings2,
} from 'lucide-react'
import { api, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import Notebooks, { type Book } from './Notebooks'
import Ask from './Ask'
import DocumentWorkspace from './DocumentWorkspace'
import SummaryWorkspace from './SummaryWorkspace'
import SavedHistory, { HistoryDialog, type Selection } from './SavedHistory'
import StudyTools from './StudyTools'
import AudioNotes from './AudioNotes'
import Research from './Research'
import Settings, { Preferences, usePreferences } from './Settings'
import Modal from './Modal'
import { useSavedNotes, type History, type SavedNote } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'
import './workspace.css'
import './reading.css'
import './academic.css'

const sections = [
  ['home', 'Dashboard', House],
  ['documents', 'My Documents', BookOpen],
  ['summary', 'AI Summarizer', FileText],
  ['ask', 'Ask Nukta', MessagesSquare],
  ['study', 'Study Tools', GraduationCap],
  ['audio', 'Audio Notes', Headphones],
] as const
type Section = (typeof sections)[number][0]
type Overview = {
  documents: number
  generated: number
  recent: { id: number; filename: string; notebook: string }[]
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
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const { handleError } = history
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
      <h1 className="page-title">
        Welcome, {name}
        <span>.</span>
      </h1>
      <p className="academic-subtitle">NUKTA Academic v1.0 · Intelligent AI Study Assistant</p>
      <div className="academic-actions">
        <button className="primary-button" onClick={() => navigate('documents')}>
          Upload documents
        </button>
        <button className="secondary-button" onClick={() => navigate('summary')}>
          Summarize notes
        </button>
        <button className="secondary-button" onClick={() => navigate('study')}>
          Start studying
        </button>
      </div>
      {error ? (
        <p role="alert" className="error">
          {error}{' '}
          <button className="text-link" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </p>
      ) : !data ? (
        <p role="status">Loading study activity…</p>
      ) : (
        <dl className="academic-grid">
          <div className="panel academic-card">
            <dt>Uploaded documents</dt>
            <dd>{data.documents}</dd>
          </div>
          <div className="panel academic-card">
            <dt>Generated summaries saved</dt>
            <dd>{data.generated}</dd>
          </div>
        </dl>
      )}
      <div className="academic-grid mt-6">
        <section className="panel academic-card">
          <h2 className="workspace-heading">Recent documents</h2>
          {data?.recent.length ? (
            <ul>
              {data.recent.map((doc) => (
                <li key={doc.id}>
                  {doc.filename}
                  <small>{doc.notebook}</small>
                </li>
              ))}
            </ul>
          ) : (
            data && <p>Upload a lecture to start.</p>
          )}
        </section>
        <section className="panel academic-card">
          <h2 className="workspace-heading">Recent study activity</h2>
          {history.loadError ? (
            <p role="alert">{history.loadError}</p>
          ) : history.notes === undefined ? (
            <p role="status">Loading saved notes…</p>
          ) : history.notes.length ? (
            <ul>
              {history.notes.slice(0, 4).map((note) => (
                <li key={note.id}>
                  <button className="text-link" onClick={() => openNote(note)}>
                    {note.title}
                  </button>
                  <small>Saved {new Date(note.created_at).toLocaleDateString()}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p>Saved summaries and answers will appear here.</p>
          )}
        </section>
      </div>
    </section>
  )
}

export default function AcademicDashboard({
  user,
  onLogout,
}: {
  user: User
  onLogout: () => void
}) {
  const history = useSavedNotes(onLogout)
  const preferences = usePreferences(user.id)
  const [active, setActive] = useState<Section>('home')
  const [opened, setOpened] = useState(false)
  const [audio, setAudio] = useState(false)
  const [account, setAccount] = useState(false)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [saved, setSaved] = useState<Selection>()
  const [input, setInput] = useState<{ source: TextPreview; book: Book }>()
  const visible = sections.filter(([id]) => id !== 'audio' || audio)
  useEffect(() => {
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
    <Preferences.Provider value={preferences}>
      <div className="dashboard academic">
        <aside className="side">
          <Brand />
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
        </aside>
        <main className="work-area">
          <div className="academic-top">
            <button className="workspace-action" onClick={() => setAccount(true)}>
              <Settings2 size={16} /> Account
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
                  onLogout={onLogout}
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
                        Selected documents from <strong>{input.book.title}</strong> ·{' '}
                        {input.source.word_count} words
                      </p>
                      <button className="text-link my-3" onClick={() => setInput(undefined)}>
                        Use another source
                      </button>
                      <SummaryWorkspace
                        academic
                        preview={input.source}
                        file={null}
                        notebook={input.book.title}
                        notebookId={input.book.id}
                        history={history}
                        onLogout={onLogout}
                      />
                    </>
                  ) : (
                    <DocumentWorkspace academic history={history} onLogout={onLogout} name="">
                      <></>
                    </DocumentWorkspace>
                  )}
                  <details className="panel academic-card mt-5">
                    <summary>Saved summaries and notes</summary>
                    <SavedHistory history={history} select={setSaved} />
                  </details>
                  <details className="panel academic-card mt-4">
                    <summary>Evaluation results</summary>
                    <Research />
                  </details>
                </>
              )}
              {id === 'ask' && active === id && (
                <Ask history={history} openBooks={() => navigate('documents')} />
              )}
              {id === 'study' && active === id && (
                <StudyTools history={history} openDocs={() => navigate('documents')} />
              )}
              {id === 'audio' && active === id && <AudioNotes history={history} />}
            </div>
          ))}
        </main>
      </div>
      {saved && (
        <HistoryDialog selection={saved} history={history} close={() => setSaved(undefined)} />
      )}
      {account && (
        <Modal title="Account and preferences" close={() => setAccount(false)}>
          <Settings userId={user.id} onLogout={onLogout} academic />
        </Modal>
      )}
    </Preferences.Provider>
  )
}
