import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  BookOpen,
  BookmarkPlus,
  Check,
  Cpu,
  Download,
  Layers,
  LoaderCircle,
  Minimize2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { request } from './api'
import CopyButton from './CopyButton'
import type { History, Note, SavedNote } from './useSavedNotes'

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

export default function SummaryView({
  note,
  history,
}: {
  note: Note | SavedNote
  history: History
}) {
  const panel = useRef<HTMLElement>(null)
  const [title, setTitle] = useState(note.title)
  const [savedId, setSavedId] = useState<number>()
  const [pending, setPending] = useState<Format | 'save'>()
  const [error, setError] = useState('')
  const reopened = 'id' in note
  const id = reopened ? note.id : history.notes?.find((item) => item.id === savedId)?.id
  const headingId = reopened ? 'saved-summary-heading' : 'generated-heading'
  const insightsId = reopened ? 'saved-insights-heading' : 'insights-heading'

  useEffect(() => {
    if (!reopened) panel.current?.scrollIntoView({ block: 'start' })
  }, [reopened])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (pending || id) return
    if (!title.trim()) return setError('Enter a title to save this summary.')
    setError('')
    setPending('save')
    try {
      const saved = await history.save({ ...note, title: title.trim() })
      setSavedId(saved.id)
      setTitle(saved.title)
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setPending(undefined)
    }
  }

  async function exportNote(format: Format) {
    if (pending) return
    setPending(format)
    setError('')
    try {
      await download({ ...note, title: title.trim() || note.title }, id, format)
    } catch (err) {
      setError('Could not export this summary. ' + history.handleError(err))
    } finally {
      setPending(undefined)
    }
  }

  return (
    <>
      <section
        className="workspace-card mt-6 scroll-mt-5 p-5 sm:p-6"
        ref={panel}
        aria-labelledby={headingId}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={headingId} className="workspace-heading">
            <Sparkles aria-hidden="true" /> {reopened ? 'Saved Summary' : 'Generated Summary'}
          </h2>
          <CopyButton text={note.content} />
        </div>
        {note.engine_used && (
          <div className="summary-badges">
            <span>
              <Cpu />
              {note.engine_used === 'ollama' ? 'Local Ollama' : 'Local extractive'}
            </span>
            {note.chunk_count != null && (
              <span>
                <Layers />
                {note.chunk_count} {note.chunk_count === 1 ? 'chunk' : 'chunks'}
              </span>
            )}
            {note.compression_ratio != null && (
              <span title="Summary word count divided by source word count">
                <Minimize2 />
                {(note.compression_ratio * 100).toLocaleString(undefined, {
                  maximumFractionDigits: 1,
                })}
                % of source
              </span>
            )}
          </div>
        )}
        <aside className="fact-notice">
          <ShieldAlert size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h3 className="font-semibold">AI Limitations &amp; Factuality Notice</h3>
            <p>
              AI can miss details or misstate facts. Check names, numbers, and claims against your
              source notes before studying or citing them.
            </p>
          </div>
        </aside>
        <div
          className="mt-5 text-[0.96rem] leading-relaxed wrap-anywhere text-secondary"
          dir="auto"
        >
          {note.style === 'bullet_points' ? (
            <ul className="ms-5 list-disc space-y-2 marker:text-accent">
              {note.content.split('\n').map((line, index) => (
                <li key={index} className="ps-1">
                  {line.replace(/^- /, '')}
                </li>
              ))}
            </ul>
          ) : note.style === 'structured_headings' ? (
            note.content.split('\n\n').map((section, index) => {
              const [heading, ...body] = section.split('\n')
              return (
                <div key={index} className="mt-4">
                  <h3 className="mb-1 font-semibold text-ink">{heading.replace(/^## /, '')}</h3>
                  <p>{body.join(' ')}</p>
                </div>
              )
            })
          ) : (
            <p className="whitespace-pre-wrap">{note.content}</p>
          )}
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-5">
          {!reopened && (
            <form
              onSubmit={save}
              className="flex min-w-0 flex-1 basis-96 flex-wrap items-end gap-3"
            >
              <label className="min-w-0 flex-1 basis-52 text-sm">
                Summary title
                <input
                  className="note-input mt-2"
                  value={title}
                  required
                  maxLength={200}
                  readOnly={Boolean(id)}
                  disabled={Boolean(pending)}
                  placeholder="Enter a title"
                  onChange={(event) => {
                    setTitle(event.target.value)
                    setError('')
                  }}
                />
              </label>
              <button
                type="submit"
                className="primary-button h-11 w-full rounded-[10px] text-sm sm:w-auto"
                disabled={Boolean(id || pending)}
              >
                {id ? (
                  <Check size={17} />
                ) : pending === 'save' ? (
                  <LoaderCircle className="animate-spin" size={17} />
                ) : (
                  <BookmarkPlus size={17} />
                )}
                {id ? 'Saved to history' : 'Save Summary'}
              </button>
            </form>
          )}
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
        </div>
        {error && (
          <p className="error mt-4" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="workspace-card mt-6 p-5 sm:p-6" aria-labelledby={insightsId}>
        <h2 id={insightsId} className="workspace-heading">
          <BookOpen aria-hidden="true" />
          Key Terms &amp; Important Points
        </h2>
        <div className="mt-5 grid gap-7 border-t border-line pt-5 wrap-anywhere md:grid-cols-2">
          <div>
            <h3 className="mb-4 font-semibold">Key Terms</h3>
            <dl className="space-y-4 text-sm leading-relaxed">
              {note.key_terms.map(({ term, definition }) => (
                <div key={term}>
                  <dt className="font-semibold text-accent" dir="auto">
                    {term}
                  </dt>
                  <dd className="text-secondary" dir="auto">
                    {definition}
                  </dd>
                </div>
              ))}
            </dl>
            {!note.key_terms.length && (
              <p className="text-sm text-muted">No terms with enough context to define.</p>
            )}
          </div>
          <div className="border-line md:border-l md:pl-7">
            <h3 className="mb-4 font-semibold">Important Points</h3>
            {!note.key_takeaways.length && (
              <p className="text-sm text-muted">No takeaways recorded for this note.</p>
            )}
            <ol className="space-y-4 text-sm leading-relaxed text-secondary">
              {note.key_takeaways.map((point, index) => (
                <li className="flex items-start gap-3" key={index}>
                  <span
                    aria-hidden="true"
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-bold text-accent"
                  >
                    {index + 1}
                  </span>
                  <span dir="auto">{point}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  )
}
