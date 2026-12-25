import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useRows } from './Notebooks'
import type { History } from './useSavedNotes'
import './audio.css'

type Recording = { id: number; title: string; duration: number; size: number; position: number }
type Track = Recording & {
  timeline: {
    text: string
    label: string
    start: number
    end: number
    voice: string
    quote: string
    edited: boolean
  }[]
  chapters: { title: string; start: number; duration: number; track: number }[]
  peaks: number[]
}

export function duration(n: number) {
  const seconds = Math.max(0, Math.floor(n))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
const size = (bytes: number) =>
  bytes > 1048576 ? (bytes / 1048576).toFixed(2) + ' MiB' : Math.ceil(bytes / 1024) + ' KiB'

export function AudioShelf({
  history,
  listen,
}: {
  history: History
  listen: (id: number) => void
}) {
  const files = useRows<Recording>('/audio', history)
  if (!files.rows?.length) return files.status
  return (
    <section className="panel audio-shelf">
      <h2 className="workspace-heading">Saved audio</h2>
      {files.rows.map((f) => (
        <div key={f.id}>
          <button className="text-link" onClick={() => listen(f.id)}>
            {f.title}
          </button>
          <small>
            {duration(f.duration)} · {size(f.size)}
          </small>
        </div>
      ))}
    </section>
  )
}

export default function AudioPlayer({
  id,
  history,
  close,
}: {
  id: number
  history: History
  close: () => void
}) {
  const path = '/audio/' + id
  const [track, setTrack] = useState<Track>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [title, setTitle] = useState('')
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [measure, setMeasure] = useState(false)
  const player = useRef<HTMLAudioElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const last = useRef(0)
  const queue = useRef(Promise.resolve())
  useEffect(() => {
    const audio = player.current
    if (!audio || !measure || !track) return
    let lastTime = performance.now()
    let lastPosition = audio.currentTime
    let total = 0
    function flush() {
      const milliseconds = Math.min(60000, Math.floor(total))
      if (milliseconds < 1) return
      total = 0
      queue.current = queue.current
        .then(() =>
          api<void>('/insights/listening/' + id, {
            method: 'POST',
            keepalive: true,
            body: JSON.stringify({ milliseconds, retain: true }),
          }),
        )
        .catch((err) => setError(history.handleError(err)))
    }
    const reset = () => {
      lastTime = performance.now()
      lastPosition = audio.currentTime
    }
    const sample = () => {
      const elapsed = performance.now() - lastTime
      const played = ((audio.currentTime - lastPosition) * 1000) / audio.playbackRate
      if (
        !audio.seeking &&
        !audio.muted &&
        audio.volume > 0 &&
        played > 0 &&
        played <= elapsed + 400
      ) {
        total += Math.min(elapsed, played, 15000)
      }
      reset()
      if (total >= 10000) flush()
    }
    const pause = () => {
      sample()
      flush()
    }
    const events = ['playing', 'seeking', 'seeked', 'ratechange', 'volumechange', 'waiting']
    for (const event of events) audio.addEventListener(event, reset)
    audio.addEventListener('timeupdate', sample)
    audio.addEventListener('pause', pause)
    window.addEventListener('pagehide', pause)
    return () => {
      for (const event of events) audio.removeEventListener(event, reset)
      audio.removeEventListener('timeupdate', sample)
      audio.removeEventListener('pause', pause)
      window.removeEventListener('pagehide', pause)
      pause()
    }
  }, [id, measure, track, history.handleError])
  useEffect(() => {
    const controller = new AbortController()
    api<Track>(path, { signal: controller.signal })
      .then((item) => {
        if (controller.signal.aborted) return
        setTrack(item)
        setTime(item.position)
        setTitle(item.title)
        last.current = item.position
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(history.handleError(err))
      })
    return () => controller.abort()
  }, [path, history.handleError])
  function seek(seconds: number) {
    if (!player.current || !track) return
    const pos = Math.max(0, Math.min(track.duration, seconds))
    player.current.currentTime = pos
    setTime(pos)
  }
  function remember(position: number) {
    if (saving || !Number.isFinite(position) || Math.abs(position - last.current) < 0.1) return
    last.current = position
    queue.current = queue.current
      .then(() =>
        api<void>(path, { method: 'PUT', keepalive: true, body: JSON.stringify({ position }) }),
      )
      .catch((err) => setError(history.handleError(err)))
  }
  async function change(remove = false) {
    if (!track || saving) return
    setError('')
    setSaving(true)
    try {
      if (remove) player.current?.pause()
      await queue.current
      await api(path, {
        method: remove ? 'DELETE' : 'PUT',
        body: remove ? undefined : JSON.stringify({ title }),
      })
      if (remove) close()
      else setTrack({ ...track, title: title.trim() })
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setSaving(false)
    }
  }
  // Chrome can round a seek slightly below the exact WAV sample boundary.
  const cursor = time + 0.01
  const lineIndex = track?.timeline.findIndex((line) => cursor >= line.start && cursor < line.end)
  useEffect(() => {
    const parent = transcript.current
    const current = parent?.querySelector<HTMLElement>('.seek-line[aria-current=true]')
    if (!current || !parent || parent.contains(document.activeElement)) return
    const delta = current.getBoundingClientRect().top - parent.getBoundingClientRect().top
    if (delta < 0 || delta + current.offsetHeight > parent.clientHeight) {
      parent.scrollTop += delta - parent.clientHeight / 3
    }
  }, [lineIndex])
  const activeChapter =
    track?.chapters.reduce((current, c, i) => (cursor >= c.start ? i : current), 0) ?? 0
  const audio = '/api' + path + '/track/'
  return (
    <section className="audio-room">
      <div className="heading-row">
        <h1 className="page-title">
          Audio player<span>.</span>
        </h1>
        <button
          className="workspace-action"
          onClick={() => {
            if (player.current) remember(player.current.ended ? 0 : player.current.currentTime)
            close()
          }}
        >
          Back to Audio Studio
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!track && !error && <p role="status">Opening recording…</p>}
      {track && (
        <>
          <section className="panel player-deck">
            <div className="panel-title">
              <h2 className="workspace-heading">{track.title}</h2>
              <span>
                {duration(track.duration)} · {size(track.size)}
              </span>
            </div>
            <div className="signal" aria-hidden="true">
              {track.peaks.map((p, i) => (
                <i
                  key={i}
                  style={{ height: Math.max(3, p * 100) + '%' }}
                  className={i / track.peaks.length <= time / track.duration ? 'heard' : ''}
                />
              ))}
              {track.chapters.slice(1).map((c) => (
                <b key={c.start} style={{ left: (c.start / track.duration) * 100 + '%' }} />
              ))}
            </div>
            <audio
              ref={player}
              controls
              preload="metadata"
              aria-label="Saved lecture"
              src={audio + '0'}
              onLoadedMetadata={(e) => {
                e.currentTarget.currentTime = track.position
                e.currentTarget.playbackRate = speed
              }}
              onTimeUpdate={(e) => {
                const pos = e.currentTarget.currentTime
                setTime(pos)
                if (Math.abs(pos - last.current) >= 5) remember(pos)
              }}
              onPause={(e) => remember(e.currentTarget.currentTime)}
              onSeeked={(e) => remember(e.currentTarget.currentTime)}
              onEnded={() => remember(0)}
              onError={() =>
                setError('Unable to play the recording. Verify that it still exists in My Library.')
              }
            />
            <label className="listening-choice">
              <input
                type="checkbox"
                checked={measure}
                onChange={(e) => setMeasure(e.target.checked)}
              />
              Save playback time for Learning Insights during this visit
            </label>
            <div className="player-tools">
              <button
                className="workspace-action"
                disabled={!activeChapter}
                onClick={() => seek(track.chapters[activeChapter - 1].start)}
              >
                Previous chapter
              </button>
              <button className="workspace-action" onClick={() => seek(time - 10)}>
                Back 10s
              </button>
              <button className="workspace-action" onClick={() => seek(time + 10)}>
                Forward 10s
              </button>
              <button
                className="workspace-action"
                disabled={activeChapter === track.chapters.length - 1}
                onClick={() => seek(track.chapters[activeChapter + 1].start)}
              >
                Next chapter
              </button>
              <label>
                Speed{' '}
                <select
                  value={speed}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    setSpeed(n)
                    if (player.current) player.current.playbackRate = n
                  }}
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => (
                    <option value={n} key={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="player-tools">
              <a className="text-link" href={audio + '0?download=true'} download>
                Download MP3
              </a>
              {['txt', 'pdf', 'docx'].map((fmt) => (
                <a
                  key={fmt}
                  className="text-link"
                  href={'/api' + path + '/transcript/' + fmt}
                  download
                >
                  Transcript {fmt.toUpperCase()}
                </a>
              ))}
            </div>
          </section>
          <div className="audio-columns">
            <section className="panel player-deck">
              <h2 className="workspace-heading">Chapters</h2>
              {track.chapters.map((chapter, i) => (
                <div className="chapter" key={chapter.start}>
                  <button
                    className="text-link"
                    aria-current={i === activeChapter}
                    onClick={() => seek(chapter.start)}
                  >
                    {duration(chapter.start)} · {chapter.title}
                  </button>
                  <a
                    className="workspace-action"
                    href={audio + chapter.track + '?download=true'}
                    download
                  >
                    MP3 · {duration(chapter.duration)}
                  </a>
                </div>
              ))}
            </section>
            <section className="panel player-deck">
              <h2 className="workspace-heading">Transcript</h2>
              <div
                className="transcript"
                ref={transcript}
                role="region"
                aria-label="Timed transcript"
                tabIndex={0}
              >
                {track.timeline.map((line, i) => (
                  <div key={i}>
                    <details
                      className="audio-line"
                      data-current={cursor >= line.start && cursor < line.end}
                    >
                      <summary>
                        {duration(line.start)} · {line.voice}
                        {line.edited ? ' · Edited' : ''}
                      </summary>
                      <p>
                        {line.label} · {line.quote}
                      </p>
                    </details>
                    <button
                      type="button"
                      className="seek-line"
                      aria-current={cursor >= line.start && cursor < line.end}
                      onClick={() => seek(line.start)}
                    >
                      {line.text}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="panel player-deck">
            <form
              className="player-tools"
              onSubmit={(e) => {
                e.preventDefault()
                void change()
              }}
            >
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                aria-label="Recording name"
              />
              <button
                className="secondary-button"
                disabled={saving || track.title === title.trim()}
              >
                Rename audio
              </button>
              <button
                className="workspace-action"
                type="button"
                disabled={saving}
                onClick={() => (confirm ? change(true) : setConfirm(true))}
              >
                {confirm ? 'Permanently delete recording' : 'Delete audio'}
              </button>
              {confirm && (
                <button type="button" className="text-link" onClick={() => setConfirm(false)}>
                  Keep recording
                </button>
              )}
            </form>
          </div>
        </>
      )}
    </section>
  )
}
