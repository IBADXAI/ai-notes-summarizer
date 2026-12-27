import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, BookPlus, FileText, Pin, Upload } from 'lucide-react'
import { api } from './api'
import Modal from './Modal'
import CopyButton from './CopyButton'
import { sample } from './sample'
import { readingTime } from './metrics'
import { useReadingSpeed } from './Settings'
import SummaryWorkspace from './SummaryWorkspace'
import type { History } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'
import './notebooks.css'
import { showExperiments } from './features'

export type Book = {
  id: number
  title: string
  subject: string
  cover: string
  color: string
  pinned: boolean
  archived: boolean
  count: number
  opened_at: string
}
export type Source = {
  id: number
  filename: string
  folder: string
  tags: string[]
  byte_count: number
  word_count: number
  character_count: number
  ocr: boolean
  corrected: boolean
}
type Part = { id: number; locator: string; text: string }
export type Preview = { source: Source; parts: Part[] }
const base = '/notebooks'
const matches = (text: string, query: string) =>
  text.toLowerCase().includes(query.trim().toLowerCase())

export function useRows<T>(path: string, history: History) {
  const [rows, setRows] = useState<T[]>()
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    api<T[]>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setRows(data)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(history.handleError(err))
      })
    return () => controller.abort()
  }, [path, revision, history.handleError])
  const refresh = useCallback(() => setRevision((n) => n + 1), [])
  const status = error ? (
    <p role="alert" className="error">
      {error}{' '}
      <button className="text-link" onClick={refresh}>
        Retry
      </button>
    </p>
  ) : (
    !rows && <p role="status">Loading…</p>
  )
  return { rows, status, refresh }
}

function Action({
  title,
  submit,
  close,
  history,
  children,
  confirm,
}: {
  title: string
  submit: (form: FormData) => Promise<unknown>
  close: () => void
  history: History
  children: ReactNode
  confirm: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Modal title={title} close={close} locked={busy} size="small">
      <form
        className="book-form"
        onSubmit={async (event) => {
          event.preventDefault()
          setBusy(true)
          try {
            await submit(new FormData(event.currentTarget))
            close()
          } catch (err) {
            setError(history.handleError(err))
            setBusy(false)
          }
        }}
      >
        {children}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary-button">
          {busy ? 'Working…' : confirm}
        </button>
      </form>
    </Modal>
  )
}

function BookEditor({
  book,
  close,
  history,
}: {
  book?: Book
  close: () => void
  history: History
}) {
  return (
    <Action
      title={book ? 'Edit notebook' : 'New notebook'}
      close={close}
      history={history}
      confirm={book ? 'Save changes' : 'Create notebook'}
      submit={async (form) => {
        await api(book ? base + '/' + book.id : base, {
          method: book ? 'PUT' : 'POST',
          body: JSON.stringify({
            ...Object.fromEntries(form),
            pinned: form.has('pinned'),
            archived: form.has('archived'),
          }),
        })
      }}
    >
      <label>
        Notebook title
        <input name="title" data-start-focus required maxLength={120} defaultValue={book?.title} />
      </label>
      <label>
        Subject
        <input name="subject" maxLength={100} defaultValue={book?.subject} />
      </label>
      <label>
        Cover inscription
        <input name="cover" placeholder="ML 101" maxLength={8} defaultValue={book?.cover} />
      </label>
      <label>
        Cover colour
        <select name="color" defaultValue={book?.color ?? 'navy'}>
          <option value="navy">Navy</option>
          <option value="clay">Terracotta</option>
          <option value="green">Pine</option>
          <option value="ink">Ink</option>
        </select>
      </label>
      <label>
        <input type="checkbox" name="pinned" defaultChecked={book?.pinned} /> Pin to the top
      </label>
      {book && (
        <label>
          <input type="checkbox" name="archived" defaultChecked={book.archived} /> Archive notebook
        </label>
      )}
    </Action>
  )
}

export default function Notebooks({
  history,
  onLogout,
  summarize,
}: {
  history: History
  onLogout: () => void
  summarize?: (preview: TextPreview, book: Book) => void
}) {
  const books = useRows<Book>(base, history)
  const [query, setQuery] = useState('')
  const [archived, setArchived] = useState(false)
  const [editing, setEditing] = useState<Book | 'new'>()
  const [removing, setRemoving] = useState<Book>()
  const [open, setOpen] = useState<Book>()
  const [error, setError] = useState('')
  const visible = books.rows?.filter(
    (b) => archived === b.archived && matches(b.title + ' ' + b.subject, query),
  )
  async function enter(book: Book) {
    try {
      await api(base + '/' + book.id + '/open', { method: 'POST' })
      setOpen(book)
    } catch (err) {
      setError(history.handleError(err))
    }
  }
  if (open)
    return (
      <Binder
        book={open}
        books={books.rows!}
        history={history}
        onLogout={onLogout}
        summarize={summarize}
        back={() => {
          setOpen(undefined)
          books.refresh()
        }}
      />
    )
  return (
    <section className="notebooks">
      <div className="heading-row">
        <h1 className="page-title">
          {summarize ? 'My Documents' : 'My Notebooks'}
          <span>.</span>
        </h1>
        <button className="primary-button" onClick={() => setEditing('new')}>
          <BookPlus />
          New notebook
        </button>
      </div>
      <div className="book-tools">
        <input
          type="search"
          aria-label="Search notebooks"
          placeholder="Search title or subject"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label>
          <input type="checkbox" checked={archived} onChange={() => setArchived(!archived)} />{' '}
          Archived only
        </label>
      </div>
      {books.status}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {visible?.length === 0 && (
        <div className="book-empty">
          <img src="/books.svg" alt="" />
          <h2>{query || archived ? 'No matching notebooks' : 'Start with one subject'}</h2>
          <p>
            {query || archived
              ? 'Change your search or archive filter.'
              : 'Create a notebook to keep lecture sources together on this computer.'}
          </p>
        </div>
      )}
      {Boolean(visible?.length) && <p className="eyebrow">Pinned first · Recently opened</p>}
      {visible?.map((book) => (
        <article key={book.id} className="book-line">
          <button onClick={() => enter(book)} className="book-open">
            <span className="sr-only">Open</span>
            <span className={'binding ' + book.color}>{book.cover || book.title.slice(0, 2)}</span>
            <span>
              <strong>
                {book.pinned && <Pin size={16} />} {book.title}
              </strong>
              <small>
                {book.subject || 'General'} · {book.count} {book.count === 1 ? 'source' : 'sources'}
              </small>
            </span>
          </button>
          <button className="workspace-action" onClick={() => setEditing(book)}>
            Edit
          </button>
          <button className="workspace-action" onClick={() => setRemoving(book)}>
            Delete
          </button>
        </article>
      ))}
      {editing && (
        <BookEditor
          book={editing === 'new' ? undefined : editing}
          history={history}
          close={() => {
            setEditing(undefined)
            books.refresh()
          }}
        />
      )}
      {removing && (
        <Action
          title="Delete notebook?"
          confirm="Delete permanently"
          history={history}
          close={() => {
            setRemoving(undefined)
            books.refresh()
          }}
          submit={() => api(base + '/' + removing.id, { method: 'DELETE' })}
        >
          <p>
            Delete “{removing.title}”, its sources, conversations, exam data, viva records, audio,
            studio drafts, map reviews, imported packs and flashcards? Separately saved summaries,
            approved contributions and jobs will remain.
          </p>
        </Action>
      )}
    </section>
  )
}

type BatchItem = { file: File; status: string; failed?: boolean }
function Importer({
  path,
  history,
  updated,
  onBusy,
}: {
  path: string
  history: History
  updated: () => void
  onBusy: (value: boolean) => void
}) {
  const [batch, setBatch] = useState<BatchItem[]>([])
  const [busy, setBusy] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState('')
  const stop = useRef(false)
  const picker = useRef<HTMLInputElement>(null)
  useEffect(
    () => () => {
      stop.current = true
    },
    [],
  )
  function choose(files: File[]) {
    if (busy || !files.length) return
    if (files.length > 20) return setError('Choose up to 20 files at once.')
    if (!showExperiments && files.some((file) => /\.wav$/i.test(file.name))) {
      setBatch([])
      return setError('Lecture transcription is unavailable in the academic edition.')
    }
    setAgreed(false)
    setError('')
    setBatch(files.map((file) => ({ file, status: 'Ready' })))
  }
  async function processBatch() {
    stop.current = false
    setBusy(true)
    onBusy(true)
    const items = batch.slice()
    for (const [index, item] of items.entries()) {
      if (item.status === 'Imported') continue
      if (stop.current) {
        items[index] = { ...item, status: 'Cancelled', failed: true }
        continue
      }
      items[index] = { file: item.file, status: 'Reading…' }
      setBatch(items.slice())
      try {
        if (item.file.size > 10 * 1024 * 1024) {
          items[index] = { ...item, status: 'Larger than 10 MiB', failed: true }
          continue
        }
        const data = new FormData()
        data.append('file', item.file)
        data.append('retain', 'true')
        await api(path, { method: 'POST', body: data })
        items[index] = { file: item.file, status: 'Imported' }
      } catch (err) {
        items[index] = { ...item, status: history.handleError(err), failed: true }
      }
    }
    setBatch(items)
    updated()
    setBusy(false)
    setAgreed(false)
    onBusy(false)
  }
  const remaining = batch.some((item) => item.status !== 'Imported')
  return (
    <section className="book-import panel" aria-label="Import sources">
      <input
        type="file"
        hidden
        multiple
        ref={picker}
        aria-label="Source files"
        accept={
          '.pdf,.docx,.pptx,.md,.txt,.csv,.png,.jpg,.jpeg,.py,.js,.jsx,.ts,.tsx,.java,.c,.h,.cpp,.cs,.go,.rs,.rb,.sql' +
          (showExperiments ? ',.wav' : '')
        }
        onChange={(e) => {
          choose(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <button
        className="book-drop"
        disabled={busy}
        onClick={() => picker.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          choose(Array.from(e.dataTransfer.files))
        }}
      >
        <Upload size={20} /> Drop files here or browse
      </button>
      <p>
        PDF, DOCX, PPTX, Markdown, TXT, CSV, PNG and JPEG · 10 MiB each. Images need Windows OCR.{' '}
        {showExperiments && 'WAV needs local whisper.cpp. '}Python, JS, TS, Java, C, C++, C#, Go,
        Rust, Ruby and SQL files are read as text only. Remove credentials before import.
      </p>
      <button
        disabled={busy}
        className="workspace-action"
        onClick={() => choose([new File([sample], 'Machine Learning.txt', { type: 'text/plain' })])}
      >
        Add sample lecture <ArrowUpRight size={16} />
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {batch.length > 0 && (
        <>
          <ul aria-live="polite">
            {batch.map((item, i) => (
              <li key={i} className={item.failed ? 'error' : ''}>
                {item.file.name} · {item.status}
              </li>
            ))}
          </ul>
          {remaining && !busy && (
            <label>
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />{' '}
              Keep filenames and extracted text in this private notebook.
            </label>
          )}
          <div className="book-tools">
            {busy ? (
              <button
                className="secondary-button"
                onClick={() => {
                  stop.current = true
                }}
              >
                Cancel remaining files
              </button>
            ) : (
              <>
                {remaining && (
                  <button className="primary-button" disabled={!agreed} onClick={processBatch}>
                    {batch.some((b) => b.failed) ? 'Retry unfinished files' : 'Import sources'}
                  </button>
                )}
                <button className="workspace-action" onClick={() => setBatch([])}>
                  Dismiss
                </button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function Reader({
  preview,
  path,
  history,
  close,
}: {
  preview: Preview
  path: string
  history: History
  close: () => void
}) {
  const speed = useReadingSpeed()
  const [query, setQuery] = useState('')
  const { parts, source } = preview
  const text = parts.map((part) => part.text).join('\n')
  const [draft, setDraft] = useState(text)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function correct() {
    setPending(true)
    try {
      await api(path + '/' + source.id + '/ocr', {
        method: 'PUT',
        body: JSON.stringify({ text: draft }),
      })
      close()
    } catch (err) {
      setError(history.handleError(err))
      setPending(false)
    }
  }
  const filtered = parts.filter((part) => matches(part.text, query))
  return (
    <Modal title={source.filename} close={close} locked={pending}>
      <div className="book-reader">
        <p>
          {source.word_count} words · {source.character_count} characters · {source.byte_count}{' '}
          bytes · {readingTime(source.word_count, speed)} read
        </p>
        <div className="book-tools">
          <input
            type="search"
            aria-label="Find in document"
            placeholder="Find in document"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <CopyButton text={text} />
        </div>
        {source.ocr && (
          <details>
            <summary>
              Review OCR · {source.corrected ? 'Manually edited' : 'Confidence unavailable'}
            </summary>
            <p>
              Check the transcription against the image. Saving replaces the extracted text and
              removes conversations, exam plans, quiz history, viva records, audio, studio drafts,
              map reviews and flashcards that reference this source.
            </p>
            <textarea
              aria-label="Correct transcription"
              rows={8}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              className="secondary-button"
              disabled={pending || draft === text}
              onClick={correct}
            >
              Save correction
            </button>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </details>
        )}
        {filtered.length === 0 && <p>No matching passages.</p>}
        {filtered.map((part) => (
          <article key={part.id}>
            <div className="eyebrow">{part.locator}</div>
            <p dir="auto">{part.text}</p>
          </article>
        ))}
      </div>
    </Modal>
  )
}

function Binder({
  book,
  books,
  history,
  back,
  onLogout,
  summarize,
}: {
  book: Book
  books: Book[]
  history: History
  back: () => void
  onLogout: () => void
  summarize?: (preview: TextPreview, book: Book) => void
}) {
  const path = base + '/' + book.id
  const files = useRows<Source>(path + '/sources', history)
  const [query, setQuery] = useState('')
  const [ids, setIds] = useState<number[]>([])
  const [preview, setPreview] = useState<Preview>()
  const [combined, setCombined] = useState<TextPreview>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [action, setAction] = useState<'organize' | 'remove'>()
  const selected = files.rows?.filter((f) => ids.includes(f.id)) ?? []
  function select(next: number[]) {
    setCombined(undefined)
    setIds(next)
    setError('')
  }
  async function read(id?: number) {
    setError('')
    setLoading(true)
    try {
      if (id) setPreview(await api<Preview>(path + '/sources/' + id))
      else {
        const source = await api<TextPreview>(path + '/selection', {
          method: 'POST',
          body: JSON.stringify({ ids }),
        })
        if (summarize) summarize(source, book)
        else setCombined(source)
      }
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setLoading(false)
    }
  }
  const visible = files.rows?.filter((f) =>
    matches([f.filename, f.folder, ...f.tags].join(' '), query),
  )
  return (
    <section className="notebooks">
      <button className="workspace-action mb-4" disabled={importing} onClick={back}>
        <ArrowLeft size={16} />
        All notebooks
      </button>
      <h1 className="page-title">
        {book.title}
        <span>.</span>
      </h1>
      <Importer
        path={path + '/sources'}
        history={history}
        updated={files.refresh}
        onBusy={setImporting}
      />
      <div className="book-tools">
        <h2 className="workspace-heading">Sources</h2>
        <input
          type="search"
          aria-label="Filter sources"
          placeholder="File, folder or tag"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {files.status}
      {visible?.length === 0 && (
        <p>{query ? 'No matching sources.' : 'Import your first lecture above.'}</p>
      )}
      {visible?.map((file) => (
        <div className="book-line" key={file.id}>
          <input
            aria-label={'Select ' + file.filename}
            type="checkbox"
            checked={ids.includes(file.id)}
            disabled={loading || (ids.length >= 100 && !ids.includes(file.id))}
            onChange={(e) =>
              select(e.target.checked ? [...ids, file.id] : ids.filter((id) => id !== file.id))
            }
          />
          <button className="book-open" disabled={loading} onClick={() => read(file.id)}>
            <FileText size={18} />
            <span>
              <strong>{file.filename}</strong>
              <small>
                {[
                  file.folder,
                  ...file.tags.map((t) => '#' + t),
                  file.word_count + ' words',
                  file.ocr && (file.corrected ? 'OCR edited' : 'Check OCR'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </span>
          </button>
        </div>
      ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loading && <p role="status">Reading sources…</p>}
      {ids.length > 0 && (
        <>
          <div className="book-tools">
            <strong>{ids.length} selected</strong>
            <button
              className="workspace-action"
              disabled={loading}
              onClick={() => setAction('organize')}
            >
              Organize
            </button>
            <button
              className="workspace-action"
              disabled={loading}
              onClick={() => setAction('remove')}
            >
              Remove
            </button>
            <button className="secondary-button" disabled={loading} onClick={() => read()}>
              Prepare summary
            </button>
          </div>
          {combined && (
            <SummaryWorkspace
              preview={combined}
              file={null}
              history={history}
              notebook={book.title}
              notebookId={book.id}
              onLogout={onLogout}
            />
          )}
        </>
      )}
      {preview && (
        <Reader
          history={history}
          preview={preview}
          path={path + '/sources'}
          close={() => {
            setPreview(undefined)
            files.refresh()
            if (preview.source.ocr) setCombined(undefined)
          }}
        />
      )}
      {action && (
        <Action
          title={action === 'organize' ? 'Organize sources' : 'Remove sources?'}
          confirm={action === 'organize' ? 'Apply changes' : 'Confirm removal'}
          history={history}
          close={() => setAction(undefined)}
          submit={async (form) => {
            const body =
              action === 'remove'
                ? { ids }
                : {
                    ids,
                    destination: Number(form.get('destination')),
                    folder: form.get('folder'),
                    tags: String(form.get('tags'))
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }
            await api(path + '/' + action, { method: 'POST', body: JSON.stringify(body) })
            select([])
            files.refresh()
          }}
        >
          <p>{selected.map((s) => s.filename).join(', ')}</p>
          {action === 'remove' ? (
            <p>
              This deletes the selected sources, their extracted text, linked conversations, exam
              plans, quiz history, viva records, audio, studio drafts, map reviews and flashcards.
              Saved summaries and jobs stay separate.
            </p>
          ) : (
            <>
              <p>
                Replace folder and tags on all selected sources. Moving to another notebook deletes
                linked conversations, exam plans, quiz history, viva records, audio, studio drafts,
                map reviews and flashcards.
              </p>
              <label>
                Notebook
                <select name="destination" defaultValue={book.id}>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Folder
                <input
                  name="folder"
                  maxLength={80}
                  defaultValue={selected.length === 1 ? selected[0].folder : ''}
                />
              </label>
              <label>
                Tags, separated by commas
                <input
                  name="tags"
                  defaultValue={selected.length === 1 ? selected[0].tags.join(', ') : ''}
                />
              </label>
            </>
          )}
        </Action>
      )}
    </section>
  )
}
