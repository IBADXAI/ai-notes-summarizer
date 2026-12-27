import { useEffect, useState } from 'react'
import { request } from './api'
import type { History } from './useSavedNotes'

export default function AudioNotes({ history }: { history: History }) {
  const [id, setId] = useState('')
  const [url, setUrl] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const notes = history.notes?.filter((note) => note.engine_used !== null)
  const selected = notes?.find((note) => String(note.id) === id)
  const [requestState, setRequest] = useState<AbortController>()
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  useEffect(() => () => requestState?.abort(), [requestState])
  async function generate() {
    if (!selected || pending) return
    const controller = new AbortController()
    setRequest(controller)
    setPending(true)
    setError('')
    setUrl('')
    try {
      const data = await request('/summaries/' + selected.id + '/audio', {
        method: 'POST',
        signal: controller.signal,
      })
      const blob = await data.blob()
      if (!controller.signal.aborted) setUrl(URL.createObjectURL(blob))
    } catch (err) {
      if (!controller.signal.aborted) setError(history.handleError(err))
    } finally {
      if (!controller.signal.aborted) setPending(false)
    }
  }
  return (
    <section className="exam">
      <h1 className="page-title">
        Audio Notes<span>.</span>
      </h1>
      <div className="panel academic-card mt-4">
        {history.loadError ? (
          <p role="alert">{history.loadError}</p>
        ) : !notes ? (
          <p role="status">Loading summaries…</p>
        ) : notes.length === 0 ? (
          <p>Save a generated summary in AI Summarizer first.</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void generate()
            }}
          >
            <label className="block">
              Saved summary
              <select
                className="mt-2 block"
                value={id}
                disabled={pending}
                onChange={(e) => {
                  setId(e.target.value)
                  setUrl('')
                  setError('')
                }}
              >
                <option value="">Choose a summary</option>
                {notes.map((note) => (
                  <option key={note.id} value={note.id}>
                    {note.title}
                  </option>
                ))}
              </select>
            </label>
            <p className="my-3">
              English voice · Up to 6,000 characters. Download the MP3 before leaving this tab.
            </p>
            <button className="primary-button" disabled={pending || !selected}>
              Generate MP3
            </button>
          </form>
        )}
        {pending && (
          <p role="status" className="mt-4">
            Generating English audio locally…
          </p>
        )}
        {error && (
          <p className="error my-3" role="alert">
            {error}
          </p>
        )}
        {url && (
          <>
            <audio className="my-4" aria-label="Summary audio" controls src={url} />
            <a className="text-link" href={url} download="nukta-summary.mp3">
              Download MP3
            </a>
          </>
        )}
      </div>
    </section>
  )
}
