import { useState, type PointerEvent } from 'react'
import { Mark } from './Brand'
import './scene.css'

// Fine foil lines engraved in the lower part of the cloth cover.
function Contours() {
  return (
    <svg className="contours" viewBox="0 0 300 166" fill="none" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <path
          key={i}
          d={`M-10 ${53 + i * 5} C90 ${-32 + i * 8}, 123 ${178 + i * 3}, 233 ${66 + i * 5} S340 ${75 + i * 3}, 410 45`}
        />
      ))}
    </svg>
  )
}

function Example() {
  return (
    <>
      <span className="leaf brief">
        <small>02 / Summary</small>
        <b>Key points</b>
        <span>Plants use sunlight to make sugar.</span>
        <span>Chlorophyll absorbs light.</span>
        <span>Oxygen is released.</span>
        <em>Remember this!</em>
      </span>
      <span className="turn">
        <span className="leaf lecture">
          <small>01 / Biology</small>
          <b>Photosynthesis</b>
          Plants convert light into chemical energy. In the chloroplast, chlorophyll absorbs
          sunlight. The plant takes in carbon dioxide and water to produce glucose. This sugar
          stores energy for growth. Oxygen is released into the air.
        </span>
        <span className="leaf reverse">
          <small>01 / Biology</small>
          <b>Photosynthesis</b>
          Plants convert light into chemical energy. In the chloroplast,{' '}
          <mark>chlorophyll absorbs sunlight.</mark> The plant takes in carbon dioxide and water to
          produce glucose. This sugar stores energy for growth. <mark>Oxygen is released</mark> into
          the air.
        </span>
      </span>
    </>
  )
}

export default function StudyScene() {
  const [open, setOpen] = useState(false)
  function tilt(event: PointerEvent<HTMLElement>) {
    const desk = event.currentTarget
    if (
      open ||
      document.documentElement.classList.contains('quiet') ||
      event.pointerType !== 'mouse' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const rect = desk.getBoundingClientRect()
    desk.style.setProperty('--pitch', (0.5 - (event.clientY - rect.top) / rect.height) * 9 + 'deg')
    desk.style.setProperty('--yaw', ((event.clientX - rect.left) / rect.width - 0.5) * 12 + 'deg')
  }
  return (
    <aside
      className="desk"
      onPointerMove={tilt}
      onPointerLeave={(e) => {
        e.currentTarget.style.removeProperty('--pitch')
        e.currentTarget.style.removeProperty('--yaw')
      }}
    >
      <div className="scene" data-open={open}>
        <span className="objects" aria-hidden="true">
          <span className="book">
            <span className="block-pages" />
            <span className="ribbon" />
            <span className="paper-tabs">
              <i />
              <i />
              <i />
            </span>
            <Example />
            <span className="hinge">
              <span className="lining" />
              <span className="cloth">
                <Contours />
                <span className="foil">
                  <Mark />
                  Nukta
                </span>
                <span className="elastic" />
              </span>
            </span>
          </span>
          <span className="pencil">
            <i />
            <b>NUKTA　•　HB</b>
          </span>
          <span className="sticky">
            <b>Study plan</b>
            <span>Read notes</span>
            <span>Summarize</span>
            <span>Review</span>
          </span>
        </span>
        <button
          type="button"
          className="book-trigger"
          aria-expanded={open}
          aria-describedby={open ? 'example-summary' : undefined}
          onClick={() => setOpen(!open)}
        >
          <span className="hint">
            {open ? 'Click to close' : 'Click to open'}
            <span className="sr-only">
              {open ? ' notebook' : ' notebook to see a summary example'}
            </span>
            <svg aria-hidden="true" viewBox="0 0 92 66" fill="none">
              <path d="M87 3C78 36 41 45 9 44M25 29Q17 39 6 44Q17 48 24 56" />
            </svg>
          </span>
        </button>
        {open && (
          <span id="example-summary" className="sr-only">
            Example lecture on photosynthesis. Plants use sunlight to make sugar. Chlorophyll
            absorbs light. Oxygen is released.
          </span>
        )}
      </div>
      <h2>
        Find the point. <em>Keep what matters.</em>
      </h2>
    </aside>
  )
}
