import { useRef, useState, useEffect } from 'react'
import { Headphones } from 'lucide-react'
import { api } from './api'
import { type Book, type Source, useRows } from './Notebooks'
import type { History } from './useSavedNotes'
import { AudioShelf, duration } from './AudioPlayer'
import './exam.css'
import './audio.css'
import { showExperiments } from './features'

type Voice = { name: string; gender: string; culture: string }
type Line = {
  index: number
  chapter: string
  label: string
  text: string
  quote: string
  speaker: number
}
type Script = { checksum: string; segments: Line[]; truncated: boolean }
type Props = { history: History; openBooks: () => void; listen: (id: number) => void }
const modes = {
  original: 'Original narration',
  lecture: 'Lecture walkthrough',
  quick: 'Quick summary',
  detailed: 'Detailed summary',
  podcast: 'Two-speaker podcast',
  viva: 'Viva questions and answers',
  weak: 'Weak topic revision',
  chapters: 'Chapter narration',
}

export default function Studio({ history, openBooks, listen }: Props) {
  const books = useRows<Book>('/notebooks', history)
  const voices = useRows<Voice>('/audio/voices', history)
  const narrators = voices.rows?.filter(
    ({ culture }) => showExperiments || /^en(?:-|$)/i.test(culture),
  )
  const options = books.rows?.filter((b) => b.count > 0)
  const [chosen, setChosen] = useState<number>()
  const book = options?.find((b) => b.id === chosen) ?? options?.[0]
  return (
    <section className="exam studio">
      <div className="heading-row">
        <h1 className="page-title">
          Audio Studio<span>.</span>
        </h1>
        {book && (
          <select
            aria-label="Audio notebook"
            value={book.id}
            onChange={(e) => setChosen(Number(e.target.value))}
          >
            {options?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {books.status}
      {voices.status}
      {narrators?.length === 0 && (
        <p role="alert">
          No supported desktop voices are installed. Saved audio can still be played.
        </p>
      )}
      {options?.length === 0 && (
        <div className="book-empty">
          <Headphones className="mx-auto" size={44} />
          <h2>Listen to your notes</h2>
          <p>Add course material to a notebook before preparing audio.</p>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {book && narrators && narrators.length > 0 && (
        <Composer
          key={book.id}
          book={book}
          voices={narrators}
          history={history}
          listen={listen}
          openBooks={openBooks}
        />
      )}
      <AudioShelf history={history} listen={listen} />
    </section>
  )
}

function Composer({
  book,
  voices,
  history,
  listen,
  openBooks,
}: Props & { book: Book; voices: Voice[] }) {
  const path = '/notebooks/' + book.id
  const files = useRows<Source>(path + '/sources', history)
  const [ids, setIds] = useState<number[]>([])
  const [mode, setMode] = useState<keyof typeof modes>('original')
  const [target, setTarget] = useState('')
  const [custom, setCustom] = useState(10)
  const [script, setScript] = useState<Script>()
  const [edits, setEdits] = useState<Record<number, string>>({})
  const [excluded, setExcluded] = useState<string[]>([])
  const [voice, setVoice] = useState(voices[0].name)
  const [host, setHost] = useState(voices[1]?.name ?? '')
  const [pause, setPause] = useState(350)
  const [rate, setRate] = useState(0)
  const [dictionary, setDictionary] = useState('')
  const [busy, setBusy] = useState<'script' | 'audio'>()
  const [error, setError] = useState('')
  const control = useRef<AbortController | null>(null)
  const job = useRef('')
  function cancel() {
    control.current?.abort()
    if (job.current)
      void api(path + '/audio/cancel/' + job.current, { method: 'POST', keepalive: true }).catch(
        () => {},
      )
    job.current = ''
  }
  useEffect(() => cancel, [])
  const draft = { ids, mode, minutes: target === 'custom' ? custom : Number(target) || null }
  const chapters = [...new Set(script?.segments.map((s) => s.chapter))]
  const selected = script?.segments.filter((s) => !excluded.includes(s.chapter)) ?? []
  const lines = selected.map((s) => ({ index: s.index, text: edits[s.index] ?? s.text }))
  const words = lines.reduce((n, s) => n + s.text.trim().split(/\s+/).filter(Boolean).length, 0)
  const estimate = (words * 60) / (145 * Math.pow(1.12, rate)) + (pause * lines.length) / 1000
  const podcast = mode === 'podcast'
  const voiceOptions = voices.map((v) => (
    <option key={v.name} value={v.name}>
      {v.name} · {v.culture} · {v.gender}
    </option>
  ))

  async function run(form?: FormData) {
    if (busy) return
    const request = new AbortController()
    control.current = request
    setError('')
    setBusy(form ? 'audio' : 'script')
    try {
      if (!form) {
        const data = await api<Script>(path + '/audio/script', {
          method: 'POST',
          signal: request.signal,
          body: JSON.stringify(draft),
        })
        if (!request.signal.aborted) {
          setEdits({})
          setExcluded([])
          setScript(data)
        }
      } else {
        const pairs = dictionary
          .split('\n')
          .filter((line) => line.trim())
          .map((line) => line.split('=').map((t) => t.trim()))
        if (pairs.some((pair) => pair.length !== 2 || !pair[0] || !pair[1])) {
          setError('Use one term = pronunciation per line.')
          return
        }
        job.current = crypto.randomUUID()
        const result = await api<{ id: number }>(path + '/audio', {
          method: 'POST',
          signal: request.signal,
          body: JSON.stringify({
            job: job.current,
            draft,
            title: form.get('title'),
            checksum: script?.checksum,
            script: lines,
            narrator: voice,
            host: podcast ? host : null,
            rate,
            pause,
            dictionary: Object.fromEntries(pairs),
            retain: form.has('retain'),
          }),
        })
        if (!request.signal.aborted) listen(result.id)
      }
    } catch (err) {
      if (!request.signal.aborted) setError(history.handleError(err))
    } finally {
      job.current = ''
      setBusy(undefined)
    }
  }
  return (
    <>
      <form
        className="panel exam-sheet quiz"
        onSubmit={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <fieldset
          disabled={!!busy}
          onChange={() => {
            setScript(undefined)
            setError('')
          }}
        >
          <div className="panel-title">
            <h2 className="workspace-heading">Prepare a script</h2>
            <button className="workspace-action" type="button" onClick={openBooks}>
              Manage files
            </button>
          </div>
          <p>
            Choose up to 12 files. Narration follows notebook import order. Summaries use excerpts
            from the original material.
          </p>
          {files.status}
          <div className="studio-files">
            {files.rows?.map((f) => (
              <label className="quiz-check" key={f.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(f.id)}
                  disabled={(!ids.includes(f.id) && ids.length >= 12) || (f.ocr && !f.corrected)}
                  onChange={(e) =>
                    setIds(e.target.checked ? [...ids, f.id] : ids.filter((id) => id !== f.id))
                  }
                />
                {f.filename}
                {f.ocr && !f.corrected ? ' · Check image text first' : ''}
              </label>
            ))}
          </div>
          <div className="quiz-options">
            <label>
              Audio format
              <select value={mode} onChange={(e) => setMode(e.target.value as keyof typeof modes)}>
                {Object.entries(modes).map(([k, name]) => (
                  <option key={k} value={k} disabled={k === 'podcast' && voices.length < 2}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Target duration
              <select value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">Full selection</option>
                {[5, 10, 15, 20, 30].map((n) => (
                  <option key={n} value={n}>
                    {n} minutes
                  </option>
                ))}
                <option value="custom">Custom</option>
              </select>
            </label>
            {target === 'custom' && (
              <label>
                Minutes
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={custom || ''}
                  required
                  onChange={(e) => setCustom(Number(e.target.value))}
                />
              </label>
            )}
          </div>
          <p>
            Targets use a 145 word-per-minute budget. Actual duration depends on the voice, script
            and pauses. Podcasts require two installed voices.
          </p>
          <button className="primary-button" disabled={!ids.length || !!script}>
            Prepare script
          </button>
        </fieldset>
      </form>
      {script && (
        <form
          className="panel exam-sheet quiz"
          onSubmit={(e) => {
            e.preventDefault()
            void run(new FormData(e.currentTarget))
          }}
        >
          <fieldset disabled={!!busy}>
            <div className="panel-title">
              <h2 className="workspace-heading">Review and record</h2>
              <strong role="status">
                {words} words · About {duration(estimate)}
              </strong>
            </div>
            {script.truncated && <p>Only the first segments that fit the budget are included.</p>}
            <div className="quiz-options">
              <label>
                Recording title
                <input
                  name="title"
                  type="text"
                  required
                  maxLength={200}
                  defaultValue={book.title.slice(0, 120) + ' · ' + modes[mode]}
                />
              </label>
              <label>
                Narrator
                <select value={voice} onChange={(e) => setVoice(e.target.value)}>
                  {voiceOptions}
                </select>
              </label>
              {podcast && (
                <label>
                  Host
                  <select value={host} onChange={(e) => setHost(e.target.value)}>
                    {voiceOptions}
                  </select>
                </label>
              )}
              <label>
                Speech rate · {rate > 0 ? '+' : ''}
                {rate}
                <input
                  type="range"
                  min={-5}
                  max={5}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                />
              </label>
              <label>
                Pause in milliseconds
                <input
                  type="number"
                  min={0}
                  max={3000}
                  value={pause}
                  onChange={(e) => setPause(Number(e.target.value))}
                />
              </label>
            </div>
            {podcast && voice === host && (
              <p role="alert">Choose different voices for the host and narrator.</p>
            )}
            <details>
              <summary>Pronunciation dictionary</summary>
              <p>
                One replacement per line, matching case. For Roman Urdu, edit the script or spell
                out pronunciation here. Urdu speech depends on a compatible installed voice.
              </p>
              <textarea
                aria-label="Pronunciation dictionary"
                rows={3}
                value={dictionary}
                onChange={(e) => setDictionary(e.target.value)}
                placeholder="CPU = C P U"
              />
            </details>
            <div className="studio-files">
              {chapters.map((c) => (
                <label key={c} className="quiz-check">
                  <input
                    type="checkbox"
                    checked={!excluded.includes(c)}
                    onChange={(e) =>
                      setExcluded(
                        e.target.checked ? excluded.filter((a) => a !== c) : [...excluded, c],
                      )
                    }
                  />
                  {c}
                </label>
              ))}
            </div>
            <p>
              Review each line and its source. Edited wording is your own and is marked in the
              transcript.
            </p>
            <div className="script-lines">
              {selected.map((s) => (
                <div key={s.index}>
                  <label>
                    {s.speaker === 1 ? 'Narrator' : 'Host'} · {s.label}
                    <textarea
                      rows={2}
                      maxLength={3200}
                      required
                      value={edits[s.index] ?? s.text}
                      onChange={(e) => setEdits({ ...edits, [s.index]: e.target.value })}
                    />
                  </label>
                  <details>
                    <summary>Source passage {s.index + 1}</summary>
                    <p>{s.quote}</p>
                  </details>
                </div>
              ))}
            </div>
            <label className="quiz-check">
              <input name="retain" type="checkbox" required />
              Save the MP3 and transcript in My Library. Changing or removing a linked source
              removes the recording.
            </label>
            <button className="primary-button" disabled={!words || (podcast && host === voice)}>
              Generate and save MP3
            </button>
          </fieldset>
        </form>
      )}
      {busy && (
        <div className="panel exam-sheet" role="status">
          {busy === 'script'
            ? 'Selecting passages…'
            : 'Synthesizing and verifying MP3 files locally…'}
          <button className="workspace-action ml-4" onClick={cancel}>
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  )
}
