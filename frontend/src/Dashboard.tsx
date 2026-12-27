import { lazy, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  BookMarked,
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  FileText,
  LibraryBig,
  MessagesSquare,
  GraduationCap,
  Layers,
  Speech,
  Headphones,
  Presentation,
  Network,
  PackageOpen,
  ChartSpline,
  LogOut,
  NotebookPen,
  NotebookTabs,
  PanelLeftClose,
  PanelLeftOpen,
  House,
  Settings2,
  Route,
  TextAlignStart,
} from 'lucide-react'
import { api, errorMessage, type User } from './api'
import { Brand, ThemeToggle } from './Brand'
import DocumentWorkspace from './DocumentWorkspace'
import SavedHistory, { HistoryDialog, type Selection } from './SavedHistory'
import { useSavedNotes, type History } from './useSavedNotes'
import { percent, readingTime, studyStats } from './metrics'
import Settings, { Preferences, usePreferences, useReadingSpeed } from './Settings'
import './workspace.css'
import './reading.css'
import { showExperiments } from './features'

const mobileMenu = matchMedia('(max-width: 760px)')
function watchMenu(notify: () => void) {
  mobileMenu.addEventListener('change', notify)
  return () => mobileMenu.removeEventListener('change', notify)
}

const Engine = lazy(() => import('./Engine'))
const Notebooks = lazy(() => import('./Notebooks'))
const Ask = lazy(() => import('./Ask'))
const Exam = lazy(() => import('./Exam'))
const Cards = lazy(() => import('./Cards'))
const Viva = lazy(() => import('./Viva'))
const Studio = lazy(() => import('./Studio'))
const AudioShelf = lazy(() => import('./AudioPlayer').then((m) => ({ default: m.AudioShelf })))
const AudioPlayer = lazy(() => import('./AudioPlayer'))
const Content = lazy(() => import('./Content'))
const Maps = lazy(() => import('./Maps'))
const Exchange = lazy(() => import('./Exchange'))
const Insights = lazy(() => import('./Insights'))
const allTabs = [
  { id: 'workspace', label: 'Home', icon: House },
  { id: 'history', label: 'My Library', icon: LibraryBig },
  { id: 'notebooks', label: 'My Notebooks', icon: NotebookTabs },
  { id: 'ask', label: 'Ask Nukta', icon: MessagesSquare },
  { id: 'exam', label: 'Exam Intelligence', icon: GraduationCap },
  { id: 'cards', label: 'Flashcards', icon: Layers },
  { id: 'viva', label: 'Viva', icon: Speech },
  { id: 'audio', label: 'Audio Studio', icon: Headphones },
  { id: 'content', label: 'Content Studio', icon: Presentation },
  { id: 'maps', label: 'Knowledge Maps', icon: Network },
  { id: 'exchange', label: 'Knowledge Exchange', icon: PackageOpen },
  { id: 'insights', label: 'Learning Insights', icon: ChartSpline },
  { id: 'engine', label: 'How Nukta Works', icon: Route },
  { id: 'settings', label: 'Settings', icon: Settings2 },
] as const
const tabs = allTabs.filter(({ id }) => showExperiments || (id !== 'viva' && id !== 'exchange'))

function Statistics({ history }: { history: History }) {
  const speed = useReadingSpeed()
  const stats = useMemo(() => history.notes && studyStats(history.notes), [history.notes])
  if (history.loadError)
    return (
      <p className="error" role="alert">
        {history.loadError}{' '}
        <button className="text-link" onClick={history.refresh}>
          Retry
        </button>
      </p>
    )
  const metrics = [
    { label: 'Saved summaries', value: stats?.count, icon: BookMarked },
    {
      label: 'Source words',
      value: stats && (stats.recorded || !stats.count) ? stats.words.toLocaleString() : null,
      icon: TextAlignStart,
    },
    {
      label: 'Avg. reduction',
      value: stats?.retained != null ? percent(1 - stats.retained) : null,
      icon: ChartNoAxesCombined,
    },
    {
      label: 'Est. time saved',
      value: stats && (stats.recorded || !stats.count) ? readingTime(stats.saved, speed) : null,
      icon: Clock3,
    },
  ]
  return (
    <dl className="statistics" aria-label="Statistics from saved summaries with available data">
      {metrics.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          title={
            label === 'Avg. reduction'
              ? stats?.retained != null
                ? 'Average compression ratio · ' +
                  percent(stats.retained) +
                  ' of source words retained'
                : 'Save a generated summary to see the average reduction'
              : `Based on saved notes with available data. Reading estimates use ${speed} words per minute.`
          }
        >
          <dt>
            <Icon size={18} />
            {label}
          </dt>
          <dd>{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function Dashboard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const history = useSavedNotes(onLogout)
  const preferences = usePreferences(user.id)
  const [visitedBooks, setVisitedBooks] = useState(false)
  const [recording, setRecording] = useState<number>()
  function listen(id: number) {
    setRecording(id)
    setActive('audio')
    window.scrollTo(0, 0)
  }
  const [active, selectTab] = useState<(typeof tabs)[number]['id']>('workspace')
  const [unsaved, setUnsaved] = useState(false)
  function setActive(id: typeof active) {
    if (id === active) return
    if (unsaved && !window.confirm('Discard unsaved changes in Content Studio?')) return
    setUnsaved(false)
    selectTab(id)
  }
  const [collapsed, setCollapsed] = useState(localStorage.getItem('sidebar') === 'compact')
  const [selection, setSelection] = useState<Selection>()
  const [error, setError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const name = user.name || user.email
  const horizontal = useSyncExternalStore(watchMenu, () => mobileMenu.matches)
  const date = new Date()
  useEffect(() => {
    if (active === 'notebooks') setVisitedBooks(true)
    document.title = tabs.find((tab) => tab.id === active)!.label + ' | Nukta · AI Notes Summarizer'
    window.scrollTo(0, 0)
  }, [active])
  useEffect(() => {
    document
      .getElementById(active + '-tab')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active, horizontal])

  async function logout() {
    if (unsaved && !window.confirm('Discard unsaved changes in Content Studio and sign out?'))
      return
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
    <Preferences value={preferences}>
      <div className="dashboard" data-compact={collapsed}>
        <aside className="side">
          <Brand />
          <button
            className="icon-button collapse-nav"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => {
              localStorage.setItem('sidebar', collapsed ? 'full' : 'compact')
              setCollapsed(!collapsed)
            }}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <nav
            role="tablist"
            aria-label="Dashboard"
            aria-orientation={horizontal ? 'horizontal' : 'vertical'}
          >
            {tabs.map(({ id, label, icon: Icon }, i) => (
              <button
                key={id}
                role="tab"
                id={id + '-tab'}
                aria-controls={id + '-panel'}
                aria-label={id === 'history' ? 'My Library · Saved Notes History' : label}
                aria-selected={active === id}
                tabIndex={active === id ? 0 : -1}
                title={label}
                onClick={() => setActive(id)}
                onKeyDown={(e) => {
                  const next: Record<string, number> = {
                    Home: 0,
                    End: tabs.length - 1,
                    ArrowUp: i - 1,
                    ArrowLeft: i - 1,
                    ArrowDown: i + 1,
                    ArrowRight: i + 1,
                  }
                  if (!Object.hasOwn(next, e.key)) return
                  e.preventDefault()
                  const index = (next[e.key] + tabs.length) % tabs.length
                  setActive(tabs[index].id)
                  document.getElementById(tabs[index].id + '-tab')?.focus()
                }}
              >
                <Icon size={19} />
                <span className="tab-wide">{label}</span>
                <span className="tab-narrow" aria-hidden="true">
                  {id === 'insights'
                    ? 'Insights'
                    : id === 'exchange'
                      ? 'Exchange'
                      : id === 'maps'
                        ? 'Maps'
                        : id === 'content'
                          ? 'Studio'
                          : id === 'audio'
                            ? 'Audio'
                            : id === 'exam'
                              ? 'Exam'
                              : id === 'ask'
                                ? 'Ask'
                                : label.replace(/^My /, '')}
                </span>
              </button>
            ))}
          </nav>
          <div className="recent">
            <h2 className="eyebrow">Recent summaries</h2>
            {history.notes?.slice(0, 4).map((note) => (
              <button
                key={note.id}
                onClick={() => setSelection({ action: 'open', note })}
                title={note.title}
              >
                <FileText size={16} />
                <span className="truncate">{note.title}</span>
              </button>
            ))}
            {history.notes?.length === 0 && <p>Save a summary to return to it here.</p>}
          </div>
          <div className="side-art">
            <img src="/books.svg" alt="" />
          </div>
          <div className="profile">
            <span className="initial" title={name + ' · ' + user.email} aria-hidden="true">
              {Array.from(name)[0].toUpperCase()}
            </span>
            <div className="identity" title={user.email}>
              <strong>{name}</strong>
              {user.name && <span>{user.email}</span>}
            </div>
            <button
              className="icon-button"
              title="Log out"
              aria-label="Log out"
              disabled={loggingOut}
              onClick={logout}
            >
              <LogOut />
            </button>
          </div>
        </aside>
        <main className="work-area">
          <div className="top-line">
            <div className="eyebrow">
              <CalendarDays size={15} />
              <time dateTime={date.toLocaleDateString('sv-SE')}>
                {date.toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </time>
            </div>
            <ThemeToggle />
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div
            role="tabpanel"
            aria-labelledby="workspace-tab"
            id="workspace-panel"
            hidden={active !== 'workspace'}
          >
            <DocumentWorkspace history={history} onLogout={onLogout} name={name}>
              <Statistics history={history} />
            </DocumentWorkspace>
            {Boolean(history.notes?.length) && (
              <button
                className="workspace-action mobile-recent"
                onClick={() => setActive('history')}
              >
                <NotebookPen />
                Recent summaries · My Library
              </button>
            )}
          </div>
          <div
            role="tabpanel"
            aria-labelledby="history-tab"
            id="history-panel"
            hidden={active !== 'history'}
          >
            <SavedHistory history={history} select={setSelection} />
            {active === 'history' && (
              <Suspense fallback={null}>
                <AudioShelf history={history} listen={listen} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="audio-panel"
            aria-labelledby="audio-tab"
            hidden={active !== 'audio'}
          >
            <Suspense
              fallback={
                <p className="loading-panel" role="status">
                  Opening audio…
                </p>
              }
            >
              {recording ? (
                <AudioPlayer
                  key={recording}
                  id={recording}
                  history={history}
                  close={() => setRecording(undefined)}
                />
              ) : (
                active === 'audio' && (
                  <Studio
                    history={history}
                    listen={listen}
                    openBooks={() => setActive('notebooks')}
                  />
                )
              )}
            </Suspense>
          </div>
          <div
            role="tabpanel"
            aria-labelledby="settings-tab"
            id="settings-panel"
            hidden={active !== 'settings'}
          >
            {active === 'settings' && <Settings userId={user.id} onLogout={onLogout} />}
          </div>
          <div
            role="tabpanel"
            id="exam-panel"
            aria-labelledby="exam-tab"
            hidden={active !== 'exam'}
          >
            {active === 'exam' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading exam tools…
                  </p>
                }
              >
                <Exam history={history} openBooks={() => setActive('notebooks')} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="cards-panel"
            aria-labelledby="cards-tab"
            hidden={active !== 'cards'}
          >
            {active === 'cards' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading flashcards…
                  </p>
                }
              >
                <Cards history={history} openBooks={() => setActive('notebooks')} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="viva-panel"
            aria-labelledby="viva-tab"
            hidden={active !== 'viva'}
          >
            {showExperiments && active === 'viva' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Opening viva…
                  </p>
                }
              >
                <Viva history={history} openBooks={() => setActive('notebooks')} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="content-panel"
            aria-labelledby="content-tab"
            hidden={active !== 'content'}
          >
            {active === 'content' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading content tools…
                  </p>
                }
              >
                <Content
                  history={history}
                  dirty={unsaved}
                  setDirty={setUnsaved}
                  openBooks={() => setActive('notebooks')}
                  openAudio={() => setActive('audio')}
                />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="maps-panel"
            aria-labelledby="maps-tab"
            hidden={active !== 'maps'}
          >
            {active === 'maps' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading maps…
                  </p>
                }
              >
                <Maps history={history} openBooks={() => setActive('notebooks')} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="exchange-panel"
            aria-labelledby="exchange-tab"
            hidden={active !== 'exchange'}
          >
            {showExperiments && active === 'exchange' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading exchange…
                  </p>
                }
              >
                <Exchange history={history} openBooks={() => setActive('notebooks')} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="insights-panel"
            aria-labelledby="insights-tab"
            hidden={active !== 'insights'}
          >
            {active === 'insights' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Reading activity…
                  </p>
                }
              >
                <Insights history={history} />
              </Suspense>
            )}
          </div>
          <div role="tabpanel" id="ask-panel" aria-labelledby="ask-tab" hidden={active !== 'ask'}>
            {active === 'ask' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading sources…
                  </p>
                }
              >
                <Ask history={history} openBooks={() => setActive('notebooks')} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            id="notebooks-panel"
            aria-labelledby="notebooks-tab"
            hidden={active !== 'notebooks'}
          >
            {visitedBooks && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Opening notebooks…
                  </p>
                }
              >
                <Notebooks history={history} onLogout={onLogout} />
              </Suspense>
            )}
          </div>
          <div
            role="tabpanel"
            aria-labelledby="engine-tab"
            id="engine-panel"
            hidden={active !== 'engine'}
          >
            {active === 'engine' && (
              <Suspense
                fallback={
                  <p className="loading-panel" role="status">
                    Loading the pipeline…
                  </p>
                }
              >
                <Engine />
              </Suspense>
            )}
          </div>
        </main>
        {selection && (
          <HistoryDialog
            selection={selection}
            history={history}
            close={() => setSelection(undefined)}
          />
        )}
      </div>
    </Preferences>
  )
}
