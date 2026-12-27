import { useState, useEffect, useRef } from 'react'
import { api } from './api'
import type { History } from './useSavedNotes'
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
type Profile = { recent: Feedback[]; active: Question | null }
type Result = {
  active: Question | null
  feedback?: Feedback
  results?: Feedback[]
  expired?: boolean
  total: number
}
type Props = {
  path: string
  history: History
  setTaking: (active: boolean) => void
  practice: number[]
}
type Action = 'start' | 'answer' | 'finish' | 'cancel' | 'reset' | 'reload'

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
      <p>{item.seconds}s elapsed</p>
    </div>
  )
}

export default function Learning({ path, history, setTaking, practice }: Props) {
  const [profile, setProfile] = useState<Profile>()
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState<Result>()
  const [confirm, setConfirm] = useState<'reset' | 'cancel'>()
  const [notice, setNotice] = useState('')
  const [answer, setAnswer] = useState('')
  const [consent, setConsent] = useState(false)
  const current = useRef<AbortController | null>(null)
  const area = useRef<HTMLElement>(null)
  const q = profile?.active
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

  async function act(action: Action) {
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
      const body = action === 'answer' ? { ...step, answer } : step
      let result: Result | undefined
      if (action === 'start') {
        const active = await api<Question>(path + '/practice', {
          method: 'POST',
          signal,
          body: JSON.stringify({ ids: practice, retain: consent, limit: 5 }),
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
          setNotice('Quiz history cleared for this notebook.')
        }
      }
      window.requestAnimationFrame(() => area.current?.focus())
    } catch (err) {
      if (!signal.aborted) setError(history.handleError(err))
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  return (
    <section ref={area} tabIndex={-1} className="panel exam-sheet quiz" aria-label="Practice quiz">
      <h2 className="workspace-heading">Practice quiz</h2>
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
            {summary.total - summary.results.length} unanswered. Only submitted answers count
            towards your score.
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
            <div className="quiz-actions">
              <button className="primary-button" disabled={!answer.trim()}>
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
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void act('start')
            }}
          >
            <fieldset disabled={busy}>
              <p>
                Choose the missing term in up to five source sentences. Use a lecture with at least
                two definitions.
              </p>
              <label className="quiz-check">
                <input
                  type="checkbox"
                  required
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                Save this quiz and its results in my notebook.
              </label>
              <button className="primary-button" disabled={!consent || practice.length === 0}>
                Generate MCQ quiz
              </button>
            </fieldset>
          </form>
          {profile && profile.recent.length > 0 && (
            <details className="quiz-log">
              <summary>Review quiz history</summary>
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
                  created from those attempts. Your documents stay in place.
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
