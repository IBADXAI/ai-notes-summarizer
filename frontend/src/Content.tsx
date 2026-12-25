import { useEffect, useRef, useState } from 'react'
import { Presentation, Download, Trash2, Headphones } from 'lucide-react'
import { api, request } from './api'
import { type Book, type Source, useRows } from './Notebooks'
import type { History } from './useSavedNotes'
import './exam.css'
import './content.css'

const kinds = {
  slides: 'Presentation',
  guide: 'Study guide',
  lecture: 'Lecture notes',
  revision: 'Revision sheet',
  glossary: 'Glossary',
  faq: 'Frequently asked questions',
  comparison: 'Comparison table',
  practice: 'Practice exam',
  answers: 'Answer key',
  cards: 'Flashcards',
  report: 'Structured report',
  diagram: 'Educational diagram',
  schedule: 'Study schedule',
  concepts: 'Concept summaries',
}
type Kind = keyof typeof kinds
type Plan = { ids: number[]; kind: Kind; count: number; minutes: number }
type Version = { id: number; kind: Kind; title: string; version: number }
type Row = {
  heading: string
  body: string
  notes: string
  ref: string
  quote: string
  chart: [string, number][] | null
  edited?: boolean
}
type Draft = { checksum: string; sections: Row[] }
type Paper = Draft & {
  plan: Plan
  title: string
  student: string
  course: string
  branding: boolean
  theme: string
  parent: number | null
}
type Props = {
  history: History
  openBooks: () => void
  openAudio: () => void
  dirty: boolean
  setDirty: (value: boolean) => void
}

function discard(dirty: boolean) {
  return !dirty || window.confirm('Discard this unsaved draft?')
}
export default function Content(props: Props) {
  const { history, dirty, setDirty, openBooks, openAudio } = props
  const books = useRows<Book>('/notebooks', history)
  const options = books.rows?.filter((b) => b.count > 0)
  const [choice, choose] = useState<number>()
  const book = options?.find((b) => b.id === choice) ?? options?.[0]
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  return (
    <section className="exam publishing">
      <div className="heading-row">
        <h1 className="page-title">
          Content Studio<span>.</span>
        </h1>
        {book && (
          <select
            aria-label="Content notebook"
            value={book.id}
            onChange={(e) => {
              if (discard(dirty)) {
                setDirty(false)
                choose(Number(e.target.value))
              }
            }}
          >
            {options?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {books.status}
      {options?.length === 0 && (
        <div className="book-empty">
          <Presentation size={44} className="mx-auto" />
          <h2>Prepare your first draft</h2>
          <p>Add a lecture, reading or dataset to a notebook.</p>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {book && <Workspace key={book.id} {...props} book={book} />}
      <button className="workspace-action" onClick={openAudio}>
        <Headphones size={17} /> Create an audio explanation
      </button>
    </section>
  )
}

function Workspace({ book, history, dirty, setDirty, openBooks }: Props & { book: Book }) {
  const root = '/notebooks/' + book.id
  const path = root + '/content'
  const files = useRows<Source>(root + '/sources', history)
  const versions = useRows<Version>(path, history)
  const [ids, select] = useState<number[]>([])
  const [kind, setKind] = useState<Kind>('slides')
  const [preset, setPreset] = useState('5')
  const [count, setCount] = useState('6')
  const [minutes, setMinutes] = useState('60')
  const [paper, setPaper] = useState<Paper>()
  const [index, jump] = useState(0)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [format, setFormat] = useState('pdf')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const slides = paper?.plan.kind === 'slides'
  const current = paper?.sections[index]
  const formats = [
    ...(slides ? ['pptx'] : paper?.plan.kind === 'diagram' ? ['svg'] : []),
    'pdf',
    'docx',
    'md',
    'txt',
    'csv',
  ]
  function show(data?: Paper) {
    setPaper(data)
    jump(0)
    setFormat(data?.plan.kind === 'slides' ? 'pptx' : data?.plan.kind === 'diagram' ? 'svg' : 'pdf')
    setDirty(false)
  }
  function edit(changes: Partial<Paper>) {
    if (!paper) return
    setPaper({ ...paper, ...changes })
    setDirty(true)
    setNotice('')
  }
  function revise(changes: Partial<Row>) {
    edit({
      sections: paper?.sections.map((r, i) =>
        i === index ? { ...r, ...changes, edited: true } : r,
      ),
    })
  }
  async function run(label: string, task: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(label)
    setNotice('')
    setError('')
    try {
      await task(controller.signal)
    } catch (err) {
      if (controller.signal.aborted) setNotice('Cancelled.')
      else setError(history.handleError(err))
    } finally {
      active.current = null
      setBusy('')
    }
  }
  function create() {
    const plan = {
      ids,
      kind,
      count: kind === 'slides' ? Number(preset === 'custom' ? count : preset) : 5,
      minutes: kind === 'schedule' ? Number(minutes) : 60,
    }
    void run('Preparing draft', async (signal) => {
      const data = await api<Draft>(path + '/draft', {
        method: 'POST',
        body: JSON.stringify(plan),
        signal,
      })
      if (signal.aborted) return
      show({
        ...data,
        plan,
        title: (book.title + ' · ' + kinds[kind]).slice(0, 100),
        student: '',
        course: book.subject.slice(0, 100),
        branding: true,
        theme: 'navy',
        parent: null,
      })
      setNotice('Draft ready. Check the passages and save a version to keep your work.')
    })
  }
  function publish(save: boolean) {
    if (!paper) return
    const body = JSON.stringify({
      ...paper,
      sections: paper.sections.map(({ heading, body, notes }) => ({ heading, body, notes })),
    })
    void run(save ? 'Saving version' : 'Preparing download', async (signal) => {
      const options = { method: 'POST', body, signal }
      if (save) {
        const data = await api<Version>(path + '/save', options)
        if (signal.aborted) return
        setPaper({ ...paper, parent: data.id })
        setDirty(false)
        versions.refresh()
        setNotice('Saved version ' + data.version + '.')
      } else {
        const response = await request(path + '/export/' + format, options)
        const file = await response.blob()
        if (signal.aborted) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(file)
        a.download =
          (paper.title.replace(/[^\p{L}\p{N} ._-]/gu, '_').trim() || 'study') + '.' + format
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        setNotice('Download started.')
      }
    })
  }
  const valid =
    paper?.title.trim() && paper.sections.every((r) => r.body.trim() && r.heading.trim())
  return (
    <>
      {!paper && (
        <form
          className="panel exam-sheet quiz"
          onSubmit={(e) => {
            e.preventDefault()
            create()
          }}
        >
          <fieldset disabled={!!busy}>
            <legend className="panel-title">Start with your sources</legend>
            <p>Select up to eight files. Each section keeps a reference to the original passage.</p>
            {files.status}
            <div className="content-files">
              {files.rows?.map((f) => (
                <label className="quiz-check" key={f.id}>
                  <input
                    type="checkbox"
                    disabled={(!ids.includes(f.id) && ids.length >= 8) || (f.ocr && !f.corrected)}
                    checked={ids.includes(f.id)}
                    onChange={(e) =>
                      select(e.target.checked ? [...ids, f.id] : ids.filter((id) => id !== f.id))
                    }
                  />
                  {f.filename}
                  {f.ocr && !f.corrected ? ' · Review OCR first' : ''}
                </label>
              ))}
            </div>
            <div className="quiz-options">
              <label>
                Material
                <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                  {Object.entries(kinds).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {kind === 'slides' && (
                <>
                  <label>
                    Slide count
                    <select value={preset} onChange={(e) => setPreset(e.target.value)}>
                      {['5', '8', '10', '12', 'custom'].map((n) => (
                        <option key={n} value={n}>
                          {n === 'custom' ? 'Custom' : n === '12' ? 'Detailed · 12' : n}
                        </option>
                      ))}
                    </select>
                  </label>
                  {preset === 'custom' && (
                    <label>
                      Custom count
                      <input
                        type="number"
                        required
                        min={3}
                        max={30}
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              {kind === 'schedule' && (
                <label>
                  Study minutes
                  <input
                    type="number"
                    required
                    min={1}
                    max={480}
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                  />
                </label>
              )}
            </div>
            {kind === 'slides' && (
              <p>
                Includes the cover and references. For a chart, use a two-column CSV with headers
                and 2–8 rows of labels and numbers.
              </p>
            )}
            {(kind === 'practice' || kind === 'answers') && (
              <p>Use the same files in the same order for a matching exam and key.</p>
            )}
            <div className="quiz-actions">
              <button className="primary-button" disabled={!ids.length}>
                Prepare draft
              </button>
              <button type="button" className="text-link" onClick={openBooks}>
                Manage sources
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {paper && (
        <fieldset disabled={!!busy} className="panel exam-sheet quiz">
          <div className="workspace-heading">
            <h2 className="panel-title">{kinds[paper.plan.kind]}</h2>
            <button
              className="text-link"
              onClick={() => {
                if (discard(dirty)) {
                  show()
                  setError('')
                  setNotice('')
                }
              }}
            >
              New draft
            </button>
          </div>
          <div className="quiz-options">
            {(['title', 'student', 'course'] as const).map((k) => (
              <label key={k}>
                {k === 'title' ? 'Title' : k === 'student' ? 'Student' : 'Course'}
                <input
                  type="text"
                  maxLength={100}
                  value={paper[k]}
                  onChange={(e) => edit({ [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Theme
              <select value={paper.theme} onChange={(e) => edit({ theme: e.target.value })}>
                <option value="navy">Midnight</option>
                <option value="forest">Forest</option>
                <option value="ink">Ink</option>
              </select>
            </label>
          </div>
          <label className="quiz-check">
            <input
              type="checkbox"
              checked={paper.branding}
              onChange={(e) => edit({ branding: e.target.checked })}
            />
            Include Nukta branding
          </label>
          <div className="content-layout">
            <div>
              <label>
                {slides ? 'Slide' : 'Section'}
                <select
                  className="w-full"
                  value={index}
                  onChange={(e) => jump(Number(e.target.value))}
                >
                  {slides && <option value={-1}>1 · Cover</option>}
                  {paper.sections.map((s, i) => (
                    <option key={i} value={i}>
                      {i + (slides ? 2 : 1)} · {s.heading}
                    </option>
                  ))}
                  {slides && (
                    <option value={paper.sections.length}>{paper.plan.count} · References</option>
                  )}
                </select>
              </label>
              <Preview paper={paper} index={index} />
            </div>
            <div>
              {current ? (
                <>
                  {' '}
                  {current.chart ? (
                    <p>
                      Chart values come from your CSV. To update them, prepare a draft with a
                      revised file.
                    </p>
                  ) : (
                    <>
                      <label>
                        Heading
                        <input
                          type="text"
                          maxLength={100}
                          value={current.heading}
                          onChange={(e) => revise({ heading: e.target.value })}
                        />
                      </label>
                      <label>
                        Content
                        <textarea
                          rows={5}
                          maxLength={slides ? 340 : 500}
                          value={current.body}
                          onChange={(e) => revise({ body: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                  {slides && (
                    <label>
                      Speaker notes
                      <textarea
                        rows={3}
                        maxLength={1500}
                        value={current.notes}
                        onChange={(e) => revise({ notes: e.target.value })}
                      />
                    </label>
                  )}
                  <details key={index}>
                    <summary>Original passage</summary>
                    <blockquote>{current.quote}</blockquote>
                  </details>
                </>
              ) : (
                <p>
                  {index === -1
                    ? 'Edit the title, student and course above.'
                    : 'References are included automatically from the selected sources.'}
                </p>
              )}
            </div>
          </div>
          <div className="quiz-actions">
            <button className="primary-button" disabled={!valid} onClick={() => publish(true)}>
              Save version
            </button>
            <select
              aria-label="Export format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
            >
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f.toUpperCase()}
                </option>
              ))}
            </select>
            <button className="workspace-action" disabled={!valid} onClick={() => publish(false)}>
              <Download size={17} />
              Download
            </button>
          </div>
          {!valid && <p>Complete the title, headings and content in all sections first.</p>}
          {dirty && <p>Unsaved changes. Check edits against the source before sharing.</p>}
        </fieldset>
      )}
      {busy && (
        <p role="status">
          {busy}…{' '}
          {busy !== 'Saving version' && busy !== 'Deleting version' && (
            <button className="text-link" onClick={() => active.current?.abort()}>
              Cancel
            </button>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <section className="panel exam-sheet">
        <h2 className="panel-title">Saved versions</h2>
        {versions.status}
        {versions.rows?.length === 0 && <p>Versions you save in this notebook will appear here.</p>}
        {versions.rows?.map((v) => (
          <div className="version-entry" key={v.id}>
            <button
              disabled={!!busy}
              className="text-link"
              onClick={() => {
                if (discard(dirty))
                  void run('Opening version', async (signal) => {
                    const data = await api<Paper>(path + '/' + v.id, { signal })
                    if (!signal.aborted) {
                      show(data)
                      window.scrollTo(0, 0)
                    }
                  })
              }}
            >
              {v.title} · v{v.version}
            </button>
            <small>{kinds[v.kind]}</small>
            <button
              aria-label={'Delete ' + v.title + ' version ' + v.version}
              disabled={!!busy}
              className="icon-button"
              onClick={() => {
                if (
                  !window.confirm(
                    'Delete version ' + v.version + ' of ' + v.title + '? This cannot be undone.',
                  )
                )
                  return
                void run('Deleting version', async (signal) => {
                  await api(path + '/' + v.id, { method: 'DELETE', signal })
                  if (signal.aborted) return
                  if (paper?.parent === v.id) {
                    setPaper({ ...paper, parent: null })
                    setDirty(true)
                  }
                  versions.refresh()
                  setNotice('Version deleted.')
                })
              }}
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </section>
    </>
  )
}

function Preview({ paper, index }: { paper: Paper; index: number }) {
  const r = paper.sections[index]
  const values = r?.chart?.map(([, v]) => v) ?? []
  const minimum = Math.min(0, ...values),
    range = Math.max(0, ...values) - minimum || 1
  const slides = paper.plan.kind === 'slides'
  return (
    <div className="paper-preview" data-theme-name={paper.theme} data-cover={index === -1}>
      <div className="paper-rule" />
      {(!slides || index === -1) && (
        <>
          <strong>{paper.title}</strong>
          <small>{[paper.student, paper.course].filter(Boolean).join(' · ')}</small>
        </>
      )}
      {r ? (
        <>
          <strong>{r.heading}</strong>
          {r.chart ? (
            r.chart.map(([key, value], i) => (
              <div className="bar-line" key={i}>
                <span>{key}</span>
                <div>
                  <i
                    style={{
                      left: (100 * (Math.min(0, value) - minimum)) / range + '%',
                      width: (100 * Math.abs(value)) / range + '%',
                    }}
                  />
                </div>
                {value}
              </div>
            ))
          ) : (
            <div>{r.body}</div>
          )}
          <small>
            {r.edited ? 'Edited · ' : ''}
            {r.ref}
          </small>
        </>
      ) : (
        index >= 0 && (
          <>
            <strong>References</strong>
            {paper.sections.map((s, i) => (
              <small key={i}>
                [{i + 1}] {s.ref}
              </small>
            ))}
          </>
        )
      )}
      <footer>
        <b>{paper.branding ? 'NUKTA' : ''}</b>
        {index + (slides ? 2 : 1)} / {paper.sections.length + (slides ? 2 : 0)}
      </footer>
    </div>
  )
}
