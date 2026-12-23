import { lazy, Suspense, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  BookOpen,
  BookmarkPlus,
  Check,
  Columns2,
  Cpu,
  Download,
  FileCheck2,
  Layers,
  LoaderCircle,
  PencilLine,
  ShieldAlert,
  SquareStack,
} from 'lucide-react'
import { request } from './api'
import CopyButton from './CopyButton'
import Modal from './Modal'
import { percent, readingTime, summaryWords } from './metrics'
import { useExcerpt, useReadingSpeed } from './Settings'
import type { History, Note, SavedNote } from './useSavedNotes'

export const Flashcards = lazy(() => import('./Flashcards'))
const formats = ['pdf', 'docx', 'txt'] as const
type Format = (typeof formats)[number]

async function download(note: Note, id: number | undefined, format: Format) {
  const response = id
    ? await request('/summaries/' + id + '/export/' + format)
    : await request('/summaries/export/' + format, { method: 'POST', body: JSON.stringify(note) })
  const name = response.headers.get('content-disposition')?.split("filename*=UTF-8''")[1]
  const link = document.createElement('a')
  link.download = name ? decodeURIComponent(name) : 'summary.' + format
  link.href = URL.createObjectURL(await response.blob())
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}

export function Exports({ note, id, history }: { note: Note; id?: number; history: History }) {
  const [pending, setPending] = useState<Format>()
  const [error, setError] = useState('')
  async function exportNote(format: Format) {
    if (pending) return
    setPending(format)
    setError('')
    try {
      await download(note, id, format)
    } catch (err) {
      setError('Could not export this summary. ' + history.handleError(err))
    } finally {
      setPending(undefined)
    }
  }
  return (
    <div>
      <div className="export-actions" role="group" aria-label="Export summary">
        <span>
          <Download size={16} />
          Export
        </span>
        {formats.map((format) => (
          <button
            type="button"
            key={format}
            disabled={Boolean(pending)}
            aria-label={'Export ' + format.toUpperCase()}
            onClick={() => exportNote(format)}
          >
            {pending === format ? (
              <LoaderCircle size={15} className="animate-spin" />
            ) : (
              format.toUpperCase()
            )}
          </button>
        ))}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function Analytics({ note }: { note: Note }) {
  const speed = useReadingSpeed()
  const source = note.source_word_count
  const output = summaryWords(note)
  const rate = note.compression_ratio
  return (
    <aside className="analytics" aria-label="Summary statistics">
      {rate != null && (
        <div className="reduction">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="33" />
            <circle
              cx="40"
              cy="40"
              r="33"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={rate}
            />
          </svg>
          <div>
            <strong>{percent(1 - rate)} shorter</strong>
            <span title="Compression ratio · selected words divided by source words">
              {percent(rate)} of source
            </span>
          </div>
        </div>
      )}
      <div className="comparison-chart">
        <h3 className="eyebrow">Word count · Est. reading time</h3>
        {(
          [
            ['Source', source],
            ['Summary', output],
          ] as const
        ).map(
          ([label, value]) =>
            value != null && (
              <div key={label}>
                <span>{label}</span>
                <strong>
                  {value.toLocaleString()} words · {readingTime(value, speed)}
                </strong>
                <i
                  aria-hidden="true"
                  style={{ width: (100 * value) / Math.max(source ?? 0, output, 1) + '%' }}
                />
              </div>
            ),
        )}
        {source != null && (
          <p>
            Est. <b>{readingTime(Math.max(0, source - output), speed)}</b> saved at {speed}{' '}
            words/min
          </p>
        )}
      </div>
      <div className="engine-data">
        {note.engine_used ? (
          <span>
            <Cpu />
            {note.engine_used === 'ollama' ? 'Local Ollama' : 'Local extractive'}
          </span>
        ) : (
          'Engine not recorded'
        )}
        {note.chunk_count != null && (
          <span>
            <Layers />
            {note.chunk_count} {note.chunk_count === 1 ? 'chunk' : 'chunks'}
          </span>
        )}
      </div>
    </aside>
  )
}

function Prose({ note }: { note: Note }) {
  return (
    <div className="prose" dir="auto">
      {note.style === 'bullet_points' ? (
        <ul>
          {note.content.split('\n').map((line, index) => (
            <li key={index}>{line.replace(/^- /, '')}</li>
          ))}
        </ul>
      ) : note.style === 'structured_headings' ? (
        note.content.split('\n\n').map((section, index) => {
          const [heading, ...body] = section.split('\n')
          return (
            <div key={index}>
              <h3>{heading.replace(/^## /, '')}</h3>
              <p>{body.join(' ')}</p>
            </div>
          )
        })
      ) : (
        <p className="whitespace-pre-wrap">{note.content}</p>
      )}
    </div>
  )
}

export default function SummaryView({
  note,
  history,
  source,
}: {
  note: Note | SavedNote
  history: History
  source?: string
}) {
  const panel = useRef<HTMLElement>(null)
  const reopened = 'id' in note
  const includeExcerpt = useExcerpt()
  const [title, setTitle] = useState(note.title)
  const [annotation, setAnnotation] = useState(note.personal_notes ?? '')
  const [savedId, setSavedId] = useState<number>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [tool, setTool] = useState<'study' | 'compare'>()
  const [editing, setEditing] = useState(false)
  const saved = reopened ? note : history.notes?.find((item) => item.id === savedId)
  const id = saved?.id
  const headingId = useId()
  const insightsId = useId()
  const currentNote = saved ?? { ...note, title: title.trim() || note.title }

  useEffect(() => {
    if (!reopened && panel.current?.offsetParent) {
      panel.current.focus({ preventScroll: true })
      panel.current.scrollIntoView({ block: 'start' })
    }
  }, [reopened])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (pending || (id && !editing)) return
    if (!title.trim()) return setError('Enter a title to save this summary.')
    setError('')
    setPending(true)
    try {
      const row = id
        ? await history.rename(id, title.trim(), annotation)
        : await history.save({
            ...note,
            personal_notes: annotation,
            title: title.trim(),
            source_snippet: includeExcerpt ? note.source_snippet : '',
          })
      setSavedId(row.id)
      setTitle(row.title)
      setEditing(false)
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <section className="panel result" tabIndex={-1} ref={panel} aria-labelledby={headingId}>
        <div className="panel-title">
          <h2 id={headingId} className="workspace-heading">
            <FileCheck2 />
            {reopened
              ? 'Saved Summary'
              : note.original_content
                ? 'Revision draft'
                : 'Generated Summary'}
          </h2>
          <CopyButton text={note.content} />
        </div>
        <div className="result-columns">
          <Prose note={note} />
          <Analytics note={note} />
        </div>
        <aside className="fact-notice">
          <ShieldAlert size={19} aria-hidden="true" />
          <div>
            <h3>AI Limitations &amp; Factuality Notice</h3>
            <p>
              AI can miss details or misstate facts. Check names, numbers, and claims against your
              source notes before studying or citing them.
            </p>
          </div>
        </aside>
        {note.duration_ms != null && (
          <p className="save-privacy">
            Generation request · {note.duration_ms.toLocaleString()} ms
          </p>
        )}
        {note.original_content && (
          <details className="source-details">
            <summary>Original generated summary</summary>
            <p className="whitespace-pre-wrap">{note.original_content}</p>
          </details>
        )}
        <details className="source-details">
          <summary>Personal notes</summary>
          <textarea
            className="note-input"
            aria-label="Personal notes"
            maxLength={10000}
            value={saved && !editing ? (saved.personal_notes ?? '') : annotation}
            readOnly={Boolean(saved && !editing)}
            onChange={(e) => setAnnotation(e.target.value)}
          />
          <p>Saved with the summary. Excluded from document exports.</p>
          {saved && !editing && (
            <button
              className="workspace-action"
              onClick={() => {
                setTitle(saved.title)
                setAnnotation(saved.personal_notes ?? '')
                setEditing(true)
              }}
            >
              Edit personal notes
            </button>
          )}
        </details>
        <form className="save-row" onSubmit={save}>
          <label>
            Summary title
            <input
              className="note-input mt-2"
              value={saved && !editing ? saved.title : title}
              required
              maxLength={200}
              readOnly={Boolean(saved && !editing)}
              disabled={pending}
              placeholder="Enter a title"
              onChange={(event) => {
                setTitle(event.target.value)
                setError('')
              }}
            />
          </label>
          {saved && !editing ? (
            <>
              {!reopened && (
                <button type="button" className="primary-button saved" disabled>
                  <Check />
                  Saved to history
                </button>
              )}
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setTitle(saved.title)
                  setAnnotation(saved.personal_notes ?? '')
                  setEditing(true)
                }}
              >
                <PencilLine />
                Rename
              </button>
            </>
          ) : (
            <>
              <button type="submit" className="primary-button" disabled={pending}>
                {pending ? <LoaderCircle className="animate-spin" /> : <BookmarkPlus />}
                {editing
                  ? annotation !== (saved?.personal_notes ?? '')
                    ? 'Save changes'
                    : 'Save title'
                  : 'Save Summary'}
              </button>
              {editing && (
                <button
                  type="button"
                  className="workspace-action"
                  disabled={pending}
                  onClick={() => {
                    setEditing(false)
                    setError('')
                  }}
                >
                  Cancel
                </button>
              )}
            </>
          )}
        </form>
        {!saved && (
          <p className="save-privacy">
            {includeExcerpt
              ? 'Saving includes up to 500 source characters. Change this in Settings.'
              : 'Saving without a separate source excerpt.'}
          </p>
        )}
        <span className="sr-only" aria-live="polite">
          {saved && !editing && 'Saved as ' + saved.title}
        </span>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="result-actions">
          <button className="secondary-button" onClick={() => setTool('study')}>
            <SquareStack />
            Study flashcards
          </button>
          {(source || note.source_snippet) && (
            <button className="workspace-action" onClick={() => setTool('compare')}>
              <Columns2 />
              Compare with source
            </button>
          )}
          <Exports note={currentNote} id={id} history={history} />
        </div>
      </section>
      <section className="panel insights" aria-labelledby={insightsId}>
        <h2 id={insightsId} className="workspace-heading">
          <BookOpen />
          Key Terms &amp; Important Points
        </h2>
        <div className="insight-columns">
          <div>
            <h3>Key Terms</h3>
            <dl>
              {note.key_terms.map(({ term, definition }, index) => (
                <div key={index}>
                  <dt dir="auto">{term}</dt>
                  <dd dir="auto">{definition}</dd>
                </div>
              ))}
            </dl>
            {!note.key_terms.length && <p>No terms with enough context to define.</p>}
          </div>
          <div>
            <h3>Important Points</h3>
            {!note.key_takeaways.length && <p>No takeaways recorded for this note.</p>}
            <ol>
              {note.key_takeaways.map((point, index) => (
                <li key={index} dir="auto">
                  {point}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
      {tool === 'compare' && (
        <Modal title="Compare with source" close={() => setTool(undefined)}>
          <div className="compare">
            <section>
              <h3>{source ? 'Full source' : 'Source snippet · up to 500 characters'}</h3>
              <div tabIndex={0} className="reader ruled" dir="auto">
                {source || note.source_snippet}
              </div>
            </section>
            <section>
              <h3>Summary</h3>
              <div tabIndex={0}>
                <Prose note={note} />
              </div>
            </section>
          </div>
        </Modal>
      )}
      {tool === 'study' && (
        <Suspense fallback={<p role="status">Loading flashcards…</p>}>
          <Flashcards note={currentNote} close={() => setTool(undefined)} />
        </Suspense>
      )}
    </>
  )
}
