import { useRef, useState } from 'react'
import { api } from './api'
import { Citation, type Quote } from './Citation'
import SummaryView from './SummaryView'
import type { History, Note } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'

type Factors = 'syllabus' | 'gap' | 'weakness' | 'exam'
type Weights = Record<Factors, number>
type Scores = { topic: string; syllabus: boolean; weakness: boolean }
type Output = { items: Quote[]; words: number }
type Run = {
  budget: number
  priorities: {
    topic: string
    score: number | null
    contributions: Partial<Weights>
    coverage: string
  }[]
  baseline: Output
  adaptive: Output
}
const factors: Factors[] = ['syllabus', 'gap', 'weakness']
const empty = (): Scores => ({ topic: '', syllabus: false, weakness: false })
const format = (output: Output) => output.items.map((item) => '- ' + item.quote).join('\n')

export default function Adaptive({
  note,
  preview,
  history,
}: {
  note: Note
  preview: TextPreview
  history: History
}) {
  const speed = 200
  const [minutes, setMinutes] = useState(1)
  const [rows, setRows] = useState<Scores[]>([empty()])
  const [run, setRun] = useState<Run>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const control = useRef<AbortController | null>(null)
  const budget = (Math.round(minutes * 10) * speed) / 10
  const signals = rows
    .filter((r) => r.topic.trim())
    .map((r) => ({
      topic: r.topic.trim(),
      // Unchecked means unknown, so the server can normalize over available signals.
      syllabus: r.syllabus ? 1 : null,
      weakness: r.weakness ? 1 : null,
    }))
  const settings = {
    minutes,
    speed,
    signals,
    unverified_ocr_lines: preview.unverified_ocr_lines ?? [],
  }
  function clear() {
    setRun(undefined)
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
  return (
    <section className="panel review" aria-label="Smart Adaptive Summary settings">
      <h2 className="workspace-heading">Smart Adaptive Summary</h2>
      <p>
        Set your reading time and optionally flag topics to revisit. Compare two selections from the
        same document with the same word limit.
      </p>
      <details className="source-details">
        <summary>How does the selection work?</summary>
        <p>
          The baseline ranks sentences using TF-IDF and keeps those that fit. We check each
          named topic and up to 15 detected definitions against this baseline. Missing evidence
          in the baseline scores a gap of 1, partial coverage 0.5 and full coverage 0.
        </p>
        <p>
          Priority averages the available signals using weights of 30% for course importance,
          25% for the gap and 30% for a self-reported weakness. A tick counts as 1. Unchecked
          signals and the optional exam input (15%, unused here) are left out of the average.
        </p>
        <p>
          Each step favours new high-priority topics, highly ranked sentences, definitions and
          formulas. Long or repetitive sentences score lower. The result follows source order.
          Without a supported priority, the baseline is reused. Check each quote in context.
        </p>
      </details>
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
                max={50}
                step={0.1}
                value={minutes || ''}
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </label>
            <strong>
              {budget} words at {speed} words/min
            </strong>
          </div>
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
                  required={row.syllabus || row.weakness}
                />
              </label>
              {(['syllabus', 'weakness'] as const).map((key) => (
                <label key={key} className="quiz-check">
                  <input
                    type="checkbox"
                    checked={row[key]}
                    onChange={(e) =>
                      setRows(rows.map((r, n) => (i === n ? { ...r, [key]: e.target.checked } : r)))
                    }
                  />
                  {key === 'syllabus' ? 'Important for my course' : 'I need to review this'}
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
          {budget > 10000 && <p role="alert">Choose a reading budget of at most 10,000 words.</p>}
          <button className="primary-button" disabled={budget > 10000}>
            Generate adaptive summary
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
          <p>
            The table shows what the TF-IDF baseline covered. Higher priority gives a topic more
            weight during adaptive selection.
          </p>
          {run.priorities.length === 0 ? (
            <p>No topic signals found. Add a topic to personalize the selection.</p>
          ) : (
            <div className="coverage" tabIndex={0} role="region" aria-label="Topic priorities">
              <table>
                <thead>
                  <tr>
                    <th>Topic and baseline coverage</th>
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
                        {factors
                          .filter((k) => p.contributions[k] !== undefined)
                          .map((k) => (
                            <span key={k} className="block">
                              {k} {p.contributions[k]?.toFixed(3)}
                            </span>
                          ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {draft && (
            <SummaryView key={draft.content} note={draft} source={preview.text} history={history} />
          )}
        </>
      )}
    </section>
  )
}
