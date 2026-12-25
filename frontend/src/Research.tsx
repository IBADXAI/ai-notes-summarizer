import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import records from '../../evaluation/data/learning_results.json'
import cases from '../../evaluation/data/educational_cases.json'
import { percent } from './metrics'
import './research.css'

const labels = {
  coverage: 'Syllabus coverage',
  priority: 'Priority coverage',
  omission: 'Important omissions',
  retained: 'Words retained',
  citations: 'Correct line references',
  unsupported: 'Unmatched statements',
  redundancy: 'Repeated statements',
  rouge_1: 'ROUGE-1',
  rouge_2: 'ROUGE-2',
  rouge_l: 'ROUGE-L',
  median_ms: 'Selection time',
}
type Key = keyof typeof labels
type Scores = Record<Key, number>
type Selection = Scores & {
  lines: number[]
  covered: string[]
  words: number
  python_peak_bytes: number | null
}
const engines: Record<string, string> = {
  baseline: 'TF-IDF',
  adaptive: 'Adaptive',
  ollama: 'Local model',
}
const format = (key: Key, x: number) =>
  key === 'median_ms' ? x.toFixed(3) + ' ms' : key.startsWith('rouge_') ? x.toFixed(4) : percent(x)

export default function Research() {
  const [id, choose] = useState(0)
  const [average, mean] = useState(true)
  const [group, change] = useState<'retrieval' | 'paraphrases'>('retrieval')
  const [query, select] = useState(0)
  const row = records.cases[id]
  const item = cases[id]
  const run = row.methods as Record<string, Selection>
  const values: Record<string, Scores> = average ? records.means : run
  const scores = Object.fromEntries(
    Object.keys(engines)
      .filter((key) => key in values)
      .map((key) => [key, values[key]]),
  )
  const queries = row[group]
  const test = queries[query] ?? queries[0]
  const aggregate = records[group]
  return (
    <section className="panel evaluation research" aria-labelledby="research-title">
      <div className="heading-row">
        <h2 id="research-title" className="workspace-heading">
          <FlaskConical />
          Learning experiments
        </h2>
        <select
          className="note-input"
          aria-label="Teaching example"
          value={id}
          onChange={(e) => {
            choose(Number(e.target.value))
            mean(false)
            select(0)
          }}
        >
          {cases.map((c, i) => (
            <option value={i} key={c.title}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <p>
        {cases.length} synthetic lectures · {records.budget} words maximum per method ·{' '}
        {records.trials} timed Python runs per lecture. These examples use authored priorities and
        reference summaries. No student outcomes were measured.
      </p>
      <div className="experiment-mode">
        <button aria-pressed={average} onClick={() => mean(true)}>
          Mean across lectures
        </button>
        <button aria-pressed={!average} onClick={() => mean(false)}>
          Selected lecture
        </button>
      </div>
      <div className="research-table" role="region" aria-label="Comparison table" tabIndex={0}>
        <table>
          <caption>{average ? 'Macro mean' : row.title}</caption>
          <thead>
            <tr>
              <th scope="col">Metric</th>
              {Object.keys(scores).map((k) => (
                <th scope="col" key={k}>
                  {engines[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(Object.keys(labels) as Key[]).map((k) => (
              <tr key={k}>
                <th scope="row">{labels[k]}</th>
                {Object.entries(scores).map(([name, s]) => (
                  <td key={name}>{format(k, s[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Timing uses the median per lecture. The adaptive measurement includes baseline selection and
        gap analysis. Exact line matching checks the source of each sentence. It cannot establish
        that every qualification survived.
      </p>
      <p>
        Local model · {records.model.model} · {records.model.status}. Available memory{' '}
        {records.model.available_mib ?? 'unknown'} MiB. The configured run requires{' '}
        {records.model.required_mib} MiB.
      </p>
      <h3>Inspect the selected lecture</h3>
      <p>
        {item.title} · {item.lines.join(' ').split(/\s+/).length} words. Numbers refer to the
        original lines.
      </p>
      <div className="selections">
        {Object.entries(run).map(([name, method]) => (
          <article key={name}>
            <strong>
              {engines[name]} · {method.words} words
            </strong>
            <p>{method.covered.join(' · ') || 'No labeled concepts retained'}</p>
            {method.lines.map((n) => (
              <blockquote key={n}>
                <b>[{n}]</b> {item.lines[n - 1]}
              </blockquote>
            ))}
            {method.python_peak_bytes != null && (
              <small>
                Peak Python allocations · {(method.python_peak_bytes / 1024).toFixed(1)} KiB
              </small>
            )}
          </article>
        ))}
      </div>
      <details>
        <summary>Source, priorities and reference summary</summary>
        {item.lines.map((line, i) => (
          <p key={i}>
            [{i + 1}] {line}
          </p>
        ))}
        <h4>Authored priorities</h4>
        {item.concepts.map(([name, lines, weight]) => (
          <p key={String(name)}>
            {String(name)} · {String(weight)} ·{' '}
            {String(lines) ? 'Lines ' + String(lines) : 'Absent'}
          </p>
        ))}
        <h4>Reference summary</h4>
        <p>{item.reference}</p>
      </details>
      <h3>Retrieval checks</h3>
      <div className="experiment-mode">
        <button
          aria-pressed={group === 'retrieval'}
          onClick={() => {
            change('retrieval')
            select(0)
          }}
        >
          Original questions
        </button>
        <button
          aria-pressed={group === 'paraphrases'}
          onClick={() => {
            change('paraphrases')
            select(0)
          }}
        >
          Paraphrases
        </button>
      </div>
      <p aria-live="polite">
        {aggregate.queries} answerable queries across all lectures · Recall@3{' '}
        {percent(aggregate.recall_at_3)} · MRR@5 {aggregate.mrr_at_5.toFixed(3)}
      </p>
      {group === 'retrieval' ? (
        <p>
          {records.retrieval.abstained} of {records.retrieval.negative} absent-topic queries
          returned no evidence.
        </p>
      ) : (
        <p>
          This follow-up test probes changes in wording. It was added after reviewing the original
          results.
        </p>
      )}
      <select
        aria-label="Inspect query"
        className="note-input"
        value={query}
        onChange={(e) => select(Number(e.target.value))}
      >
        {queries.map((q, i) => (
          <option key={i} value={i}>
            {q.question}
          </option>
        ))}
      </select>
      <p>{test.question}</p>
      <p>
        Expected lines · {test.expected.join(', ') || 'None'}
        <br />
        Retrieved in rank order · {test.hits.join(', ') || 'No result'}
      </p>
      {[...new Set([...test.expected, ...test.hits])].map((n) => (
        <blockquote key={n}>
          <b>[{n}]</b> {item.lines[n - 1]}
        </blockquote>
      ))}
      <details>
        <summary>Method, replay and limits</summary>
        <p>
          Python {records.python} on {records.os} · {records.algorithm}. The independent replay
          matched {records.replay.length} original predictions. Times include the local API call and
          reference scoring.
        </p>
        {records.replay.map((r) => (
          <p key={r.id}>
            {r.id} · {r.api_and_scoring_ms.toFixed(2)} ms
          </p>
        ))}
        <p>
          Coverage counts labeled concepts with at least one supporting line. Priority coverage
          weights them by the supplied priorities. Important omissions use the missing fraction for
          weights of 0.8 or more. Missing-source concepts are excluded. Repetition means keyword
          overlap above 0.8 by Jaccard similarity. Memory measures peak traced Python allocations in
          a separate pass.
        </p>
        <p>
          Recall@3 is the fraction of expected passages retrieved in three results. Mean reciprocal
          rank averages the inverse rank of the first relevant passage in five results and counts
          misses as zero. Both exclude absent topics. Small synthetic samples cannot demonstrate
          general effectiveness.
        </p>
        <p>Fixture SHA-256 · {records.fixture_sha256}</p>
      </details>
    </section>
  )
}
