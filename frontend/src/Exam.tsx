import { useEffect, useRef, useState } from 'react'
import { CalendarDays, GraduationCap } from 'lucide-react'
import { api } from './api'
import { useRows, type Book, type Source } from './Notebooks'
import type { History } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'
import { Citation, type Quote } from './Repair'
import { useReadingSpeed } from './Settings'
import CopyButton from './CopyButton'
import Learning, { Evidence, type Assessment } from './Learning'
import './exam.css'

type Role = 'ignore' | 'lecture' | 'outline' | 'past'
type Topic = {
  topic: string
  chapter: string
  score: number
  assessment: Assessment | null
  source: Quote | null
  summary: boolean | null
  papers: number
  occurrences: number
  marks: number | null
  history: {
    kind: string
    filename: string
    locator: string
    question: string
    marks: number | null
  }[]
  question: string | null
}
type Setup = {
  lectures: number[]
  papers: number[]
  outlines: number[]
  topics: string[]
  summary_id: number | null
  minutes: number
  days: number
  deadline: string | null
}
type Report = {
  topics: Topic[]
  schedule: { day: number; topics: string[]; minutes: number }[]
  revision: { items: Quote[]; words: number }
  preview: TextPreview
}

export default function Exam({ history, openBooks }: { history: History; openBooks: () => void }) {
  const books = useRows<Book>('/notebooks', history)
  const [choice, setChoice] = useState<number>()
  const options = books.rows?.filter((book) => book.count > 0)
  const book = choice ?? options?.[0]?.id
  return (
    <section className="exam">
      <div className="heading-row">
        <h1 className="page-title">
          Exam Intelligence<span>.</span>
        </h1>
        {book && (
          <select
            aria-label="Exam notebook"
            value={book}
            onChange={(event) => setChoice(Number(event.target.value))}
          >
            {options?.map((item) => (
              <option value={item.id} key={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {books.status}
      {options?.length === 0 && (
        <div className="book-empty">
          <GraduationCap size={42} className="mx-auto" />
          <h2>Plan from your course material</h2>
          <p>Add a lecture to a notebook. Include an outline and past papers if you have them.</p>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {book && <Planner key={book} book={book} history={history} openBooks={openBooks} />}
    </section>
  )
}

function Planner({
  book,
  history,
  openBooks,
}: {
  book: number
  history: History
  openBooks: () => void
}) {
  const path = '/notebooks/' + book
  const files = useRows<Source>(path + '/sources', history)
  const speed = useReadingSpeed()
  const [roles, setRoles] = useState<Record<number, Role>>({})
  const [outline, setOutline] = useState('')
  const [minutes, setMinutes] = useState(30)
  const [days, setDays] = useState(1)
  const [date, setDate] = useState('')
  const [summary, setSummary] = useState('')
  const [taking, setTaking] = useState(false)
  const [report, setReport] = useState<Report>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [saved, setSaved] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [status, setStatus] = useState('')
  const current = useRef<AbortController | null>(null)
  useEffect(() => {
    const control = new AbortController()
    current.current = control
    api<Setup | null>(path + '/exam', { signal: control.signal })
      .then((data) => {
        if (control.signal.aborted || !data) return
        const next: Record<number, Role> = {}
        for (const id of data.lectures) next[id] = 'lecture'
        for (const id of data.outlines) next[id] = 'outline'
        for (const id of data.papers) next[id] = 'past'
        setRoles(next)
        setOutline(data.topics.join('\n'))
        setMinutes(data.minutes)
        setDays(data.days)
        setDate(data.deadline ?? '')
        setSummary(String(data.summary_id ?? ''))
        setSaved(true)
        setStatus('Saved setup restored. Rebuild to check the current evidence.')
      })
      .catch((err) => {
        if (!control.signal.aborted) setError(history.handleError(err))
      })
      .finally(() => {
        if (current.current === control) setBusy(false)
      })
    return () => current.current?.abort()
  }, [path, history.handleError])
  const byRole = (role: Role) =>
    (files.rows ?? []).filter((f) => roles[f.id] === role).map((f) => f.id)
  const lectures = byRole('lecture')
  const papers = byRole('past')
  const topics = outline
    .split('\n')
    .map((t) => t.trim())
    .filter(Boolean)
  const today = new Date().toLocaleDateString('sv-SE')
  const remaining = date ? Math.round((Date.parse(date) - Date.parse(today)) / 86400000) : null

  const plan = {
    lectures,
    papers,
    outlines: byRole('outline'),
    topics,
    summary_id: summary ? Number(summary) : null,
    minutes,
    speed,
    days,
    deadline: date || null,
  }

  function clear() {
    setConfirm(false)
    setStatus('')
    setError('')
    setReport(undefined)
  }
  async function run(action: 'load' | 'plan' | 'save' | 'remove') {
    if (action === 'load' || action === 'plan') clear()
    setError('')
    setStatus('')
    setConfirm(false)
    const control = new AbortController()
    current.current = control
    setBusy(true)
    try {
      const body = JSON.stringify(plan)
      if (action === 'remove' || action === 'save') {
        await api(path + '/exam', {
          method: action === 'remove' ? 'DELETE' : 'PUT',
          signal: control.signal,
          body: action === 'save' ? body : undefined,
        })
        if (control.signal.aborted) return
        setSaved(action === 'save')
        setStatus(
          action === 'save'
            ? 'Exam setup saved on this device.'
            : 'Saved setup deleted. The current draft stays open.',
        )
      } else if (action === 'load') {
        const additions: string[] = []
        for (const id of byRole('outline')) {
          additions.push(
            ...(await api<string[]>(path + '/sources/' + id + '/outline', {
              signal: control.signal,
            })),
          )
        }
        if (control.signal.aborted) return
        const updated = [...new Set([...topics, ...additions])]
        setOutline(updated.join('\n'))
        setStatus(
          additions.length
            ? 'Outline imported. Check the topic names before analysing.'
            : 'No short headings found. Enter topics manually.',
        )
      } else {
        const data = await api<Report>(path + '/exam', {
          method: 'POST',
          signal: control.signal,
          body,
        })
        if (!control.signal.aborted) setReport(data)
      }
    } catch (err) {
      if (!control.signal.aborted) setError(history.handleError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div hidden={taking}>
        <div className="panel exam-sheet">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run('plan')
            }}
          >
            <fieldset disabled={busy} onChange={clear}>
              <div className="exam-grid">
                <section>
                  <div className="panel-title">
                    <h2 className="workspace-heading">Course material</h2>
                    <button type="button" className="workspace-action" onClick={openBooks}>
                      Manage files
                    </button>
                  </div>
                  <p>
                    Keep past papers separate from lecture evidence. Use course notes for slides,
                    assignments or marking schemes.
                  </p>
                  {files.status}
                  <div className="exam-files">
                    {files.rows?.map((f) => (
                      <label key={f.id}>
                        <span>{f.filename}</span>
                        <select
                          aria-label={'Role for ' + f.filename}
                          value={roles[f.id] ?? 'ignore'}
                          onChange={(e) => setRoles({ ...roles, [f.id]: e.target.value as Role })}
                        >
                          <option value="ignore">Exclude</option>
                          <option value="lecture">Course notes</option>
                          <option value="outline">Outline</option>
                          <option value="past">Past paper</option>
                        </select>
                      </label>
                    ))}
                  </div>
                  <label>
                    Compare a saved summary
                    <select value={summary} onChange={(e) => setSummary(e.target.value)}>
                      <option value="">Skip comparison</option>
                      {history.notes?.map((note) => (
                        <option key={note.id} value={note.id}>
                          {note.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </section>
                <section>
                  <h2 className="workspace-heading">Syllabus topics</h2>
                  <p>
                    Up to 40 lines. Use Chapter &gt; Topic to group concepts. Start a priority topic
                    with * to increase its syllabus weight.
                  </p>
                  <textarea
                    aria-label="Syllabus topics"
                    required
                    rows={6}
                    maxLength={4200}
                    value={outline}
                    onChange={(e) => setOutline(e.target.value)}
                    placeholder={'Regression\n* Classification\nDecision trees'}
                  />
                  {byRole('outline').length > 0 && (
                    <button type="button" className="workspace-action" onClick={() => run('load')}>
                      Import outline topics
                    </button>
                  )}
                  {topics.length > 40 && (
                    <p role="alert" className="error">
                      Reduce the outline to 40 topics.
                    </p>
                  )}
                  {status && <p role="status">{status}</p>}
                </section>
              </div>
              <div className="exam-controls">
                <label>
                  Study minutes
                  <input
                    type="number"
                    required
                    min={1}
                    max={480}
                    value={minutes || ''}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                  />
                </label>
                <div className="exam-presets" aria-label="Study presets" role="group">
                  {[15, 30, 60, 120].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={minutes === n}
                      onClick={() => {
                        clear()
                        setMinutes(n)
                      }}
                    >
                      {n} min
                    </button>
                  ))}
                </div>
                <label>
                  Study days
                  <input
                    type="number"
                    required
                    min={1}
                    max={30}
                    value={days || ''}
                    onChange={(e) => setDays(Number(e.target.value))}
                  />
                </label>
                <label>
                  Exam date
                  <input
                    type="date"
                    value={date}
                    min={today}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
              </div>
              {remaining !== null && (
                <p className="exam-date">
                  <CalendarDays size={16} />
                  {remaining === 0
                    ? 'Exam today'
                    : remaining < 0
                      ? 'Exam date has passed'
                      : remaining + ' days until the exam'}
                </p>
              )}
              <button
                className="primary-button"
                disabled={!lectures.length || !topics.length || topics.length > 40}
              >
                Build revision plan
              </button>
              {report && (
                <button type="button" className="workspace-action ml-4" onClick={() => run('save')}>
                  {saved ? 'Update saved setup' : 'Save setup locally'}
                </button>
              )}
              {saved && (
                <button
                  type="button"
                  className="workspace-action ml-4"
                  onClick={() => (confirm ? run('remove') : setConfirm(true))}
                >
                  {confirm ? 'Confirm deletion' : 'Delete saved setup'}
                </button>
              )}
              <p>
                Saving keeps the topics, schedule settings and file selections in this notebook.
                Changing linked sources clears the saved setup.
              </p>
              {!lectures.length && <p>Select at least one file as course notes.</p>}
            </fieldset>
          </form>
          {busy && (
            <p role="status">
              Checking the selected sources…{' '}
              <button className="text-link" onClick={() => current.current?.abort()}>
                Cancel
              </button>
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </div>
      <Learning
        history={history}
        path={path + '/learn'}
        plan={report ? plan : null}
        topics={report?.topics ?? []}
        setTaking={setTaking}
        refresh={() => {
          if (report) void run('plan')
        }}
      />
      {report && !taking && <Results report={report} papers={papers.length} />}
    </>
  )
}

function Results({ report, papers }: { report: Report; papers: number }) {
  const { topics, preview, revision } = report
  const count = topics.filter((t) => t.source).length
  const practice = topics.filter((t) => t.question && t.source)
  return (
    <section className="panel exam-sheet" aria-label="Revision plan">
      <div className="panel-title">
        <h2 className="workspace-heading">Syllabus coverage</h2>
        <strong role="status">
          {count} of {topics.length} topics supported
        </strong>
      </div>
      <progress max={topics.length} value={count} aria-label="Lecture coverage" />
      <p>
        Priority considers syllabus importance, missing coverage, assessed weakness and historical
        frequency. A mention in a summary is not evidence of mastery. Past papers cannot predict
        future questions or grades. Counts include matching lines, even when the question type is
        unclear. Only unambiguous whole marks are assigned.
      </p>
      <p className="lg:hidden">Scroll the table sideways to see assessments and past papers.</p>
      <div className="coverage" tabIndex={0} role="region" aria-label="Topic evidence">
        <table>
          <thead>
            <tr>
              <th>Topic</th>
              <th>Course notes</th>
              <th>Summary</th>
              <th>Assessment</th>
              <th>Past papers</th>
              <th>Priority</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((t) => (
              <tr key={t.topic}>
                <td>
                  <strong>{t.topic}</strong>
                  {t.chapter && <p>{t.chapter}</p>}
                </td>
                <td>
                  {t.source ? (
                    <Citation item={t.source} preview={preview} />
                  ) : (
                    <span className="exam-missing">Missing evidence</span>
                  )}
                </td>
                <td>{t.summary === null ? 'Unselected' : t.summary ? 'Mentioned' : 'Absent'}</td>
                <td>
                  <Evidence item={t.assessment} />
                </td>
                <td>
                  {papers ? (
                    <details>
                      <summary>
                        {t.papers} of {papers}
                      </summary>
                      <p>
                        {t.occurrences} matching lines ·{' '}
                        {t.marks === null ? 'Marks unavailable' : t.marks + ' explicit marks'}
                      </p>
                      {t.history.map((h, i) => (
                        <p key={i}>
                          {h.kind} · {h.question}
                          <br />
                          {h.filename} · {h.locator}
                        </p>
                      ))}
                    </details>
                  ) : (
                    'No papers'
                  )}
                </td>
                <td>{t.score.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="exam-grid exam-plan">
        <section>
          <h2 className="workspace-heading">Study schedule</h2>
          {report.schedule.map((s) => (
            <div key={s.day}>
              <p className="eyebrow">
                Day {s.day} · {s.minutes} min
              </p>
              <ul>
                {s.topics.map((topic) => {
                  const row = topics.find((t) => t.topic === topic)!
                  return (
                    <li key={topic}>
                      {row.chapter && row.chapter + ' · '}
                      {row.source ? 'Review' : 'Find material on'} {topic}
                      {row.source && row.source.section !== 'Opening' && ' · ' + row.source.section}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
        <section>
          <h2 className="workspace-heading">Practice questions</h2>
          {!practice.length && (
            <p>No suitable sentences. Add definitions to the course material.</p>
          )}
          {practice.map((t) => (
            <div key={t.topic}>
              <p>{t.question}</p>
              <details>
                <summary>Check answer</summary>
                <strong>{t.topic}</strong>
                <p>{t.source!.quote}</p>
                <Citation item={t.source!} preview={preview} />
              </details>
            </div>
          ))}
        </section>
      </div>
      <details className="exam-revision">
        <summary>Adaptive revision notes · {revision.words} words</summary>
        <p>
          Uses up to 70% of study time for reading, capped at 10,000 words. Check the original
          wording at each reference.
        </p>
        {!revision.items.length && <p>No complete sentences fit this budget.</p>}
        {revision.items.map((item, i) => (
          <p key={i}>
            {item.quote} <Citation item={item} preview={preview} />
          </p>
        ))}
        {revision.items.length > 0 && (
          <CopyButton text={revision.items.map((i) => i.quote).join('\n')} />
        )}
      </details>
    </section>
  )
}
