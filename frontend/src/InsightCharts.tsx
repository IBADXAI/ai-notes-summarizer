import { useLayoutEffect, useRef, useState } from 'react'

export type Day = {
  date: string
  uploads: number
  summaries: number
  answers: number
  correct: number
  reviews: number
  listening_ms: number
}
const readings = {
  answers: 'Graded answers',
  correct: 'Correct answers',
  reviews: 'Card reviews',
  summaries: 'Saved summaries',
  uploads: 'Uploaded documents',
  listening_ms: 'Playback seconds',
}
type Metric = keyof typeof readings
const amount = (day: Day, key: Metric) => (key === 'listening_ms' ? day[key] / 1000 : day[key])
const dateLabel = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

export function ActivityChart({
  days,
  previous,
  compare,
}: {
  days: Day[]
  previous: Day[]
  compare: boolean
}) {
  const [key, setKey] = useState<Metric>(
    () =>
      (Object.keys(readings) as Metric[]).find((k) => days.some((d) => amount(d, k) > 0)) ??
      'answers',
  )
  const port = useRef<HTMLDivElement>(null)
  const [choice, choose] = useState<number>()
  const maximum = Math.max(
    1,
    ...(compare ? [...days, ...previous] : days).map((day) => amount(day, key)),
  )
  const selected =
    choice ?? days.reduce((index, d, i) => (amount(d, key) > 0 ? i : index), days.length - 1)
  const current = days[selected] ?? days[0]
  useLayoutEffect(() => {
    const container = port.current
    if (!container) return
    const center = () => {
      container.scrollLeft =
        (container.scrollWidth * (selected + 0.5)) / days.length - container.clientWidth / 2
    }
    center()
    const observer = new ResizeObserver(center)
    observer.observe(container)
    return () => observer.disconnect()
  }, [selected, days.length])
  const prior = previous[selected] ?? previous[0]
  function label(d: Day) {
    return (
      dateLabel(d.date) +
      ' · ' +
      amount(d, key).toLocaleString() +
      ' ' +
      (amount(d, key) === 1
        ? readings[key].toLowerCase().replace(/ies$/, 'y').replace(/s$/, '')
        : readings[key].toLowerCase())
    )
  }
  return (
    <section className="exam-sheet panel">
      <div className="trend-top">
        <h2>Daily activity</h2>
        <select
          aria-label="Chart measure"
          value={key}
          onChange={(e) => {
            choose(undefined)
            setKey(e.target.value as Metric)
          }}
        >
          {Object.entries(readings).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <p>
        Choose a day to see exact values.{' '}
        {compare ? 'The lighter bar shows the previous period.' : ''}
      </p>
      <div className="trend-scroll" ref={port}>
        <div
          className="trend-bars"
          role="group"
          aria-label="Daily totals"
          style={{ minWidth: days.length * 42 }}
        >
          {days.map((day, i) => (
            <button
              key={day.date}
              aria-pressed={selected === i}
              title={label(day)}
              aria-label={label(day) + (compare ? ' versus ' + label(previous[i]) : '')}
              onClick={() => choose(i)}
            >
              <span className="bar-track">
                <i style={{ height: (100 * amount(day, key)) / maximum + '%' }} />
                {compare && (
                  <i style={{ height: (100 * amount(previous[i], key)) / maximum + '%' }} />
                )}
              </span>
              <span>{dateLabel(day.date)}</span>
            </button>
          ))}
        </div>
      </div>
      <output>
        {label(current)}
        {compare ? ' vs ' + label(prior) : ''}
      </output>
    </section>
  )
}
