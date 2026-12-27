import { useEffect, useRef, useState } from 'react'
import { ArrowRight, List, ListTree, LoaderCircle } from 'lucide-react'
import { api, ApiError, errorMessage } from './api'
import SummaryView from './SummaryView'
import JobQueue from './JobQueue'
import Repair from './Repair'
import Adaptive from './Adaptive'
import type { TextPreview } from './useTextPreview'
import type { History, Length, Note, Result, Style } from './useSavedNotes'

export default function SummaryWorkspace({
  preview,
  file,
  history,
  onLogout,
  notebook,
  notebookId,
  academic = false,
}: {
  preview?: TextPreview
  file: File | null
  history: History
  onLogout: () => void
  notebook?: string
  notebookId?: number
  academic?: boolean
}) {
  const [adaptive, setAdaptive] = useState(false)
  const [length, setLength] = useState<Length>('medium')
  const [style, setStyle] = useState<Style>('bullet_points')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Note>()
  const current = useRef<AbortController | null>(null)
  const animation = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = animation.current
    if (!busy || !node || !('IntersectionObserver' in window)) return
    let onscreen = false
    const update = () => node.classList.toggle('offscreen', document.hidden || !onscreen)
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting
      update()
    })
    document.addEventListener('visibilitychange', update)
    observer.observe(node)
    return () => {
      document.removeEventListener('visibilitychange', update)
      observer.disconnect()
    }
  }, [busy])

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
      const title = notebook ?? (file ? preview.filename.replace(/\.[^.]+$/, '').slice(0, 200) : '')
      const started = performance.now()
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
          duration_ms: Math.round(performance.now() - started),
          content: summary,
          length,
          style,
          title: title || Array.from(firstLine).slice(0, 75).join('') || 'Untitled notes',
          source_type: notebook ? 'notebook' : file ? 'file' : 'paste',
          notebook_id: notebookId,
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
      {academic && (
        <div className="source-toggle my-4" role="group" aria-label="Summary mode">
          <button aria-pressed={!adaptive} disabled={busy} onClick={() => setAdaptive(false)}>
            Standard Summary
          </button>
          <button aria-pressed={adaptive} disabled={busy} onClick={() => setAdaptive(true)}>
            Smart Adaptive Summary
          </button>
        </div>
      )}
      {adaptive ? (
        preview ? (
          <Adaptive
            key={preview.text}
            simple
            preview={preview}
            history={history}
            note={{
              title: notebook ?? preview.filename ?? 'Study notes',
              content: '',
              source_type: notebookId ? 'notebook' : file ? 'file' : 'paste',
              notebook_id: notebookId,
              filename: file?.name ?? null,
              file_size: file?.size ?? null,
              source_word_count: preview.word_count,
              source_character_count: preview.character_count,
              source_snippet: Array.from(preview.text.slice(0, 1000)).slice(0, 500).join(''),
              style: 'bullet_points',
              length: null,
              engine_used: 'extractive',
              chunk_count: null,
              compression_ratio: null,
              key_terms: [],
              key_takeaways: [],
            }}
          />
        ) : (
          <p>Upload a document or paste text to start.</p>
        )
      ) : (
        <>
          <section aria-label="Summary settings" className="settings panel">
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
                <div className="source-toggle style-options">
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
                {busy ? 'Generating…' : 'Generate Summary'}
                {busy ? (
                  <LoaderCircle className="animate-spin" size={18} />
                ) : (
                  <ArrowRight size={18} />
                )}
              </button>
            </div>
            {busy && (
              <div className="processing">
                <div ref={animation} className="compressing" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <p role="status">Summarizing locally. Long documents can take several minutes.</p>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    current.current?.abort()
                    setBusy(false)
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
            {error && (
              <p className="error mt-4" role="alert">
                Could not generate a summary. {error}
              </p>
            )}
            {!academic && !notebook && (
              <JobQueue
                preview={preview}
                file={file}
                history={history}
                length={length}
                style={style}
              />
            )}
          </section>
          {result && <SummaryView source={preview?.text} note={result} history={history} />}
          {result && preview && <Repair note={result} preview={preview} history={history} />}
          {!academic && result && preview && (
            <Adaptive note={result} preview={preview} history={history} />
          )}
        </>
      )}
    </>
  )
}
