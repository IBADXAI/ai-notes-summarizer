import { useRef, useState } from 'react'
import { api } from './api'
import { Citation, type Quote } from './Repair'
import SummaryView from './SummaryView'
import { useReadingSpeed } from './Settings'
import type { History, Note } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'

type Factors = 'syllabus' | 'gap' | 'weakness' | 'exam'
type Weights = Record<Factors, number>
type Scores = { topic: string; syllabus: string; weakness: string; exam: string }
type Output = { items: Quote[]; words: number }
type Run = {
  algorithm: string
  source_sha256: string
  budget: number
  elapsed_ms: number
  priorities: {
    topic: string
    score: number | null
    values: Record<Factors, number | null>
    contributions: Partial<Weights>
    coverage: string
  }[]
  baseline: Output
  adaptive: Output
}
const defaults = { syllabus: 0.3, gap: 0.25, weakness: 0.3, exam: 0.15 }
const factors = Object.keys(defaults) as Factors[]
const inputs = ['syllabus', 'weakness', 'exam'] as const
const empty = (topic = ''): Scores => ({ topic, syllabus: '', weakness: '', exam: '' })
const numberOrNull = (s: string) => (s.trim() === '' ? null : Number(s))
const format = (output: Output) => output.items.map((item) => '- ' + item.quote).join('\n')

export default function Adaptive({
  note,
  preview,
  history,
  simple = false,
}: {
  note: Note
  preview: TextPreview
  history: History
  simple?: boolean
}) {
  const speed = useReadingSpeed()
  const [minutes, setMinutes] = useState(1)
  const [practice, setPractice] = useState(0)
  const [weights, setWeights] = useState<Weights>(defaults)
  const [rows, setRows] = useState<Scores[]>([empty()])
  const [run, setRun] = useState<Run>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const control = useRef<AbortController | null>(null)
  const budget = Math.floor(
    (Math.max(0, Math.round(minutes * 10) - Math.round(practice * 10)) * speed) / 10,
  )
  const signals = rows
    .filter((r) => r.topic.trim())
    .map((r) => ({
      topic: r.topic.trim(),
      syllabus: numberOrNull(r.syllabus),
      weakness: numberOrNull(r.weakness),
      exam: numberOrNull(r.exam),
    }))
  const settings = {
    minutes,
    practice,
    speed,
    weights,
    signals,
    unverified_ocr_lines: preview.unverified_ocr_lines ?? [],
  }
  function clear() {
    setRun(undefined)
    setFeedback('')
    setError('')
  }
  async function compare() {
    clear()
    if (new Set(signals.map((s) => s.topic.toLowerCase())).size !== signals.length) {
      setError('Use one row per topic.')
      return
    }
    const abort = new AbortController()
    control.current = abort
    setBusy(true)
    try {
      const response = await api<Run>('/summarize/adaptive', {
        method: 'POST',
        signal: abort.signal,
        body: JSON.stringify({ ...settings, text: preview.text }),
      })
      if (!abort.signal.aborted) setRun(response)
    } catch (err) {
      if (!abort.signal.aborted) setError(history.handleError(err))
    } finally {
      setBusy(false)
    }
  }

  function download() {
    const blob = new Blob([JSON.stringify({ settings, feedback, run }, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'nukta-comparison.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const draft: Note | undefined =
    run && run.adaptive.words
      ? {
          ...note,
          title: Array.from(note.title).slice(0, 170).join('') + ' · Adaptive revision',
          content: format(run.adaptive),
          original_content: format(run.baseline) || null,
          length: null,
          style: 'bullet_points',
          engine_used: 'extractive',
          chunk_count: null,
          key_terms: [],
          key_takeaways: [],
          compression_ratio: Math.min(1, run.adaptive.words / preview.word_count),
          duration_ms: null,
        }
      : undefined
  const Container = simple ? 'section' : 'details'
  return (
    <Container
      className="panel review"
      aria-label={simple ? 'Smart Adaptive Summary settings' : undefined}
    >
      {simple ? (
        <h2 className="workspace-heading">Smart Adaptive Summary</h2>
      ) : (
        <summary>Adaptive revision · Compare drafts</summary>
      )}
      <p>
        {simple ? (
          'Choose how long you have to read. Optionally name topics to emphasize or revisit. The comparison uses the same word limit for both drafts.'
        ) : (
          <>
            Use the same word limit for both selections. Add your own topic scores from 0 to 1.
            Leave unknown scores blank. Nukta estimates gaps from words missing in the baseline.
          </>
        )}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void compare()
        }}
      >
        <fieldset disabled={busy} onChange={clear}>
          <div className="review-controls">
            <label>
              Study minutes
              <input
                type="number"
                required
                min={0.1}
                max={240}
                step={0.1}
                value={minutes || ''}
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </label>
            {!simple && (
              <label>
                Practice minutes
                <input
                  type="number"
                  required
                  min={0}
                  max={240}
                  step={0.1}
                  value={practice}
                  onChange={(e) => setPractice(Number(e.target.value))}
                />
              </label>
            )}
            <strong>
              {budget} words at {speed} words/min
            </strong>
          </div>
          {!simple && (
            <p>
              Use higher weakness for a topic you need to review. Exam frequency refers to past
              papers only.
            </p>
          )}
          {rows.map((row, i) => (
            <div className="review-controls adaptive-row" key={i}>
              <label>
                Topic {i + 1}
                <input
                  value={row.topic}
                  maxLength={100}
                  onChange={(e) =>
                    setRows(rows.map((r, n) => (i === n ? { ...r, topic: e.target.value } : r)))
                  }
                  required={inputs.some((k) => row[k] !== '')}
                />
              </label>
              {simple
                ? (['syllabus', 'weakness'] as const).map((key) => (
                    <label key={key} className="quiz-check">
                      <input
                        type="checkbox"
                        checked={row[key] === '1'}
                        onChange={(e) =>
                          setRows(
                            rows.map((r, n) =>
                              i === n ? { ...r, [key]: e.target.checked ? '1' : '' } : r,
                            ),
                          )
                        }
                      />
                      {key === 'syllabus' ? 'Important for my course' : 'I need to review this'}
                    </label>
                  ))
                : inputs.map((key) => (
                    <label key={key}>
                      {key} {i + 1}
                      <input
                        type="number"
                        min={0}
                        max={1}
                        step={0.01}
                        placeholder="—"
                        value={row[key]}
                        onChange={(e) =>
                          setRows(
                            rows.map((r, n) => (i === n ? { ...r, [key]: e.target.value } : r)),
                          )
                        }
                      />
                    </label>
                  ))}
              <button
                className="workspace-action"
                type="button"
                onClick={() => {
                  clear()
                  setRows(rows.filter((_, n) => i !== n))
                }}
              >
                Remove topic {i + 1}
              </button>
            </div>
          ))}
          <button
            className="workspace-action"
            type="button"
            disabled={rows.length >= 40}
            onClick={() => setRows([...rows, empty()])}
          >
            Add topic
          </button>
          {!simple && (
            <details className="my-4">
              <summary>Experimental weights</summary>
              <div className="review-controls">
                {factors.map((key) => (
                  <label key={key}>
                    {key} weight
                    <input
                      type="number"
                      min={0}
                      max={1}
                      step={0.01}
                      required
                      value={weights[key]}
                      onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>
              <button
                className="workspace-action"
                type="button"
                onClick={() => {
                  clear()
                  setWeights(defaults)
                }}
              >
                Reset weights
              </button>
            </details>
          )}
          {budget > 10000 && <p role="alert">Choose a reading budget of at most 10,000 words.</p>}
          <button className="primary-button" disabled={budget > 10000}>
            {simple
              ? 'Generate adaptive summary'
              : run
                ? 'Regenerate comparison'
                : 'Compare drafts'}
          </button>
        </fieldset>
      </form>
      {busy && (
        <p role="status">
          Selecting passages…{' '}
          <button className="text-link" onClick={() => control.current?.abort()}>
            Cancel
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {run && run.budget === budget && (
        <>
          <p>
            Selection took {run.elapsed_ms} ms on the server. Each row shows the weighted
            contributions after excluding unavailable signals. These are experimental priorities,
            not grades.
          </p>
          {run.priorities.length === 0 ? (
            <p>No topic signals found. Add a topic to personalize the selection.</p>
          ) : (
            <div className="coverage" tabIndex={0} role="region" aria-label="Topic priorities">
              <table>
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Priority</th>
                    <th>Contributions</th>
                  </tr>
                </thead>
                <tbody>
                  {run.priorities.map((p) => (
                    <tr key={p.topic}>
                      <td>
                        {p.topic}
                        <p>{p.coverage}</p>
                      </td>
                      <td>{p.score?.toFixed(3) ?? 'Unknown'}</td>
                      <td>
                        {(simple
                          ? factors.filter((k) => p.contributions[k] !== undefined)
                          : factors
                        ).map((k) => (
                          <span key={k} className="block">
                            {k}{' '}
                            {p.values[k] === null
                              ? 'unavailable'
                              : p.contributions[k] === undefined
                                ? 'disabled'
                                : p.contributions[k]?.toFixed(3)}
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="comparison-columns">
            {(['baseline', 'adaptive'] as const).map((key) => (
              <section key={key}>
                <h3>
                  {key === 'baseline' ? 'TF-IDF baseline' : 'Adaptive'} · {run[key].words} words
                </h3>
                {!run[key].words && <p>No complete sentence fits this budget.</p>}
                {run[key].items.map((item, i) => (
                  <p key={i}>
                    {item.quote} <Citation item={item} preview={preview} />
                  </p>
                ))}
              </section>
            ))}
          </div>
          {!simple && (
            <>
              <label>
                Feedback on this comparison
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                />
              </label>
              <p>
                The local research log includes your scores, selected passages, settings and
                feedback. Changes to the inputs start a new run.
              </p>
              <button className="secondary-button" onClick={download}>
                Download comparison log
              </button>
            </>
          )}
          {draft && (
            <details className="mt-4" open={simple || undefined}>
              <summary>Save or export adaptive draft</summary>
              <SummaryView
                key={draft.content}
                note={draft}
                source={preview.text}
                history={history}
              />
            </details>
          )}
        </>
      )}
    </Container>
  )
}
