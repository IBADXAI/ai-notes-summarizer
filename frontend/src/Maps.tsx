import { useEffect, useRef, useState } from 'react'
import { Network } from 'lucide-react'
import { api } from './api'
import type { History } from './useSavedNotes'
import { type Book, useRows } from './Notebooks'
import ConceptGraph, {
  basis,
  level,
  weak,
  type Concept,
  type Edge,
  type Graph,
} from './ConceptGraph'
import './exam.css'
import './maps.css'

type Props = { history: History; openBooks: () => void }
export default function Maps({ history, openBooks }: Props) {
  const library = useRows<Book>('/notebooks', history)
  const [books, choose] = useState<number[]>([])
  const [diagram, show] = useState<Graph>()
  const [busy, wait] = useState('')
  const [notice, say] = useState('')
  const [error, fail] = useState('')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const options = library.rows?.filter((b) => b.count > 0)
  async function load(key?: string, decision?: string, correction?: string) {
    if (active.current) return
    const job = new AbortController()
    active.current = job
    wait(key ? 'Saving decision' : 'Drawing map')
    fail('')
    say('')
    try {
      const result = await api<Graph>(key ? '/maps/review' : '/maps', {
        signal: job.signal,
        method: 'POST',
        body: JSON.stringify({ books, key, decision, correction }),
      })
      if (!job.signal.aborted) {
        show(result)
        say(
          key
            ? decision === 'reset'
              ? 'Decision removed.'
              : 'Connection ' + decision + '.'
            : result.nodes.length + ' concepts found.',
        )
      }
    } catch (err) {
      if (job.signal.aborted) say('Cancelled.')
      else fail(history.handleError(err))
    } finally {
      active.current = null
      wait('')
    }
  }
  return (
    <section className="exam knowledge quiz">
      <h1 className="page-title">
        Knowledge Maps<span>.</span>
      </h1>
      {library.status}
      {options?.length === 0 && (
        <div className="book-empty">
          <Network className="mx-auto" size={44} />
          <h2>Connect your subjects</h2>
          <p>Add notes with definitions to a notebook to begin.</p>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {!!options?.length && (
        <form
          className="panel exam-sheet"
          onSubmit={(e) => {
            e.preventDefault()
            void load()
          }}
        >
          <fieldset disabled={!!busy}>
            <legend className="panel-title">Choose up to four notebooks</legend>
            <div className="map-options">
              {options.map((b) => (
                <label className="quiz-check" key={b.id}>
                  <input
                    type="checkbox"
                    checked={books.includes(b.id)}
                    disabled={!books.includes(b.id) && books.length === 4}
                    onChange={(e) => {
                      choose(
                        e.target.checked ? [...books, b.id] : books.filter((id) => id !== b.id),
                      )
                      show(undefined)
                      say('')
                      fail('')
                    }}
                  />
                  {b.title}
                </label>
              ))}
            </div>
            <button className="primary-button" disabled={!books.length}>
              {diagram ? 'Rebuild map' : 'Build map'}
            </button>
          </fieldset>
        </form>
      )}
      {busy && (
        <p role="status">
          {busy}…{' '}
          {busy === 'Drawing map' && (
            <button className="text-link" onClick={() => active.current?.abort()}>
              Cancel
            </button>
          )}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!!diagram?.limited.length && (
        <p>
          Showing a sample of up to eight concepts per notebook for {diagram.limited.join(', ')}.
        </p>
      )}
      {!!diagram?.empty.length && (
        <p>
          No eligible definitions or recurring terms in {diagram.empty.join(', ')}. Check the text
          and review any image transcriptions.
        </p>
      )}
      {!!diagram?.nodes.length && (
        <Explorer data={diagram} busy={!!busy} review={(...args) => void load(...args)} />
      )}
    </section>
  )
}

type Review = (key: string, decision: string, correction?: string) => void
function Explorer({ data, busy, review }: { data: Graph; busy: boolean; review: Review }) {
  const [focusId, setFocus] = useState('')
  const [query, search] = useState('')
  const [filter, setFilter] = useState('all')
  const [links, restrict] = useState('all')
  const nodes = data.nodes.filter(
    (n) =>
      (filter === 'weak' ? weak(n) : filter === 'all' || String(n.book) === filter) &&
      (n.term + ' ' + n.title + ' ' + n.quote).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const focus = nodes.find((n) => n.id === focusId) ?? nodes[0]
  const related = focus ? data.edges.filter((e) => [e.left, e.right].includes(focus.id)) : []
  const branches = related
    .filter((e) => e.decision !== 'rejected' && (links === 'all' || links === e.basis))
    .map((edge) => ({
      edge,
      node: data.nodes.find((n) => n.id === (edge.left === focus.id ? edge.right : edge.left))!,
    }))
  const rejected = data.edges.filter((e) => e.decision === 'rejected')
  function select(node: Concept) {
    if (!nodes.includes(node)) {
      search('')
      setFilter('all')
    }
    setFocus(node.id)
  }
  return (
    <div className="panel exam-sheet">
      <div className="quiz-options">
        <label>
          Search concepts
          <input
            type="text"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Term or passage"
          />
        </label>
        <label>
          Focus filter
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All topics</option>
            <option value="weak">Needs review</option>
            {[...new Map(data.nodes.map((n) => [n.book, n.title]))].map(([id, title]) => (
              <option value={id} key={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Connections
          <select value={links} onChange={(e) => restrict(e.target.value)}>
            <option value="all">All connections</option>
            {Object.entries(basis).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {focus ? (
        <>
          <div className="map-outline" role="group" aria-label="Topic outline">
            {nodes.map((n) => (
              <button
                key={n.id}
                onClick={() => select(n)}
                aria-pressed={focus === n}
                data-weak={weak(n)}
                title={n.title + ' · ' + level(n)}
              >
                {n.term}
                {weak(n) ? ' · Review' : ''}
              </button>
            ))}
          </div>
          <ConceptGraph focus={focus} items={nodes} branches={branches} select={select} />
          <section className="map-source" aria-live="polite">
            <h2 className="panel-title">{focus.term}</h2>
            <p>
              {focus.definition ? 'Definition' : 'Source excerpt'} · {focus.ref}
            </p>
            <blockquote>{focus.quote}</blockquote>
            <p>
              {level(focus)} · {focus.attempts} graded responses. Recall estimates require recent
              evidence from at least three answers and two question variants.
            </p>
          </section>
          <h2 className="panel-title">Connected topics</h2>
          <p>
            Review links using the passages below. Your decisions stay in this account. Confirming a
            suggestion keeps its inferred label.
          </p>
          {branches.length === 0 && <p>No connections for this topic and filter.</p>}
          {branches.map(({ edge, node }) => (
            <Connection
              key={edge.key + edge.decision}
              edge={edge}
              node={node}
              busy={busy}
              review={review}
              select={select}
            />
          ))}
        </>
      ) : (
        <p>No matching topics. Try another focus filter or search.</p>
      )}
      {!!rejected.length && (
        <details>
          <summary>Rejected links ({rejected.length})</summary>
          {rejected.map((edge) => (
            <div className="map-tools" key={edge.key}>
              <span>
                {data.nodes.find((n) => n.id === edge.left)?.term} ↔{' '}
                {data.nodes.find((n) => n.id === edge.right)?.term}
              </span>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => review(edge.key, 'reset')}
              >
                Restore connection
              </button>
            </div>
          ))}
        </details>
      )}
    </div>
  )
}

function Connection({
  edge,
  node,
  select,
  busy,
  review,
}: {
  edge: Edge
  node: Concept
  select: (n: Concept) => void
  busy: boolean
  review: Review
}) {
  const [editing, setEditing] = useState(false)
  const [value, write] = useState(edge.correction)
  return (
    <details>
      <summary>
        {node.term} · {basis[edge.basis]}
        {edge.decision === 'pending' ? '' : ' · ' + edge.decision}
      </summary>
      <p>{edge.label}</p>
      {edge.correction && <strong>Student correction · {edge.correction}</strong>}
      {edge.evidence && (
        <>
          <blockquote>{edge.evidence.quote}</blockquote>
          <p>{edge.evidence.ref}</p>
        </>
      )}
      <blockquote>{node.quote}</blockquote>
      <p>{node.ref}</p>
      <div className="map-tools">
        <button className="text-link" onClick={() => select(node)}>
          Explore {node.term}
        </button>
        {edge.decision !== 'confirmed' && (
          <button
            disabled={busy}
            className="workspace-action"
            onClick={() => review(edge.key, 'confirmed')}
          >
            Confirm
          </button>
        )}
        <button
          disabled={busy}
          className="workspace-action"
          onClick={() => review(edge.key, 'rejected')}
        >
          Reject
        </button>
        <button disabled={busy} className="workspace-action" onClick={() => setEditing(!editing)}>
          {editing ? 'Cancel edit' : 'Correct'}
        </button>
        {edge.decision !== 'pending' && (
          <button className="text-link" disabled={busy} onClick={() => review(edge.key, 'reset')}>
            Clear decision
          </button>
        )}
      </div>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (value.trim()) {
              review(edge.key, 'corrected', value)
              setEditing(false)
            }
          }}
        >
          <label>
            Describe the connection
            <input
              type="text"
              value={value}
              onChange={(e) => write(e.target.value)}
              maxLength={180}
              required
            />
          </label>
          <button className="primary-button" disabled={busy || !value.trim()}>
            Save correction
          </button>
        </form>
      )}
    </details>
  )
}
