import { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  ClipboardPaste,
  FileText,
  History as HistoryIcon,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { api } from './api'
import SummaryView from './SummaryView'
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

function NoteDetails({ note, history }: { note: SavedNote; history: History }) {
  return (
    <>
      <p className="mt-2 text-sm text-muted">
        Saved <time dateTime={note.created_at}>{timestamp.format(new Date(note.created_at))}</time>
      </p>
      {note.source_type !== 'unknown' && (
        <details className="workspace-card mt-4 p-4 text-sm wrap-anywhere">
          <summary className="cursor-pointer font-semibold">
            {note.filename || 'Pasted text'}
            {note.source_word_count != null &&
              ' · ' + note.source_word_count.toLocaleString() + ' words'}
            {note.file_size != null &&
              ' · ' + Math.ceil(note.file_size / 1024).toLocaleString() + ' KB'}
          </summary>
          <p className="mt-3 font-semibold">Source snippet</p>
          <p dir="auto" className="mt-1 leading-relaxed whitespace-pre-wrap text-secondary">
            {note.source_snippet}
            {(note.source_character_count ?? 0) > Array.from(note.source_snippet).length && '…'}
          </p>
        </details>
      )}
      <SummaryView note={note} history={history} />
    </>
  )
}

type Selection = { action: 'open' | 'delete'; note: SavedNote }

function HistoryDialog({
  selection,
  history,
  close,
}: {
  selection: Selection
  history: History
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { note, action } = selection
  const [detail, setDetail] = useState<SavedNote>()
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const controller = new AbortController()
    if (action === 'open') {
      api<SavedNote>('/summaries/' + note.id, { signal: controller.signal })
        .then(setDetail)
        .catch((err) => {
          if (!controller.signal.aborted) setError(history.handleError(err))
        })
    }
    return () => {
      controller.abort()
      dialog.close()
    }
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

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className="history-dialog"
      data-action={action}
      onCancel={(event) => {
        event.preventDefault()
        if (!removing) close()
      }}
    >
      <div className="history-dialog-header flex items-start justify-between gap-4">
        <h2
          id="dialog-title"
          className="font-display text-xl font-bold tracking-tight wrap-anywhere"
        >
          {action === 'delete' ? 'Delete saved note?' : (detail?.title ?? note.title)}
        </h2>
        <button
          type="button"
          className="icon-button size-8"
          disabled={removing}
          onClick={close}
          aria-label="Close"
        >
          <X size={17} />
        </button>
      </div>
      {error && (
        <p className="error mt-4" role="alert">
          {error}
        </p>
      )}
      {action === 'delete' ? (
        <>
          <p className="mt-3 text-sm leading-relaxed wrap-anywhere text-secondary">
            “{note.title}” and its saved details will be permanently removed from your history.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              className="workspace-action px-4"
              disabled={removing}
              onClick={close}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              disabled={removing}
              onClick={confirmDelete}
            >
              {removing ? 'Deleting…' : 'Delete note'}
            </button>
          </div>
        </>
      ) : detail ? (
        <NoteDetails note={detail} history={history} />
      ) : (
        !error && (
          <p role="status" className="mt-4 text-sm text-muted">
            Opening note…
          </p>
        )
      )}
    </dialog>
  )
}

export default function SavedHistory({ history }: { history: History }) {
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection>()
  const search = query.trim().toLocaleLowerCase()
  const filtered = history.notes?.filter((note) => matches(note, search))

  return (
    <section id="history" className="mt-9 grid scroll-mt-6 gap-4" aria-labelledby="history-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="history-heading" className="workspace-heading">
          <HistoryIcon aria-hidden="true" />
          Saved Notes History
        </h2>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute top-3.5 left-3.5 text-muted" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search saved notes"
            className="note-input pl-10"
            value={query}
            placeholder="Search saved notes"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>
      {history.loadError ? (
        <div className="error flex items-center justify-between" role="alert">
          {history.loadError}
          <button onClick={history.refresh} className="font-semibold underline">
            Retry
          </button>
        </div>
      ) : !filtered ? (
        <p role="status" className="text-sm text-muted">
          Loading saved notes…
        </p>
      ) : filtered.length === 0 ? (
        <div className="workspace-card px-6 py-7 text-center">
          <h3 className="font-semibold">{search ? 'No matching notes' : 'No summaries yet'}</h3>
          {search ? (
            <button type="button" className="mt-1 text-sm text-accent" onClick={() => setQuery('')}>
              Clear search
            </button>
          ) : (
            <p className="mt-1 text-sm text-muted">Choose Save Summary to keep a note here.</p>
          )}
        </div>
      ) : (
        <div className="workspace-card divide-y divide-line">
          {filtered.map((note) => (
            <article key={note.id} className="flex min-w-0 items-center gap-2 p-3 sm:px-5">
              <div className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent sm:flex">
                {note.source_type === 'paste' ? (
                  <ClipboardPaste size={20} />
                ) : (
                  <FileText size={20} />
                )}
              </div>
              <div className="group relative min-w-0 flex-1 rounded-xl px-2 py-2 hover:bg-accent/5">
                <h3 className="truncate font-semibold group-hover:text-accent">
                  <button
                    type="button"
                    className="block w-full truncate text-left after:absolute after:inset-0"
                    onClick={() => setSelection({ action: 'open', note })}
                  >
                    {note.title}
                  </button>
                </h3>
                <p className="mt-1 truncate text-sm text-secondary">
                  {note.content.replace(/^(- |## )/gm, '')}
                </p>
                <p className="mt-2 truncate text-xs text-muted">
                  {note.filename || (note.source_type === 'paste' ? 'Pasted text' : 'Summary')} ·{' '}
                  <time dateTime={note.created_at}>
                    {timestamp.format(new Date(note.created_at))}
                  </time>
                </p>
              </div>
              <button
                type="button"
                className="workspace-action min-h-10 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-300"
                aria-label={'Delete ' + note.title}
                title="Delete note"
                onClick={() => setSelection({ action: 'delete', note })}
              >
                <Trash2 />
              </button>
              <button
                type="button"
                className="workspace-action min-h-10 text-accent"
                aria-label={'Open ' + note.title}
                onClick={() => setSelection({ action: 'open', note })}
              >
                <span className="hidden sm:inline">Open</span>
                <ChevronRight />
              </button>
            </article>
          ))}
        </div>
      )}
      {selection && (
        <HistoryDialog
          history={history}
          selection={selection}
          close={() => setSelection(undefined)}
        />
      )}
    </section>
  )
}
