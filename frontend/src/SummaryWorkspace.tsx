import { useEffect, useRef, useState } from 'react'
import { List, ListTree, LoaderCircle, Sparkles } from 'lucide-react'
import { api, ApiError, errorMessage } from './api'
import SummaryView from './SummaryView'
import type { TextPreview } from './useTextPreview'
import type { History, Length, Note, Result, Style } from './useSavedNotes'

export default function SummaryWorkspace({
  preview,
  file,
  history,
  onLogout,
}: {
  preview?: TextPreview
  file: File | null
  history: History
  onLogout: () => void
}) {
  const [length, setLength] = useState<Length>('medium')
  const [style, setStyle] = useState<Style>('bullet_points')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Note>()
  const current = useRef<AbortController | null>(null)

  useEffect(() => {
    setResult(undefined)
    setError('')
    setBusy(false)
    return () => current.current?.abort()
  }, [preview, length, style])

  async function generate() {
    if (busy || !preview) return
    const controller = new AbortController()
    current.current = controller
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      const title = file ? preview.filename.replace(/\.[^.]+$/, '').slice(0, 200) : ''
      const data = await api<Result>('/summarize', {
        method: 'POST',
        body: JSON.stringify({ text: preview.text, title, length, style }),
        signal: controller.signal,
      })
      if (!controller.signal.aborted) {
        const { summary, ...details } = data
        const firstLine = preview.text.split(/[\n.!?]/, 1)[0].trim()
        setResult({
          ...details,
          content: summary,
          length,
          style,
          title: title || Array.from(firstLine).slice(0, 75).join('') || 'Untitled notes',
          source_type: file ? 'file' : 'paste',
          filename: file?.name ?? null,
          file_size: file?.size ?? null,
          source_snippet: Array.from(preview.text.slice(0, 1000)).slice(0, 500).join(''),
          source_word_count: preview.word_count,
          source_character_count: preview.character_count,
        })
      }
    } catch (err) {
      if (controller.signal.aborted) return
      if (err instanceof ApiError && err.status === 401) onLogout()
      else setError(errorMessage(err))
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <>
      <section aria-label="Summary settings" className="workspace-card mt-6 p-5 sm:p-6">
        <div className="summary-controls">
          <fieldset disabled={busy}>
            <legend>Summary Length</legend>
            <div className="source-toggle grid-cols-3">
              {(['short', 'medium', 'long'] as const).map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={length === option}
                  onClick={() => setLength(option)}
                >
                  {option[0].toUpperCase() + option.slice(1)}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={busy}>
            <legend>Summary Style</legend>
            <div className="source-toggle grid-cols-[5fr_7fr]">
              <button
                type="button"
                aria-pressed={style === 'bullet_points'}
                onClick={() => setStyle('bullet_points')}
              >
                <List /> Bullet Points
              </button>
              <button
                type="button"
                aria-pressed={style === 'structured_headings'}
                onClick={() => setStyle('structured_headings')}
              >
                <ListTree /> Structured Headings
              </button>
            </div>
          </fieldset>
          <button
            type="button"
            className="primary-button generate-button"
            disabled={busy || !preview}
            onClick={generate}
          >
            {busy ? <LoaderCircle className="animate-spin" size={18} /> : <Sparkles size={18} />}
            {busy ? 'Generating…' : 'Generate Summary'}
          </button>
        </div>
        {busy && (
          <p role="status" className="mt-4 text-sm text-muted">
            Summarizing locally. Long documents can take several minutes.
          </p>
        )}
        {error && (
          <p className="error mt-4" role="alert">
            Could not generate a summary. {error}
          </p>
        )}
      </section>
      {result && <SummaryView note={result} history={history} />}
    </>
  )
}
