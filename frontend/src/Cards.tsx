import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Shuffle, Layers } from 'lucide-react'
import { api } from './api'
import { StudyFace } from './Flashcards'
import Modal from './Modal'
import type { History } from './useSavedNotes'
import { type Book, type Source, useRows } from './Notebooks'
import './exam.css'
import './cards.css'

type Card = {
  id: number
  front: string
  back: string
  label: string
  revision: number
  edited: boolean
  due: string
  ready: boolean
  overdue: boolean
  reviews: number
  interval: number
  ease: number
}
type Event = { reviewed_at: string; rating: string; due: string }
type Session = { cards: Card[]; practice: boolean }

export default function Cards({ history, openBooks }: { history: History; openBooks: () => void }) {
  const books = useRows<Book>('/notebooks', history)
  const [choice, setChoice] = useState<number>()
  const book = books.rows?.find((b) => b.id === choice) ?? books.rows?.[0]
  return (
    <section className="exam cards">
      <div className="heading-row">
        <h1 className="page-title">
          Flashcards<span>.</span>
        </h1>
        {book && (
          <select
            aria-label="Flashcard notebook"
            value={book.id}
            onChange={(e) => setChoice(Number(e.target.value))}
          >
            {books.rows?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {books.status}
      {books.rows?.length === 0 && (
        <div className="book-empty">
          <Layers size={42} className="mx-auto" />
          <h2>Keep your review schedule in a notebook</h2>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {book && <Collection key={book.id} book={book} history={history} />}
    </section>
  )
}

function Collection({ book, history }: { book: Book; history: History }) {
  const path = '/notebooks/' + book.id + '/cards'
  const collection = useRows<Card>(path, history)
  const files = useRows<Source>('/notebooks/' + book.id + '/sources', history)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<Session>()
  const [editing, setEditing] = useState<Card | 'new'>()
  const [confirm, setConfirm] = useState<Card | 'reset'>()
  const [query, setQuery] = useState('')
  const cards = collection.rows ?? []
  const due = cards.filter((c) => c.ready)
  const filtered = cards.filter((c) =>
    (c.front + ' ' + c.back).toLowerCase().includes(query.toLowerCase().trim()),
  )
  useEffect(() => {
    let day = new Date().toDateString()
    const timer = window.setInterval(() => {
      const current = new Date().toDateString()
      if (day !== current) {
        day = current
        collection.refresh()
      }
    }, 30000)
    return () => window.clearInterval(timer)
  }, [collection.refresh])

  async function submit(url: string, method: string, body?: object, success?: string) {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const result = await api<{ added: number } | undefined>(path + url, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      })
      setNotice(
        success ??
          (result?.added
            ? 'Added ' + result.added + (result.added === 1 ? ' card.' : ' cards.')
            : 'No new cards. Check the source for suitable terms or duplicates.'),
      )
      setEditing(undefined)
      setConfirm(undefined)
      collection.refresh()
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setBusy(false)
    }
  }
  function close() {
    setEditing(undefined)
    setConfirm(undefined)
    setError('')
  }
  const problem = error && (
    <p role="alert" className="error">
      {error}
    </p>
  )
  const existing = editing && editing !== 'new' ? editing : null

  return (
    <>
      <div className="panel exam-sheet">
        <div className="panel-title">
          <h2 className="workspace-heading">Daily review</h2>
          <button className="workspace-action" onClick={collection.refresh}>
            Refresh
          </button>
        </div>
        {collection.status}
        {collection.rows && (
          <>
            <div className="review-overview">
              <div>
                <strong>{due.length}</strong>Due today
              </div>
              <div>
                <strong>{due.filter((c) => c.overdue).length}</strong>Overdue
              </div>
              <div>
                <strong>{cards.length}</strong>Cards
              </div>
              <div>
                <strong>{cards.reduce((sum, c) => sum + c.reviews, 0)}</strong>Reviews
              </div>
            </div>
            {due.length > 0 ? (
              <p>
                Today’s queue includes overdue cards. Reveal a card and rate your recall to set its
                next date.
              </p>
            ) : (
              <p>
                {cards.length
                  ? 'All caught up. Next review on ' + cards[0].due + '.'
                  : 'Create a card or add terms from your material to start.'}
              </p>
            )}
            <div className="quiz-actions">
              {due.length > 0 && (
                <button
                  className="primary-button"
                  onClick={() => setSession({ cards: due, practice: false })}
                >
                  Review due cards
                </button>
              )}
              {cards.length > 0 && (
                <button
                  className="secondary-button"
                  onClick={() => setSession({ cards, practice: true })}
                >
                  Practice all
                </button>
              )}
              <button
                className="workspace-action"
                onClick={() => {
                  setError('')
                  setEditing('new')
                }}
              >
                Create a card
              </button>
            </div>
          </>
        )}
      </div>
      <div className="panel exam-sheet">
        <h2 className="workspace-heading">Build your collection</h2>
        <p>
          Add quoted passages and terms to this notebook. Duplicates are skipped. Removing the
          linked source, summary or quiz attempt removes its cards and ratings.
        </p>
        {files.status}
        <form
          className="card-import"
          onSubmit={(e) => {
            e.preventDefault()
            const [kind, id] = String(new FormData(e.currentTarget).get('from')).split(':')
            void submit('/generate', 'POST', { kind, id: id ? Number(id) : null })
          }}
        >
          <select aria-label="Generate cards from" required name="from" defaultValue="">
            <option value="" disabled>
              Choose material
            </option>
            <optgroup label="Notebook">
              {files.rows?.map((f) => (
                <option key={f.id} value={'source:' + f.id}>
                  {f.filename}
                </option>
              ))}
            </optgroup>
            <optgroup label="My Library">
              {history.notes?.map((n) => (
                <option key={n.id} value={'summary:' + n.id}>
                  {n.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Graded practice">
              <option value="errors">Incorrect responses</option>
              <option value="weak">Weak topics</option>
            </optgroup>
          </select>
          <button className="secondary-button" disabled={busy}>
            {busy ? 'Working…' : 'Add cards'}
          </button>
        </form>
        <p>
          Uses up to 300 sentences from a file or summary, or the last 500 quiz responses. Check
          generated cards before studying.
        </p>
        {notice && <p role="status">{notice}</p>}
        {!editing && !confirm && problem}
      </div>
      {cards.length > 0 && (
        <div className="panel exam-sheet">
          <div className="panel-title">
            <h2 className="workspace-heading">All cards</h2>
            <input
              type="search"
              aria-label="Filter cards"
              placeholder="Search both sides"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {!filtered.length && <p>No cards match this search.</p>}
          {filtered.map((c) => (
            <details className="collection-card" key={c.id}>
              <summary>
                <span>{c.front}</span>{' '}
                <small>
                  {c.overdue ? 'Overdue · ' : c.ready ? 'Due today · ' : ''}
                  {c.due}
                </small>
              </summary>
              <p>{c.back}</p>
              <p>
                {c.edited ? 'Edited · ' : ''}
                {c.label}
              </p>
              <div className="quiz-actions">
                <button
                  className="workspace-action"
                  onClick={() => {
                    setError('')
                    setEditing(c)
                  }}
                >
                  Edit card
                </button>
                <button
                  className="workspace-action"
                  onClick={() => {
                    setError('')
                    setConfirm(c)
                  }}
                >
                  Delete card
                </button>
              </div>
              {c.reviews > 0 && (
                <Log
                  key={c.revision}
                  card={c}
                  history={history}
                  path={path + '/' + c.id + '/reviews'}
                />
              )}
            </details>
          ))}
          {cards.some((c) => c.reviews > 0) && (
            <button
              className="workspace-action mt-4"
              onClick={() => {
                setError('')
                setConfirm('reset')
              }}
            >
              Reset review history
            </button>
          )}
        </div>
      )}
      {editing && (
        <Modal title={existing ? 'Edit card' : 'Create a card'} close={close} locked={busy}>
          <form
            className="exam card-edit"
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              void submit(
                existing ? '/' + existing.id : '',
                existing ? 'PUT' : 'POST',
                { front: form.get('front'), back: form.get('back'), revision: existing?.revision },
                existing ? 'Card updated.' : undefined,
              )
            }}
          >
            <label>
              Front
              <textarea
                name="front"
                rows={2}
                maxLength={200}
                data-start-focus
                defaultValue={existing?.front}
                required
              />
            </label>
            <label>
              Back
              <textarea
                name="back"
                rows={5}
                maxLength={1800}
                defaultValue={existing?.back}
                required
              />
            </label>
            {existing && (
              <p>
                Changing either side makes this card due today. Previous ratings remain in the
                history.
              </p>
            )}
            {problem}
            <div className="quiz-actions">
              <button className="primary-button" disabled={busy}>
                Save card
              </button>
              <button type="button" className="workspace-action" disabled={busy} onClick={close}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
      {confirm && (
        <Modal
          title={confirm === 'reset' ? 'Reset review history?' : 'Delete card?'}
          close={close}
          locked={busy}
          size="small"
        >
          <p>
            {confirm === 'reset'
              ? 'Erase all ratings for this notebook and make its cards due today? This keeps your cards.'
              : 'Permanently delete “' + confirm.front + '” and its review history?'}
          </p>
          {problem}
          <div className="quiz-actions">
            <button className="workspace-action" disabled={busy} onClick={close}>
              Cancel
            </button>
            <button
              className="primary-button danger"
              disabled={busy}
              onClick={() =>
                submit(
                  confirm === 'reset' ? '' : '/' + confirm.id + '?revision=' + confirm.revision,
                  'DELETE',
                  undefined,
                  confirm === 'reset' ? 'Review history reset.' : 'Card deleted.',
                )
              }
            >
              Confirm
            </button>
          </div>
        </Modal>
      )}
      {session && (
        <Review
          session={session}
          path={path}
          history={history}
          close={() => {
            setSession(undefined)
            collection.refresh()
          }}
        />
      )}
    </>
  )
}

function Log({ card, path, history }: { card: Card; path: string; history: History }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="review-history" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Review history · {card.reviews}</summary>
      <p>
        Current interval {card.interval} days · Ease {card.ease.toFixed(2)} · Latest 50 ratings
      </p>
      {open && <Events path={path} history={history} />}
    </details>
  )
}

function Events({ path, history }: { path: string; history: History }) {
  const log = useRows<Event>(path, history)
  return (
    <>
      {log.status}
      {log.rows?.map((r, i) => (
        <p key={i}>
          {new Date(r.reviewed_at).toLocaleString()} · {r.rating} · Due {r.due}
        </p>
      ))}
    </>
  )
}

function Review({
  session,
  path,
  history,
  close,
}: {
  session: Session
  path: string
  history: History
  close: () => void
}) {
  const [practice, setPractice] = useState(session.practice)
  const [queue, setQueue] = useState(session.cards)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [ratings, setRatings] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const area = useRef<HTMLDivElement>(null)
  const card = queue[index]
  const total = session.cards.length
  function move(next: number) {
    if (busy || !card) return
    setIndex((next + queue.length) % queue.length)
    setFlipped(false)
    area.current?.focus({ preventScroll: true })
  }
  function keys(e: KeyboardEvent) {
    if (!card || busy || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowLeft') move(index - 1)
    else if (e.key === 'ArrowRight') move(index + 1)
    else if (e.key === ' ' && e.target === area.current) setFlipped(!flipped)
    else return
    e.preventDefault()
  }
  function shuffle() {
    const order = queue.slice()
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    if (order[0].id === card.id) order.push(order.shift()!)
    setQueue(order)
    move(0)
  }
  async function rate(rating: string) {
    if (!flipped || busy) return
    setBusy(true)
    setError('')
    try {
      if (!practice)
        await api(path + '/' + card.id + '/review', {
          method: 'POST',
          body: JSON.stringify({ rating, revision: card.revision }),
        })
      const next = queue.filter((c) => c.id !== card.id)
      setQueue(next)
      setIndex(index >= next.length ? 0 : index)
      setFlipped(false)
      setRatings([...ratings, rating])
      area.current?.focus({ preventScroll: true })
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      title={practice ? 'Practice cards' : 'Daily review'}
      close={close}
      size="study"
      locked={busy}
      onKeyDown={keys}
    >
      <div ref={area} tabIndex={-1} className="study scheduled">
        {!card ? (
          <div className="finished" role="status">
            <h3>Session complete</h3>
            <p>
              {ratings.length} reviewed ·{' '}
              {ratings.filter((r) => r === 'Good' || r === 'Easy').length} learned ·{' '}
              {ratings.filter((r) => r === 'Hard').length} hard ·{' '}
              {ratings.filter((r) => r === 'Again').length} again
            </p>
            <p>
              {practice
                ? 'Practice leaves due dates unchanged.'
                : 'Ratings saved locally. Again cards stay due today.'}
            </p>
            <button className="primary-button" onClick={close}>
              Back to collection
            </button>
            <button
              className="workspace-action"
              onClick={() => {
                setPractice(true)
                setQueue(session.cards)
                setIndex(0)
                setRatings([])
              }}
            >
              Restart in practice mode
            </button>
          </div>
        ) : (
          <>
            <div className="panel-title">
              <span role="status">
                {ratings.length} of {total} reviewed
              </span>
              <button
                className="workspace-action"
                disabled={busy || queue.length < 2}
                onClick={shuffle}
              >
                <Shuffle /> Shuffle
              </button>
            </div>
            <progress max={total} value={ratings.length} aria-label="Review progress" />
            <StudyFace
              key={card.id}
              front={card.front}
              back={card.back}
              caption={'Card ' + (index + 1) + ' / ' + queue.length}
              label={(card.edited ? 'Edited · ' : '') + card.label}
              flipped={flipped}
              flip={() => {
                if (!busy) setFlipped(!flipped)
              }}
              swipe={(d) => move(index + d)}
            />
            <div className="rating-row">
              <button
                className="icon-button"
                aria-label="Previous card"
                disabled={busy || queue.length < 2}
                onClick={() => move(index - 1)}
              >
                <ArrowLeft />
              </button>
              {['Again', 'Hard', 'Good', 'Easy'].map((r) => (
                <button
                  key={r}
                  className="secondary-button"
                  disabled={busy || !flipped}
                  onClick={() => rate(r)}
                >
                  {r}
                </button>
              ))}
              <button
                className="icon-button"
                aria-label="Next card"
                disabled={busy || queue.length < 2}
                onClick={() => move(index + 1)}
              >
                <ArrowRight />
              </button>
            </div>
            <p className="study-hint">
              Use arrows or swipe to browse. Space reveals the answer. Good and Easy mark it learned
              for this session.{' '}
              {practice ? 'Practice leaves due dates unchanged.' : 'Again keeps it due today.'}
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
