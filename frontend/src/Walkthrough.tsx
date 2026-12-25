import { useEffect, useRef, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { api, errorMessage } from './api'
import { percent } from './metrics'
import './walkthrough.css'

type Source = { line: number; quote: string }
type Selection = { items: Source[]; words: number }
type Example = {
  filename: string
  bytes: number
  decoded: string
  cleaned: string
  lines: string[]
  units: number[]
  chunks: number[]
  scores: number[]
  order: number[]
  vectors: Record<string, number>[]
  query: string
  hits: { locator: string; quote: string }[]
  summary: { engine_used: string; summary: string; compression_ratio: number }
  coverage: { topic: string; state: string }[]
  additions: Source[]
  answers: string[]
  expected: string
  assessment: { score: number; correct: number; total: number; variants: number }
  priority: {
    topic: string
    score: number
    coverage: string
    values: Record<string, number | null>
    weights: Record<string, number>
  }
  algorithm: string
  budget: number
  baseline: Selection
  adaptive: Selection
}
const quote = (items: Source[]) => items.map((i) => '[' + i.line + '] ' + i.quote).join('\n')
const draft = (s: Selection) => s.words + ' words\n' + quote(s.items)

function steps(d: Example) {
  const pairs = Object.entries(d.priority.weights).map(
    ([k, w]) => k + ' ' + w.toFixed(3) + ' × ' + d.priority.values[k],
  )
  const ids = d.order.map((i) => '[' + i + '] ' + d.scores[i - 1].toFixed(3)).join(' · ')
  return [
    [
      'Document ingestion',
      'A small UTF-8 lesson keeps this example repeatable and separate from your notebooks.',
      'Fixed in-memory byte sequence',
      d.filename,
      d.bytes + ' bytes · UTF-8',
      'A real upload also needs size and file checks. This example exercises the plain text path.',
    ],
    [
      'Text extraction',
      'The text reader turns file bytes into characters so the ranker can inspect them.',
      'Unicode decoding with BOM detection',
      d.bytes + ' bytes',
      d.decoded.slice(0, 131) + '…',
      'Scanned pages require a separate OCR step.',
    ],
    [
      'Text preprocessing',
      'Repeated spaces and mixed line endings would distort comparisons.',
      'Unicode NFC, line ending normalization and space folding',
      JSON.stringify(d.decoded.split('\n')[0]),
      JSON.stringify(d.cleaned.split('\n')[0]),
      'Cleaning does not fix spelling or verify the facts.',
    ],
    [
      'Segmentation',
      'Short passages let each selected statement retain a source location.',
      'Split on line and sentence boundaries, then bound each part to 55 words and 500 characters.',
      d.cleaned,
      d.lines.map((s, i) => '[' + (i + 1) + '] ' + s).join('\n'),
      'An abbreviation can look like the end of a sentence.',
    ],
    [
      'Chunking',
      'Chunk limits bound the amount of material processed in one pass.',
      'Unit cost = max(word count, ceil(UTF-8 bytes / 9)). Group up to 1,200 units with up to 150 shared units.',
      d.units.join(' + ') + ' units',
      d.chunks.length + ' chunk(s) · ' + d.chunks.join(', ') + ' passages',
      'This short lesson fits in one chunk. A longer source can lose detail between reduction rounds.',
    ],
    [
      'TF-IDF scores',
      'Ranking chooses sentences when the word budget cannot fit all of them.',
      'Each keyword contributes (1 + ln count) × (1 + ln((1 + N) / (1 + df))) × √df. Length, position and title can change the final rank.',
      d.lines.length + ' sentences · no title boost',
      ids,
      'N counts sentences and df counts sentences containing the term. Rare or repeated wording can outrank an important qualification.',
    ],
    [
      'Sparse vectors',
      'A searchable representation lets Nukta reuse term counts across questions.',
      'Count non-stopword tokens by case-folded term. Each term is one dimension.',
      d.lines[3],
      JSON.stringify(d.vectors[3]),
      'Dense embeddings are unavailable here. Different words with similar meanings can be missed.',
    ],
    [
      'Source retrieval',
      'The tutor needs a passage it can quote when a question is asked.',
      'Score = 0.55 × BM25 / (1 + BM25) + 0.45 × TF-IDF cosine. Diversify by source, keep up to five hits and check term coverage.',
      d.query,
      d.hits.map((h) => h.locator + ' · ' + h.quote).join('\n'),
      'The first result is the highest ranked. Other matches may only share a word. This lexical method can miss paraphrases.',
    ],
    [
      'Local generation',
      'The final answer uses actual sentences and can be checked against the lecture.',
      'For a short summary select at most three distinct passages, targeting ceil(0.22 × candidates). Optional Ollama selects numbered sentences. This demonstration disables it.',
      ids,
      d.summary.engine_used +
        ' · ' +
        percent(d.summary.compression_ratio) +
        ' retained\n' +
        d.summary.summary,
      'The example uses Python only. A copied sentence can still be misleading without context.',
    ],
    [
      'Concept coverage',
      'Review the summary against the requested syllabus before choosing repairs.',
      'Compare normalized phrases and supporting sentences in the source and summary.',
      d.summary.summary,
      d.coverage.map((r) => r.topic + ' · ' + r.state).join('\n'),
      'A related word can produce a partial match. The absent topic cannot be repaired from this source.',
    ],
    [
      'Summary repair',
      'An omitted passage can restore context without rewriting the original notes.',
      'Keep the original words. Add distinct, supported passages while the 65-word repair budget permits.',
      d.summary.summary,
      quote(d.additions),
      'The output lists additions only. Automatic order may omit useful material when space runs out.',
    ],
    [
      'Assessment feedback',
      'Observed errors help prioritize review. These three synthetic responses use two example question variants.',
      'Exact normalized answers are graded locally. With equally recent evidence, score = (1 + hits) / (2 + attempts).',
      'Expected ' + d.expected + '\nSimulated answers · ' + d.answers.join(' / '),
      d.assessment.correct +
        ' of ' +
        d.assessment.total +
        ' correct · ' +
        d.assessment.variants +
        ' variants · estimate ' +
        percent(d.assessment.score),
      'These are illustrative responses. Nothing enters your learning profile.',
    ],
    [
      'Adaptive priority',
      'Combine syllabus importance, an observed gap and estimated weakness to allocate limited reading time.',
      'Sum each value times its normalized weight. Weakness = 1 − estimated success. Missing exam evidence receives no weight.',
      d.priority.topic + ' · ' + d.priority.coverage + ' in the word-budget baseline',
      pairs.join('\n') + '\nPriority = ' + d.priority.score.toFixed(4),
      'Displayed factors are rounded. These experimental weights have not been optimized for learning outcomes.',
    ],
    [
      'Personalized learning',
      'Compare source selection under one word limit. Change the profile or reading budget to rerun the example.',
      d.algorithm +
        ' · ' +
        d.budget +
        ' words. Greedy selection balances relevance, new concepts, definitions, redundancy and cost.',
      'TF-IDF baseline · ' + draft(d.baseline),
      'Adaptive · ' + draft(d.adaptive),
      'A priority can change without changing the selected sentences. Whole sentences may leave unused words.',
    ],
  ]
}

export default function Walkthrough() {
  const [data, setData] = useState<Example>()
  const [index, pick] = useState(0)
  const [profile, setProfile] = useState('review')
  const [budget, limit] = useState(30)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const control = useRef<AbortController | null>(null)
  const detail = useRef<HTMLElement>(null)
  useEffect(() => () => control.current?.abort(), [])
  const navigation = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = navigation.current
    if (!list) return
    const reveal = () => {
      const current = list.children[index]
      if (!current) return
      list.scrollTop +=
        current.getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        (list.clientHeight - current.clientHeight) / 2
    }
    const observer = new ResizeObserver(reveal)
    observer.observe(list)
    reveal()
    return () => observer.disconnect()
  }, [index, data])
  async function run(mode = profile, words = budget) {
    if (busy) return
    const request = new AbortController()
    control.current = request
    wait(true)
    fail('')
    try {
      const example = await api<Example>('/demo', {
        method: 'POST',
        signal: request.signal,
        body: JSON.stringify({ profile: mode, budget: words }),
      })
      if (!request.signal.aborted) {
        setProfile(mode)
        limit(words)
        setData(example)
      }
    } catch (err) {
      if (!request.signal.aborted) fail(errorMessage(err))
    } finally {
      wait(false)
    }
  }
  const all = data ? steps(data) : []
  const current = all[index]
  function go(i: number) {
    pick(i)
    requestAnimationFrame(() => detail.current?.focus())
  }
  return (
    <section className="panel example-lab" aria-labelledby="lab-title">
      <div className="heading-row">
        <h2 id="lab-title" className="workspace-heading">
          <FlaskConical />
          Guided example
        </h2>
        {data ? (
          <button
            className="text-link"
            disabled={busy}
            onClick={() => {
              setData(undefined)
              pick(0)
              fail('')
            }}
          >
            Close example
          </button>
        ) : (
          !busy && (
            <button className="primary-button" onClick={() => void run()}>
              Run example
            </button>
          )
        )}
      </div>
      <p>
        Follow a fixed machine learning lesson through the local algorithms. The answers are
        simulated. This view uses no personal records or live activity tracking.
      </p>
      {busy && (
        <p role="status">
          Computing example…{' '}
          <button className="text-link" onClick={() => control.current?.abort()}>
            Cancel
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}{' '}
          <button className="text-link" onClick={() => void run()}>
            Retry
          </button>
        </p>
      )}
      {data && (
        <fieldset disabled={busy}>
          <div className="demo-options">
            <label>
              Example learner
              <select
                className="note-input"
                value={profile}
                onChange={(e) => void run(e.target.value)}
              >
                <option value="review">Three incorrect answers</option>
                <option value="secure">Three correct answers</option>
              </select>
            </label>
            <label>
              Reading budget
              <select
                className="note-input"
                value={budget}
                onChange={(e) => void run(profile, Number(e.target.value))}
              >
                {[15, 30, 45].map((n) => (
                  <option key={n} value={n}>
                    {n} words
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="demo-steps">
            <div ref={navigation} role="group" aria-label="Example steps">
              {all.map(([name], i) => (
                <button key={name} aria-pressed={index === i} onClick={() => go(i)}>
                  {i + 1}. {name}
                </button>
              ))}
            </div>
            <article tabIndex={-1} ref={detail} aria-live="polite">
              <span className="eyebrow">
                Example step {index + 1} of {all.length}
              </span>
              <h3>{current[0]}</h3>
              <p>{current[1]}</p>
              <strong>Method</strong>
              <p>{current[2]}</p>
              <strong>Input</strong>
              <pre>{current[3]}</pre>
              <strong>Output</strong>
              <pre>{current[4]}</pre>
              <strong>Limit</strong>
              <p>{current[5]}</p>
              <div className="heading-row">
                <button className="text-link" disabled={index === 0} onClick={() => go(index - 1)}>
                  Previous step
                </button>
                <button className="text-link" onClick={() => go((index + 1) % all.length)}>
                  {index === all.length - 1 ? 'Restart example' : 'Next step'}
                </button>
              </div>
            </article>
          </div>
        </fieldset>
      )}
    </section>
  )
}
