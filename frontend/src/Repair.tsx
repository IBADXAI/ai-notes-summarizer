import { useRef, useState } from 'react'
import { api } from './api'
import { summaryWords } from './metrics'
import type { TextPreview } from './useTextPreview'
import type { History, Note } from './useSavedNotes'
import SummaryView from './SummaryView'
import Modal from './Modal'
import './repair.css'

export type Quote = { quote: string; section: string; line: number }
type Concept = { topic: string; state: string; reason: string; evidence: Quote | null }
type Review = { concepts: Concept[]; items: Quote[]; original_words: number; words: number }

export function Citation({ item, preview }: { item: Quote; preview: TextPreview }) {
  const [open, setOpen] = useState(false)
  const ref = preview.references?.filter((r) => r.line <= item.line).at(-1)
  const label = ref?.label ?? 'Source line ' + item.line
  const text = open ? preview.text.split('\n')[item.line - 1] : ''
  const index = text.indexOf(item.quote)
  return (
    <>
      <button className="text-link" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <Modal title={label} close={() => setOpen(false)}>
          {index < 0 ? (
            <p role="alert">This excerpt could not be verified.</p>
          ) : (
            <p className="whitespace-pre-wrap leading-8 wrap-anywhere">
              {text.slice(0, index)}
              <mark>{item.quote}</mark>
              {text.slice(index + item.quote.length)}
            </p>
          )}
        </Modal>
      )}
    </>
  )
}

export default function Repair({
  note,
  preview,
  history,
}: {
  note: Note
  preview: TextPreview
  history: History
}) {
  const [topics, setTopics] = useState('')
  const [budget, setBudget] = useState(Math.max(150, summaryWords(note) + 50))
  const [mode, setMode] = useState('repair')
  const [report, setReport] = useState<Review>()
  const [revision, setRevision] = useState<Note>()
  const [chosen, setChosen] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  function reset() {
    setReport(undefined)
    setRevision(undefined)
    setChosen([])
    setError('')
  }

  async function inspect(restore: string[] | null) {
    setBusy(true)
    setError('')
    const abort = new AbortController()
    controller.current = abort
    const started = performance.now()
    try {
      const result = await api<Review>('/summarize/review', {
        method: 'POST',
        signal: abort.signal,
        body: JSON.stringify({
          text: preview.text,
          original: note.content,
          budget,
          mode,
          restore,
          topics: topics
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      })
      if (abort.signal.aborted) return
      setReport(result)
      setChosen(restore ?? [])
      const entries = result.items.map((item) => '- ' + item.quote).join('\n')
      const original = mode === 'repair' ? note.content : ''
      const content =
        original && note.style === 'structured_headings'
          ? original +
            '\n\n## Restored concepts\n' +
            result.items.map((item) => item.quote).join(' ')
          : [original, entries].filter(Boolean).join('\n')
      setRevision(
        entries
          ? {
              ...note,
              content,
              title:
                Array.from(note.title).slice(0, 170).join('') +
                ' · ' +
                (mode === 'repair' ? 'Repaired' : mode),
              style: original ? note.style : 'bullet_points',
              length: null,
              key_terms: [],
              key_takeaways: [],
              original_content: note.content,
              duration_ms: Math.round(performance.now() - started),
              engine_used: 'extractive',
              chunk_count: null,
              compression_ratio: Math.min(1, result.words / preview.word_count),
            }
          : undefined,
      )
    } catch (err) {
      if (!abort.signal.aborted) setError(history.handleError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="panel review">
      <summary>Review coverage &amp; repair summary</summary>
      <p>
        Compare the original summary with the source and an optional outline. Exact wording can miss
        synonyms. Check each recommendation before saving.
      </p>
      <fieldset disabled={busy}>
        <label>
          Outline topics, one per line
          <textarea
            rows={3}
            maxLength={4000}
            placeholder={'Regression\nOverfitting\nDecision trees'}
            value={topics}
            onChange={(e) => {
              reset()
              setTopics(e.target.value)
            }}
          />
        </label>
        <div className="review-controls">
          <label>
            Study format
            <select
              value={mode}
              onChange={(e) => {
                reset()
                setMode(e.target.value)
              }}
            >
              <option value="repair">Repair original</option>
              <option value="definitions">Definitions</option>
              <option value="formulas">Formula candidates</option>
              <option value="topic">Outline topics only</option>
              <option value="chapters">By heading</option>
              <option value="executive">Executive summary</option>
              <option value="exam">Exam revision</option>
            </select>
          </label>
          <label>
            Word budget
            <input
              type="number"
              min={1}
              max={10000}
              value={budget || ''}
              onChange={(e) => {
                setBudget(Number(e.target.value))
                reset()
              }}
            />
          </label>
          <button
            className="primary-button"
            disabled={
              !budget ||
              budget > 10000 ||
              !Number.isInteger(budget) ||
              (mode === 'topic' && !topics.trim())
            }
            onClick={() => inspect([])}
          >
            {mode === 'repair' ? 'Check coverage' : 'Create study draft'}
          </button>
        </div>
      </fieldset>
      {busy && (
        <p role="status">
          Checking the source…{' '}
          <button className="text-link" onClick={() => controller.current?.abort()}>
            Cancel
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {report && (
        <>
          <div className="review-controls">
            <strong>
              {report.original_words} original words · {report.words} after · {budget} allowed
            </strong>
            {mode === 'repair' && (
              <>
                <button className="secondary-button" disabled={busy} onClick={() => inspect(null)}>
                  Repair automatically
                </button>
                <button className="workspace-action" disabled={busy} onClick={() => inspect([])}>
                  Reset additions
                </button>
              </>
            )}
          </div>
          <div className="coverage" tabIndex={0} role="region" aria-label="Concept coverage">
            <table>
              <thead>
                <tr>
                  <th>Concept</th>
                  <th>Original coverage</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {report.concepts.map((row, i) => {
                  const added = report.items.some((item) => item.quote === row.evidence?.quote)
                  return (
                    <tr key={i}>
                      <td>{row.topic}</td>
                      <td>
                        <strong>{row.state}</strong>
                        <p>{row.reason}</p>
                      </td>
                      <td>
                        {row.evidence ? (
                          <>
                            <Citation item={row.evidence} preview={preview} />
                            {mode === 'repair' && row.state !== 'Adequately covered' && (
                              <button
                                className="workspace-action"
                                disabled={busy || added}
                                onClick={() =>
                                  inspect([
                                    ...new Set([
                                      ...chosen,
                                      ...report.concepts
                                        .filter((r) =>
                                          report.items.some((i) => i.quote === r.evidence?.quote),
                                        )
                                        .map((r) => r.topic),
                                      row.topic,
                                    ]),
                                  ])
                                }
                              >
                                {added
                                  ? 'Restored'
                                  : chosen.includes(row.topic)
                                    ? 'Over budget'
                                    : 'Restore'}
                              </button>
                            )}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!report.concepts.length && (
            <p>No definition labels found. Add topics from your course outline.</p>
          )}
          {revision ? (
            <>
              <details open>
                <summary>Selected passages and citations</summary>
                {report.items.map((item, i) => (
                  <p key={i}>
                    {mode === 'chapters' && <strong>{item.section} · </strong>}
                    {item.quote} <Citation item={item} preview={preview} />
                  </p>
                ))}
              </details>
              <p>
                The draft keeps the original as a separate version when saved. Your personal notes
                stay private.
              </p>
              <SummaryView
                note={revision}
                history={history}
                source={preview.text}
                key={revision.content}
              />
            </>
          ) : (
            <p>
              No new passages selected. Use the source links to review coverage or increase the
              budget.
            </p>
          )}
        </>
      )}
    </details>
  )
}
