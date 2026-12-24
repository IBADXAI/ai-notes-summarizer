import { useRef, useState, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, CircleCheck, RotateCcw, Shuffle } from 'lucide-react'
import type { Note } from './useSavedNotes'
import Modal from './Modal'
import './flashcards.css'

export function StudyFace({
  front,
  back,
  label,
  caption,
  context,
  flipped,
  flip,
  swipe,
}: {
  front: string
  back: string
  label: string
  caption: string
  context?: string
  flipped: boolean
  flip: () => void
  swipe: (direction: number) => void
}) {
  const start = useRef<[number, number] | null>(null)
  return (
    <div
      className="stack"
      onTouchStart={(e) => {
        const point = e.touches[0]
        start.current = e.touches.length === 1 ? [point.clientX, point.clientY] : null
      }}
      onTouchEnd={(e) => {
        if (!start.current) return
        const point = e.changedTouches[0]
        const dx = point.clientX - start.current[0]
        const dy = point.clientY - start.current[1]
        start.current = null
        if (Math.abs(dx) >= 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
          e.preventDefault()
          swipe(dx < 0 ? 1 : -1)
        }
      }}
    >
      <button data-start-focus className="card-flip" aria-pressed={flipped} onClick={flip}>
        <span className="card-face" aria-hidden={flipped}>
          <small>{caption}</small>
          <strong dir="auto">{front}</strong>
          <span>Tap or press Space to reveal</span>
        </span>
        <span className="card-face back" aria-hidden={!flipped}>
          <small>{label}</small>
          <span dir="auto">{back}</span>
          {context && (
            <span dir="auto" className="support">
              {context}
            </span>
          )}
        </span>
      </button>
    </div>
  )
}

export default function Flashcards({ note, close }: { note: Note; close: () => void }) {
  const cards = note.key_terms.filter((card) => card.term.trim() && card.definition.trim())
  const [order, setOrder] = useState(() => cards.map((_, i) => i))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [learned, setLearned] = useState(new Set<number>())
  const [reviews, setReviews] = useState(0)
  const study = useRef<HTMLDivElement>(null)
  const id = order[index]
  const card = cards[id]
  const complete = cards.length === learned.size
  const context =
    card &&
    note.key_takeaways.find(
      (line) => line !== card.definition && line.toLowerCase().includes(card.term.toLowerCase()),
    )

  function move(next: number) {
    setFlipped(false)
    setIndex((next + order.length) % order.length)
    study.current?.focus({ preventScroll: true })
  }
  function grade(done: boolean) {
    const updated = new Set(learned)
    if (done) updated.add(id)
    else {
      updated.delete(id)
      setReviews((count) => count + 1)
    }
    setLearned(updated)
    // Skip learned cards when grading. Manual navigation still allows revisiting them.
    for (let distance = 1; distance <= order.length; distance++) {
      const next = (index + distance) % order.length
      if (!updated.has(order[next])) return move(next)
    }
    study.current?.focus()
  }
  function shuffle() {
    const shuffled = order.slice()
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    if (shuffled[0] === id) shuffled.push(shuffled.shift()!)
    setOrder(shuffled)
    move(0)
  }
  function keys(event: KeyboardEvent) {
    if (complete || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowLeft') move(index - 1)
    else if (event.key === 'ArrowRight') move(index + 1)
    else if (event.key === ' ' && event.target === study.current) setFlipped(!flipped)
    else return
    event.preventDefault()
  }
  return (
    <Modal title="Study flashcards" size="study" close={close} onKeyDown={keys}>
      <div className="study" ref={study} tabIndex={-1}>
        <h3>{note.title}</h3>
        {!cards.length ? (
          <p>
            There are no source-backed terms in this summary. Try notes that define concepts in
            complete sentences.
          </p>
        ) : complete ? (
          <div className="finished" role="status">
            <CircleCheck size={44} />
            <h3>Session complete</h3>
            <p>
              {learned.size} of {cards.length} learned · {reviews} marked for another review
            </p>
            <button
              className="primary-button"
              onClick={() => {
                setOrder(cards.map((_, i) => i))
                setLearned(new Set())
                setReviews(0)
                move(0)
              }}
            >
              <RotateCcw />
              Restart session
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span aria-live="polite">
                {learned.size} of {cards.length} learned
              </span>
              <button className="workspace-action" disabled={order.length < 2} onClick={shuffle}>
                <Shuffle />
                Shuffle
              </button>
            </div>
            <progress max={cards.length} value={learned.size} aria-label="Study progress" />
            <StudyFace
              key={id}
              front={card.term}
              back={card.definition}
              label="From your source"
              context={context}
              caption={
                'Card ' + (index + 1) + ' / ' + cards.length + (learned.has(id) ? ' · Learned' : '')
              }
              flipped={flipped}
              flip={() => setFlipped(!flipped)}
              swipe={(direction) => move(index + direction)}
            />
            <div className="study-nav">
              <button
                className="icon-button"
                disabled={order.length < 2}
                onClick={() => move(index - 1)}
                aria-label="Previous card"
              >
                <ArrowLeft />
              </button>
              <button className="secondary-button" onClick={() => grade(false)}>
                <RotateCcw />
                Review again
              </button>
              <button className="primary-button" onClick={() => grade(true)}>
                <Check />
                Mark as learned
              </button>
              <button
                className="icon-button"
                disabled={order.length < 2}
                onClick={() => move(index + 1)}
                aria-label="Next card"
              >
                <ArrowRight />
              </button>
            </div>
            <p className="study-hint">
              Use ← and → to browse. Review again keeps the card in rotation.
            </p>
            <span className="sr-only" aria-live="polite">
              Card {index + 1} of {cards.length}. {flipped ? card.definition : card.term}
            </span>
          </>
        )}
      </div>
    </Modal>
  )
}
