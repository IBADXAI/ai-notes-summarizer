import { useEffect, useState } from 'react'
import { Download, ChartSpline } from 'lucide-react'
import { api } from './api'
import type { History } from './useSavedNotes'
import { useReadingSpeed } from './Settings'
import { percent } from './metrics'
import { ActivityChart, type Day } from './InsightCharts'
import './exam.css'
import './insights.css'

type Topic = {
  book_id: number
  key: string
  topic: string
  correct: number
  total: number
  score: number | null
}
type Period = Omit<Day, 'date'> & {
  start: string
  end: string
  days: Day[]
  active_days: number
  known: number
  processed: number | null
  uploaded_words: number
  retained: number | null
  ratios: number
  saved_seconds: number | null
  completed: number
  expired: number
  legacy: number
  topics: Topic[]
  ratings: Record<string, number>
}
type Report = {
  books: Record<string, string>
  subjects: string[]
  documents: number
  cards: number
  learning: number
  due: number
  speed: number
  schedule: { date: string; total: number }[]
  coverage: { book: string; found: number; total: number; limited: boolean }[]
  current: Period
  previous: Period
}
const iso = (date: Date) => date.toISOString().slice(0, 10)
const today = () => iso(new Date())
const weekly = () => ({ start: iso(new Date(Date.now() - 6 * 86400000)), end: today() })
const monthly = () => ({ start: today().slice(0, 8) + '01', end: today() })
const rate = (t: { correct: number; total: number }) =>
  t.total ? percent(t.correct / t.total) : '—'
function stage(t: Topic) {
  return t.score == null
    ? 'More practice needed'
    : t.score < 0.6
      ? 'Needs review'
      : t.score >= 0.8
        ? 'Strong'
        : 'Developing'
}
function duration(seconds: number | null) {
  if (seconds == null) return '—'
  if (seconds > 0 && seconds < 1) return '<1s'
  return (seconds >= 60 ? Math.floor(seconds / 60) + 'm ' : '') + Math.floor(seconds % 60) + 's'
}
function metrics(p: Period) {
  return [
    ['Active days', String(p.active_days)],
    ['Completed quizzes', p.completed === 0 && p.legacy ? '—' : String(p.completed)],
    ['Quiz accuracy', rate({ correct: p.correct, total: p.answers })],
    ['Card reviews', String(p.reviews)],
    ['Saved summaries', String(p.summaries)],
    ['Source words processed', p.processed?.toLocaleString() ?? '—'],
    ['Mean length retained', p.retained == null ? '—' : percent(p.retained)],
    ['Est. reading time saved', duration(p.saved_seconds)],
    ['Documents added', String(p.uploads)],
    ['Words uploaded', p.uploaded_words.toLocaleString()],
    ['Timed out quizzes', String(p.expired)],
    ['Recorded playback', duration(p.listening_ms ? p.listening_ms / 1000 : null)],
  ]
}
function numberOf(value: number, label: string) {
  return value + ' ' + label + (value === 1 ? '' : 's')
}
function details(p: Period) {
  return (
    p.correct +
    ' correct out of ' +
    numberOf(p.answers, 'graded answer') +
    '. ' +
    numberOf(p.legacy, 'older answer') +
    ' without a session ID. Source counts available for ' +
    p.known +
    ' of ' +
    p.summaries +
    ' saved. Recorded ratios available for ' +
    p.ratios +
    '.'
  )
}
const notes = [
  'Dates are inclusive in UTC. Each active day has at least one recorded upload, summary save, quiz answer, card review or playback event. Deleted activity disappears from reports.',
  'Quiz accuracy divides correct answers by graded answers, including answers in timed out quizzes. Completed sessions exclude timed out quizzes. Older answers count toward accuracy only.',
  'Source words add the known input counts for saved summaries. Mean length retained averages their recorded summary-to-source ratios. Reading time saved uses nonnegative word differences and your reading speed. Missing data is shown as a dash.',
  'Subject filters use current notebook membership. Standalone summaries and older summaries without a notebook link appear only under All subjects. Archived notebooks are included.',
  'Topic status uses time-weighted quiz evidence in the selected dates, with a 30-day half-life and one prior success and failure. An estimate needs three answers, two variants and recent weight of 1.5. Below 60% needs review and 80% or higher is strong.',
  'Playback includes only opted-in, unmuted intervals with audio progress. Seeking, playback position and file duration add no time. An absent record says nothing about listening.',
  'Inventory and syllabus show the current state. Cards with positive repetitions are in a successful streak. Due dates use the local calendar. Syllabus counts exact topic phrases in longer lecture passages from saved exam plans.',
]
function snapshot(r: Report) {
  return [
    numberOf(Object.keys(r.books).length, 'notebook'),
    numberOf(r.documents, 'document'),
    numberOf(r.cards, 'flashcard'),
    r.learning + ' with a successful streak',
    r.due + ' due now',
  ]
}
function report(r: Report, subject: string, compare: boolean) {
  const rows = [
    'Nukta · Learning Insights',
    subject || 'Unspecified subject',
    'Reading speed ' + r.speed + ' words/minute',
    'Current inventory',
    ...snapshot(r),
    ...r.schedule.map((s) => s.date + ' · ' + s.total + ' cards due'),
    ...r.coverage.map(
      (s) =>
        s.book +
        ' · ' +
        s.found +
        '/' +
        s.total +
        ' syllabus phrases' +
        (s.limited ? ' (sampled)' : ''),
    ),
  ]
  for (const p of compare ? [r.current, r.previous] : [r.current]) {
    rows.push(
      '',
      p.start + ' to ' + p.end + ' UTC',
      ...metrics(p).map((row) => row.join(' · ')),
      details(p),
    )
    for (const t of p.topics)
      rows.push(
        [r.books[t.book_id], t.topic, t.correct + '/' + t.total, rate(t), stage(t)].join(' · '),
      )
    for (const [key, value] of Object.entries(p.ratings)) rows.push(key + ' · ' + value)
    for (const d of p.days)
      rows.push(
        d.date +
          ' · ' +
          d.uploads +
          ' uploads · ' +
          d.summaries +
          ' summaries · ' +
          d.correct +
          '/' +
          d.answers +
          ' correct · ' +
          d.reviews +
          ' reviews · ' +
          d.listening_ms +
          ' ms playback',
      )
  }
  rows.push('', 'Measurement guide', ...notes)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/plain;charset=utf-8' }))
  a.download = 'nukta-progress-' + r.current.start + '-' + r.current.end + '.txt'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

export default function Insights({ history }: { history: History }) {
  const speed = useReadingSpeed()
  const [period, range] = useState(weekly)
  const [subject, filter] = useState('*')
  const [compare, toggle] = useState(true)
  const [revision, refresh] = useState(0)
  const [data, show] = useState<Report>()
  const [subjects, options] = useState<string[]>([])
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [notice, say] = useState('')
  const [cancel, setCancel] = useState(false)
  useEffect(() => {
    if (cancel) return
    const request = new AbortController()
    fail('')
    show(undefined)
    wait(true)
    const params = new URLSearchParams({ ...period, speed: String(speed) })
    if (subject !== '*') params.set('subject', subject.slice(1))
    api<Report>('/insights?' + params, { signal: request.signal })
      .then((result) => {
        if (request.signal.aborted) return
        show(result)
        options(result.subjects)
      })
      .catch((err) => {
        if (!request.signal.aborted) fail(history.handleError(err))
      })
      .finally(() => {
        if (!request.signal.aborted) wait(false)
      })
    return () => request.abort()
  }, [speed, subject, period, revision, cancel, history.handleError])
  function reset() {
    setCancel(false)
    say('')
    fail('')
    show(undefined)
  }
  function reload() {
    reset()
    refresh((n) => n + 1)
  }
  async function erase() {
    if (
      !window.confirm(
        'Delete all saved playback time in this account across all dates and subjects? Audio and playback positions stay intact.',
      )
    )
      return
    wait(true)
    try {
      await api('/insights/listening', { method: 'DELETE' })
      reload()
      say('Playback history deleted.')
    } catch (err) {
      fail(history.handleError(err))
      wait(false)
    }
  }
  return (
    <section className="exam progress-report">
      <div className="heading-row">
        <h1 className="page-title">
          Learning Insights<span>.</span>
        </h1>
        <button
          className="workspace-action"
          disabled={!data || busy}
          onClick={() => {
            if (data) {
              report(data, subject === '*' ? 'All subjects' : subject.slice(1), compare)
              say('Report download started.')
            }
          }}
        >
          <Download size={17} />
          Download report
        </button>
      </div>
      <div className="panel exam-sheet quiz">
        <div className="trend-top">
          <div className="exam-presets">
            <button
              onClick={() => {
                reset()
                range(weekly())
              }}
            >
              Last 7 days
            </button>
            <button
              onClick={() => {
                reset()
                range(monthly())
              }}
            >
              Month to date
            </button>
          </div>
          <button className="text-link" onClick={reload}>
            Refresh
          </button>
        </div>
        <div className="quiz-options">
          <label>
            Subject
            <select
              value={subject}
              onChange={(e) => {
                reset()
                filter(e.target.value)
              }}
            >
              <option value="*">All subjects</option>
              {subjects.map((s) => (
                <option key={s} value={'=' + s}>
                  {s || 'Unspecified subject'}
                </option>
              ))}
            </select>
          </label>
          {(['start', 'end'] as const).map((k) => (
            <label key={k}>
              {k === 'start' ? 'From' : 'Through'}
              <input
                type="date"
                value={period[k]}
                max={today()}
                onChange={(e) => {
                  reset()
                  range({ ...period, [k]: e.target.value })
                }}
              />
            </label>
          ))}
        </div>
        <label className="quiz-check">
          <input type="checkbox" checked={compare} onChange={(e) => toggle(e.target.checked)} />
          Compare with the previous {data?.current.days.length ?? ''} days
        </label>
        {data && compare && (
          <p>
            {data.previous.start} through {data.previous.end} UTC
          </p>
        )}
      </div>
      {busy && !data && (
        <p role="status">
          Reading local history…{' '}
          <button
            className="text-link"
            onClick={() => {
              setCancel(true)
              wait(false)
            }}
          >
            Cancel
          </button>
        </p>
      )}
      {cancel && (
        <p role="status">
          Loading cancelled.{' '}
          <button className="text-link" onClick={reload}>
            Retry
          </button>
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          <button className="text-link" onClick={reload}>
            Retry
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {data && <Results key={period.start + period.end + subject} data={data} compare={compare} />}
      <details className="panel exam-sheet">
        <summary>How these numbers work</summary>
        <p>Reading speed · {speed} words per minute in Settings.</p>
        {notes.map((n) => (
          <p key={n}>{n}</p>
        ))}
        <button className="text-link" disabled={busy} onClick={erase}>
          Delete all playback history
        </button>
      </details>
    </section>
  )
}

function Results({ data: r, compare }: { data: Report; compare: boolean }) {
  const p = r.current
  const prior = metrics(r.previous)
  const [status, setStatus] = useState('All topics')
  return (
    <>
      {p.active_days === 0 && (
        <div className="panel exam-sheet">
          <ChartSpline size={26} />
          <h2>No activity in these dates</h2>
          <p>Save a summary, review a card or try a different period to see activity here.</p>
        </div>
      )}
      {(p.active_days > 0 || (compare && r.previous.active_days > 0)) && (
        <>
          <dl className="trend-cards">
            {metrics(p).map(([key, value], i) => (
              <div className="panel" key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
                {compare && <dd>Previous · {prior[i][1]}</dd>}
              </div>
            ))}
          </dl>
          <ActivityChart days={p.days} previous={r.previous.days} compare={compare} />
          <section className="panel exam-sheet">
            <div className="trend-top">
              <h2>Assessment performance</h2>
              <select
                aria-label="Topic status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {['All topics', 'Strong', 'Needs review', 'Developing', 'More practice needed'].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </div>
            <p>{details(p)}</p>
            {p.topics
              .filter((t) => status === 'All topics' || stage(t) === status)
              .map((t) => {
                const old = r.previous.topics.find(
                  (o) => o.book_id === t.book_id && o.key === t.key,
                )
                return (
                  <div key={t.book_id + t.key} className="trend-row">
                    <div>
                      <strong>{t.topic}</strong>
                      <small>
                        {r.books[t.book_id]} · {stage(t)}
                      </small>
                    </div>
                    <div>
                      <progress
                        aria-label={t.topic + ' accuracy'}
                        value={t.correct}
                        max={t.total}
                      />
                      <small>
                        {t.correct}/{t.total} · {rate(t)}
                        {compare && ' · Previous ' + (old ? rate(old) : '—')}
                      </small>
                    </div>
                  </div>
                )
              })}
            {!p.topics.some((t) => status === 'All topics' || stage(t) === status) && (
              <p>No matching graded topics.</p>
            )}
          </section>
        </>
      )}
      <div className="exam-grid">
        <section className="panel exam-sheet">
          <h2>Current study library</h2>
          <p>{snapshot(r).join(' · ')}</p>
          <h3>Saved syllabus coverage</h3>
          {r.coverage.length === 0 ? (
            <p>Save an exam setup to check topic mentions.</p>
          ) : (
            r.coverage.map((c, i) => (
              <div key={i}>
                <p>
                  {c.book} · {c.found}/{c.total} topics found
                  {c.limited ? ' in the first 1,000 passages' : ''}
                </p>
                <progress
                  value={c.found}
                  max={c.total}
                  aria-label={c.book + ' syllabus coverage'}
                />
              </div>
            ))
          )}
        </section>
        <section className="panel exam-sheet">
          <h2>Revision history</h2>
          <p>
            {Object.entries(p.ratings)
              .map(([k, n]) => k + ' · ' + n)
              .join(' / ') || 'No card ratings in these dates.'}
          </p>
          <h3>Scheduled reviews</h3>
          <p>{r.due} cards due now</p>
          {r.schedule.map((s) => (
            <div className="trend-row" key={s.date}>
              <span>{s.date}</span>
              <span>{s.total} due</span>
            </div>
          ))}
          {!r.schedule.length && <p>No later reviews scheduled.</p>}
        </section>
      </div>
    </>
  )
}
