import { useRef } from 'react'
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
