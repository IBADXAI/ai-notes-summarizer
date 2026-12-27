import { createContext, useContext, useState } from 'react'
import { BookOpen, Gauge, ShieldCheck } from 'lucide-react'
import Privacy from './Privacy'

const speeds = [100, 150, 200, 250, 300, 350, 400]

export function usePreferences(id: number) {
  const key = 'study-' + id + '-'
  const [speed, setSpeed] = useState(() => {
    const stored = Number(localStorage.getItem(key + 'speed'))
    return speeds.includes(stored) ? stored : 200
  })
  const [excerpt, setExcerpt] = useState(() => localStorage.getItem(key + 'excerpt') !== 'off')
  const [quiet, setQuiet] = useState(() => document.documentElement.classList.contains('quiet'))
  return {
    speed,
    excerpt,
    quiet,
    changeSpeed(value: number) {
      localStorage.setItem(key + 'speed', String(value))
      setSpeed(value)
    },
    changeExcerpt(value: boolean) {
      localStorage.setItem(key + 'excerpt', value ? 'on' : 'off')
      setExcerpt(value)
    },
    changeQuiet(value: boolean) {
      localStorage.setItem('motion', value ? 'reduce' : 'system')
      document.documentElement.classList.toggle('quiet', value)
      setQuiet(value)
    },
  }
}

export const Preferences = createContext<ReturnType<typeof usePreferences> | null>(null)
export const useReadingSpeed = () => useContext(Preferences)?.speed ?? 200
export const useExcerpt = () => useContext(Preferences)?.excerpt ?? true

export default function Settings({
  userId,
  onLogout,
  academic = false,
}: {
  userId: number
  onLogout: () => void
  academic?: boolean
}) {
  const prefs = useContext(Preferences)!
  const [message, setMessage] = useState('')
  function apply(change: () => void) {
    try {
      change()
      setMessage('Saved in this browser.')
    } catch {
      setMessage('Browser storage is unavailable. Your change could not be saved.')
    }
  }
  return (
    <section className="preferences" aria-labelledby="preferences-heading">
      <div className="heading-row">
        <h1 className="page-title" id="preferences-heading">
          Settings<span>.</span>
        </h1>
        <span role="status">{message}</span>
      </div>
      <div className="panel">
        <div className="preference-row">
          <BookOpen aria-hidden="true" />
          <div>
            <label htmlFor="speed">Reading speed</label>
            <p>Adjust the reading times shown beside your sources and summaries.</p>
          </div>
          <select
            id="speed"
            value={prefs.speed}
            onChange={(e) => apply(() => prefs.changeSpeed(Number(e.target.value)))}
          >
            {speeds.map((speed) => (
              <option key={speed} value={speed}>
                {speed} words/min
              </option>
            ))}
          </select>
        </div>
        <div className="preference-row">
          <ShieldCheck aria-hidden="true" />
          <div>
            <label htmlFor="excerpt">Keep a source excerpt</label>
            <p>
              Include the first 500 characters with newly saved summaries. The summary, terms and
              takeaways can still quote your source. Existing notes stay unchanged.
            </p>
          </div>
          <input
            type="checkbox"
            id="excerpt"
            checked={prefs.excerpt}
            onChange={(e) => apply(() => prefs.changeExcerpt(e.target.checked))}
          />
        </div>
        <div className="preference-row">
          <Gauge aria-hidden="true" />
          <div>
            <label htmlFor="quiet">Reduce motion</label>
            <p>
              Turn off transitions and pointer tilt for everyone using this browser. Your device’s
              reduced motion setting always takes priority.
            </p>
          </div>
          <input
            type="checkbox"
            id="quiet"
            checked={prefs.quiet}
            onChange={(e) => apply(() => prefs.changeQuiet(e.target.checked))}
          />
        </div>
      </div>
      <p>
        Reading speed and excerpt preferences apply to your account in this browser. Clearing
        browser data resets these choices.
      </p>
      <Privacy userId={userId} onLogout={onLogout} academic={academic} />
    </section>
  )
}
