import { useState, useEffect, useRef, useEffectEvent } from 'react'
import { api } from './api'
import type { History } from './useSavedNotes'
import { percent } from './metrics'

export type Assessment = {
  topic: string
  total: number
  correct: number
  score: number | null
  seconds: number
  advice: string
  variants: number
}
type Question = {
  token: string
  index: number
  total: number
  remaining: number | null
  delayed: boolean
  prompt: string
  options: string[]
  kind: string
}
type Feedback = {
  topic: string
  expected: string
  correct: boolean
  prompt: string
  label: string
  quote: string
  seconds: number
  confidence: number | null
  submitted: number
  difficulty: number
  alternatives?: { term: string; quote: string; label: string }[]
}
type Profile = { topics: Assessment[]; recent: Feedback[]; active: Question | null }
type Result = {
  active: Question | null
  feedback?: Feedback
  results?: Feedback[]
  expired?: boolean
  total: number
}
type Props = {
  path: string
  plan: object | null
  history: History
  topics: { topic: string; chapter: string }[]
  setTaking: (active: boolean) => void
  refresh: () => void
  practice?: number[]
}
type Action = 'start' | 'answer' | 'finish' | 'cancel' | 'reset' | 'reload'

export function Evidence({ item }: { item: Assessment | null }) {
  if (!item) return <>Unassessed</>
  return (
    <>
      {item.correct}/{item.total} correct
      <br />
      {item.score === null ? 'Limited evidence' : percent(item.score) + ' estimate'}
    </>
  )
}

function Explanation({ item }: { item: Feedback }) {
  return (
    <div className="quiz-explanation">
      <strong>
        {item.correct ? 'Correct' : 'Incorrect'} · {item.topic}
      </strong>
      <p>{item.prompt}</p>
      <strong>Answer · {item.expected}</strong>
      <blockquote>
        {item.quote}
        <br />
        <small>{item.label}</small>
      </blockquote>
      {item.alternatives?.map((a) => (
        <p key={a.term}>
          “{a.term}” does not fill this gap in the original sentence. Its source reads “{a.quote}” (
          {a.label}).
        </p>
      ))}
      <p>
        Difficulty {item.difficulty}/3 · {item.seconds}s elapsed · Confidence{' '}
        {item.confidence ? item.confidence + '/5' : 'unrated'}
      </p>
    </div>
  )
}

const kinds = [
  ['mixed', 'Adaptive mix'],
  ['choice', 'Multiple choice'],
  ['boolean', 'True or false'],
  ['short', 'Short answer'],
  ['concept', 'Identify a concept'],
  ['scenario', 'Source scenario'],
  ['number', 'Explicit number'],
]

export default function Learning({
  path,
  history,
  plan,
  topics,
  setTaking,
  refresh,
  practice,
}: Props) {
  const [profile, setProfile] = useState<Profile>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState<Result>()
  const [confirm, setConfirm] = useState<'reset' | 'cancel'>()
  const [seconds, setSeconds] = useState<number>()
  const [notice, setNotice] = useState('')
  const [answer, setAnswer] = useState('')
  const [confidence, setConfidence] = useState('')
  const [timed, setTimed] = useState(false)
  const [consent, setConsent] = useState(false)
  const current = useRef<AbortController | null>(null)
  const area = useRef<HTMLElement>(null)
  const q = profile?.active
  const chapters = Array.from(new Set(topics.map((t) => t.chapter).filter(Boolean)))
  const [scope, setScope] = useState('')
  const [kind, setKind] = useState('mixed')
  useEffect(() => {
    if (!plan) {
      setScope('')
      setConsent(false)
    }
  }, [plan])

  useEffect(() => {
    const control = new AbortController()
    current.current = control
    api<Profile>(path, { signal: control.signal })
      .then((data) => {
        if (control.signal.aborted) return
        setProfile(data)
        setTaking(!!data.active)
      })
      .catch((err) => {
        if (!control.signal.aborted) setError(history.handleError(err))
      })
      .finally(() => {
        if (!control.signal.aborted) setBusy(false)
      })
    return () => current.current?.abort()
  }, [path, history.handleError, setTaking])

  const timeout = useEffectEvent(() => {
    if (!busy && !error) void act('finish')
  })
  useEffect(() => {
    if (q?.remaining == null) {
      setSeconds(undefined)
      return
    }
    const end = Date.now() + 1000 * q.remaining
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setSeconds(left)
      if (left === 0) timeout()
    }
    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [q])

  async function act(action: Action, form?: FormData) {
    if (busy) return
    const control = new AbortController()
    current.current = control
    const signal = control.signal
    setError('')
    setNotice('')
    setBusy(true)
    setConfirm(undefined)
    const step = { token: q?.token, index: q?.index }
    try {
      const body =
        action === 'answer'
          ? { ...step, answer, confidence: confidence ? Number(confidence) : null }
          : step
      let result: Result | undefined
      if (action === 'start' && form) {
        const config = {
          plan,
          kind,
          limit: Number(form.get('limit')),
          delayed: form.get('mode') === 'delayed',
          seconds: timed ? Number(form.get('minutes')) * 60 : null,
          retry: scope === 'retry',
          topic: scope.startsWith('t:') ? scope.slice(2) : '',
          chapter: scope.startsWith('c:') ? scope.slice(2) : '',
          retain: consent,
        }
        const active = await api<Question>(path + (practice ? '/practice' : '/start'), {
          method: 'POST',
          signal,
          body: JSON.stringify(practice ? { ids: practice, retain: consent, limit: 5 } : config),
        })
        result = { active, total: active.total }
      } else if (action === 'reset') {
        await api(path, { method: 'DELETE', signal })
      } else if (action !== 'reload') {
        result = await api<Result | undefined>(path + '/' + action, {
          method: 'POST',
          signal,
          body: JSON.stringify(body),
        })
      }
      if (signal.aborted) return
      setSummary(result)
      setConfidence('')
      setAnswer('')
      setConsent(false)
      if (result?.active && profile) {
        setProfile({ ...profile, active: result.active })
        setTaking(true)
      } else {
        const next = await api<Profile>(path, { signal })
        if (signal.aborted) return
        setProfile(next)
        setTaking(!!next.active)
        if (action === 'cancel') setNotice('Quiz discarded. No new attempts were recorded.')
        if (action === 'reset') {
          setScope('')
          setNotice('Quiz history cleared for this notebook.')
        }
        if (!next.active && action !== 'cancel') refresh()
      }
      window.requestAnimationFrame(() => area.current?.focus())
    } catch (err) {
      if (!signal.aborted) setError(history.handleError(err))
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  if (
    !practice &&
    !plan &&
    !busy &&
    !error &&
    !notice &&
    !q &&
    !profile?.recent.length &&
    !summary?.results
  )
    return null

  return (
    <section
      ref={area}
      tabIndex={-1}
      className="panel exam-sheet quiz"
      aria-label={practice ? 'Practice quiz' : 'Mock examination'}
    >
      <h2 className="workspace-heading">
        {practice
          ? 'Practice quiz'
          : q
            ? 'Mock examination'
            : plan
              ? 'Test your knowledge'
              : 'Learning history'}
      </h2>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          <button disabled={busy} className="text-link" onClick={() => act('reload')}>
            Reload session
          </button>
        </p>
      )}
      {busy && <p role="status">Checking the local quiz…</p>}
      {notice && <p role="status">{notice}</p>}
      {summary?.feedback && (
        <div role="status">
          <Explanation item={summary.feedback} />
        </div>
      )}
      {summary?.results && (
        <section>
          <h3 role="status">
            {summary.expired ? 'Time is up' : 'Session complete'} ·{' '}
            {summary.results.filter((a) => a.correct).length} correct from {summary.results.length}{' '}
            attempts
          </h3>
          <p>
            {summary.total - summary.results.length} unanswered. Skipped questions have no effect on
            your learning profile.
          </p>
          {summary.results.map((item, i) => (
            <details key={i} open={summary.results!.length === 1}>
              <summary>
                {item.topic} · {item.correct ? 'Correct' : 'Incorrect'}
              </summary>
              <Explanation item={item} />
            </details>
          ))}
          <button className="workspace-action" onClick={() => setSummary(undefined)}>
            Close results
          </button>
        </section>
      )}
      {q ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void act('answer')
          }}
        >
          <fieldset disabled={busy}>
            <div className="panel-title">
              <strong>
                Question {q.index + 1} of {q.total}
              </strong>
              {seconds != null && (
                <span role="timer">
                  {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} remaining
                </span>
              )}
            </div>
            <progress value={q.index} max={q.total} aria-label="Answered questions" />
            <p>
              {q.delayed ? 'Feedback at the end' : 'Immediate feedback'} · Match the wording in your
              source. Elapsed time includes breaks.
            </p>
            <h3 className="whitespace-pre-line">{q.prompt}</h3>
            {q.options.length ? (
              q.options.map((option) => (
                <label className="quiz-check" key={option}>
                  <input
                    type="radio"
                    name="answer"
                    required
                    checked={answer === option}
                    onChange={() => setAnswer(option)}
                  />
                  {option}
                </label>
              ))
            ) : (
              <label>
                Your answer
                <input
                  type="text"
                  required
                  maxLength={250}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                />
              </label>
            )}
            {!practice && (
              <label>
                Confidence
                <select value={confidence} onChange={(e) => setConfidence(e.target.value)}>
                  <option value="">Unrated</option>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <option key={i} value={i}>
                      {i} / 5
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="quiz-actions">
              <button className="primary-button" disabled={!answer.trim() || seconds === 0}>
                Submit answer
              </button>
              <button type="button" className="workspace-action" onClick={() => act('finish')}>
                Finish now
              </button>
              <button
                type="button"
                className="workspace-action"
                onClick={() => (confirm === 'cancel' ? act('cancel') : setConfirm('cancel'))}
              >
                {confirm === 'cancel' ? 'Discard all responses' : 'Cancel quiz'}
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          {(plan || practice) && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void act('start', new FormData(e.currentTarget))
              }}
            >
              <fieldset disabled={busy}>
                {practice ? (
                  <p>
                    Choose the missing term from your selected source. Read the supporting passage
                    after the quiz.
                  </p>
                ) : (
                  <>
                    <p>
                      One question per eligible topic, using reviewed source sentences. The adaptive
                      mix favours new questions and adjusts difficulty after each completed session.
                    </p>
                    <div className="quiz-options">
                      <label>
                        Question type
                        <select value={kind} onChange={(e) => setKind(e.target.value)}>
                          {kinds.map(([value, name]) => (
                            <option key={value} value={value}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Test scope
                        <select value={scope} onChange={(e) => setScope(e.target.value)}>
                          <option value="">All supported topics</option>
                          <option value="retry">Recent errors or weak topics</option>
                          {chapters.map((c) => (
                            <option key={c} value={'c:' + c}>
                              Chapter · {c}
                            </option>
                          ))}
                          {topics.map((t) => (
                            <option key={t.topic} value={'t:' + t.topic}>
                              Topic · {t.topic}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Feedback
                        <select name="mode">
                          <option value="delayed">At the end</option>
                          <option value="instant">After each answer</option>
                        </select>
                      </label>
                      <label>
                        Question limit
                        <input
                          name="limit"
                          defaultValue={10}
                          min={1}
                          max={40}
                          type="number"
                          required
                        />
                      </label>
                      <label className="quiz-check">
                        <input
                          type="checkbox"
                          checked={timed}
                          onChange={(e) => setTimed(e.target.checked)}
                        />
                        Timed exam
                      </label>
                      {timed && (
                        <label>
                          Time limit in minutes
                          <input
                            name="minutes"
                            type="number"
                            defaultValue={15}
                            min={1}
                            max={240}
                            required
                          />
                        </label>
                      )}
                    </div>
                  </>
                )}
                <label className="quiz-check">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  Save this quiz and its results in my notebook for resuming and revision. Typed
                  answers are discarded after grading.
                </label>
                <button className="primary-button" disabled={!consent || practice?.length === 0}>
                  {practice ? 'Generate MCQ quiz' : 'Start mock exam'}
                </button>
              </fieldset>
            </form>
          )}
          {profile && profile.recent.length > 0 && (
            <details className="quiz-log">
              <summary>Review learning history</summary>
              {practice && (
                <p>
                  Review suggestions:{' '}
                  {Array.from(
                    new Set(
                      profile.topics
                        .filter((t) => t.correct < t.total && (t.score === null || t.score < 0.6))
                        .map((t) => t.topic),
                    ),
                  )
                    .slice(0, 5)
                    .join(', ') || 'No weak topics identified yet.'}
                </p>
              )}
              <p>
                Notebook estimates use the latest 5,000 responses. Evidence halves in weight every
                30 days. Estimates require three attempts, two variants and at least 1.5 weighted
                attempts. They describe recent practice and cannot predict grades.
              </p>
              {profile.topics.map((t) => (
                <div key={t.topic} className="quiz-topic">
                  <strong>{t.topic}</strong>
                  <p>
                    <Evidence item={t} /> · {t.variants} {t.variants === 1 ? 'variant' : 'variants'}{' '}
                    · {t.seconds}s elapsed
                  </p>
                  <p>{t.advice}</p>
                </div>
              ))}
              <h3>Latest attempts · up to 50</h3>
              {profile.recent.map((item, i) => (
                <details key={i}>
                  <summary>
                    {item.topic} · {item.correct ? 'Correct' : 'Incorrect'} ·{' '}
                    {new Date(item.submitted * 1000).toLocaleString()}
                  </summary>
                  <Explanation item={item} />
                </details>
              ))}
              {confirm === 'reset' && (
                <p role="alert">
                  This permanently clears all graded quiz attempts for this notebook and flashcards
                  created from those attempts. Saved course files and the exam setup stay in place.
                </p>
              )}
              <button
                className="workspace-action"
                disabled={busy}
                onClick={() => (confirm === 'reset' ? act('reset') : setConfirm('reset'))}
              >
                {confirm === 'reset' ? 'Confirm history reset' : 'Reset quiz history'}
              </button>
              {confirm === 'reset' && (
                <button className="workspace-action ml-4" onClick={() => setConfirm(undefined)}>
                  Keep history
                </button>
              )}
            </details>
          )}
        </>
      )}
    </section>
  )
}
