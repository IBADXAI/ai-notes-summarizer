import { Suspense, useEffect, useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Download,
  LayoutGrid,
  List,
  Search,
  SquareStack,
  Trash2,
} from 'lucide-react'
import { api } from './api'
import Modal from './Modal'
import SummaryView, { Exports, Flashcards } from './SummaryView'
import type { History, SavedNote } from './useSavedNotes'

const timestamp = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function matches(note: SavedNote, search: string) {
  if (!search) return true
  return [
    note.title,
    note.filename,
    note.source_snippet,
    note.content,
    ...note.key_terms.map((item) => item.term + ' ' + item.definition),
    ...note.key_takeaways,
  ].some((field) => field?.toLocaleLowerCase().includes(search))
}

export type Selection = { action: 'open' | 'delete' | 'study' | 'export'; note: SavedNote }
export function HistoryDialog({
  selection,
  history,
  close,
}: {
  selection: Selection
  history: History
  close: () => void
}) {
  const { note, action } = selection
  const [detail, setDetail] = useState<SavedNote>()
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)
  const stored = history.notes?.find((row) => row.id === note.id)
  const current = detail && stored && stored.updated_at >= detail.updated_at ? stored : detail

  useEffect(() => {
    const controller = new AbortController()
    if (action === 'open') {
      api<SavedNote>('/summaries/' + note.id, { signal: controller.signal })
        .then(setDetail)
        .catch((err) => {
          if (!controller.signal.aborted) setError(history.handleError(err))
        })
    }
    return () => controller.abort()
  }, [action, note.id, history.handleError])

  async function confirmDelete() {
    setRemoving(true)
    setError('')
    try {
      await history.remove(note.id)
      close()
    } catch (err) {
      setError(history.handleError(err))
      setRemoving(false)
    }
  }

  if (action === 'study')
    return (
      <Suspense fallback={<p role="status">Loading flashcards…</p>}>
        <Flashcards note={note} close={close} />
      </Suspense>
    )
  return (
    <Modal
      title={action === 'delete' ? 'Delete saved note?' : (current?.title ?? note.title)}
      size={action === 'open' ? 'wide' : 'small'}
      locked={removing}
      close={close}
    >
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {action === 'delete' ? (
        <>
          <p className="text-sm leading-relaxed wrap-anywhere">
            “{note.title}” and its saved details will be permanently removed from My Library. This
            also removes flashcards created from this note and their review history.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button className="workspace-action" disabled={removing} onClick={close}>
              Cancel
            </button>
            <button className="primary-button danger" disabled={removing} onClick={confirmDelete}>
              {removing ? 'Deleting…' : 'Delete note'}
            </button>
          </div>
        </>
      ) : action === 'export' ? (
        <Exports note={note} id={note.id} history={history} />
      ) : current ? (
        <>
          <p className="text-sm text-muted">
            Saved{' '}
            <time dateTime={note.created_at}>{timestamp.format(new Date(note.created_at))}</time>
          </p>
          {current.source_snippet && (
            <details className="source-details">
              <summary>
                {current.filename || 'Pasted text'}
                {current.source_word_count != null &&
                  ' · ' + current.source_word_count.toLocaleString() + ' words'}
                {current.file_size != null &&
                  ' · ' + Math.ceil(current.file_size / 1024).toLocaleString() + ' KB'}
              </summary>
              <h3>Source snippet</h3>
              <p dir="auto">
                {current.source_snippet}
                {(current.source_character_count ?? 0) >
                  Array.from(current.source_snippet).length && '…'}
              </p>
            </details>
          )}
          <SummaryView note={current} history={history} />
        </>
      ) : (
        !error && <p role="status">Opening note…</p>
      )}
    </Modal>
  )
}

const actions = [
  { action: 'study', label: 'Study flashcards for', icon: SquareStack },
  { action: 'export', label: 'Download', icon: Download },
  { action: 'delete', label: 'Delete', icon: Trash2 },
  { action: 'open', label: 'Open', icon: ArrowUpRight },
] as const

export default function SavedHistory({
  history,
  select,
}: {
  history: History
  select: (selection: Selection) => void
}) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [grid, setGrid] = useState(false)
  const search = query.trim().toLocaleLowerCase()
  const filtered = history.notes
    ?.filter((note) => matches(note, search))
    .sort((a, b) => {
      if (sort === 'title')
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true })
      const difference = Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
      return sort === 'newest' ? -difference : difference
    })
  return (
    <section className="library" aria-labelledby="history-heading">
      <h1 id="history-heading" className="page-title">
        My Library<span>.</span>
      </h1>
      <div className="library-tools">
        <div className="field">
          <Search aria-hidden="true" />
          <input
            type="search"
            aria-label="Search saved notes"
            value={query}
            placeholder="Search saved notes"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <select
          className="note-input"
          value={sort}
          aria-label="Sort summaries"
          onChange={(event) => setSort(event.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Alphabetical</option>
        </select>
        <div className="source-toggle">
          <button
            aria-label="List view"
            title="List view"
            aria-pressed={!grid}
            onClick={() => setGrid(false)}
          >
            <List />
          </button>
          <button
            aria-label="Grid view"
            title="Grid view"
            aria-pressed={grid}
            onClick={() => setGrid(true)}
          >
            <LayoutGrid />
          </button>
        </div>
      </div>
      {history.loadError ? (
        <div className="error flex items-center justify-between" role="alert">
          {history.loadError}
          <button onClick={history.refresh} className="text-link">
            Retry
          </button>
        </div>
      ) : !filtered ? (
        <p role="status">Loading saved notes…</p>
      ) : filtered.length === 0 ? (
        <div className="panel empty-library">
          <BookOpen size={36} />
          <h2>{search ? 'No matching notes' : 'No summaries yet'}</h2>
          {search ? (
            <button className="text-link" onClick={() => setQuery('')}>
              Clear search
            </button>
          ) : (
            <p>Choose Save Summary in your workspace to keep a note here.</p>
          )}
        </div>
      ) : (
        <div className={grid ? 'shelf tiles' : 'shelf panel'}>
          {filtered.map((note) => (
            <article key={note.id}>
              <span className="file-type">
                {note.source_type === 'paste'
                  ? 'Text'
                  : note.source_type === 'notebook'
                    ? 'Book'
                    : note.filename?.split('.').pop()?.slice(0, 4) || 'Note'}
              </span>
              <div className="library-entry">
                <h3>
                  <button onClick={() => select({ action: 'open', note })}>{note.title}</button>
                </h3>
                <p>{note.content.replace(/^(- |## )/gm, '')}</p>
                <small>
                  {note.filename ||
                    (note.source_type === 'paste'
                      ? 'Pasted text'
                      : note.source_type === 'notebook'
                        ? 'Notebook selection'
                        : 'Summary')}{' '}
                  ·{' '}
                  <time dateTime={note.created_at}>
                    {timestamp.format(new Date(note.created_at))}
                  </time>
                </small>
              </div>
              <div className="row-tools">
                {actions.map(({ action, label, icon: Icon }) => (
                  <button
                    key={action}
                    className={'icon-button ' + action}
                    aria-label={label + ' ' + note.title}
                    title={action === 'study' ? 'Study flashcards' : label}
                    onClick={() => select({ action, note })}
                  >
                    <Icon />
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
