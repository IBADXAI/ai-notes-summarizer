import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Cpu,
  Layers,
  List,
  ListTree,
  LoaderCircle,
  Minimize2,
  Sparkles,
} from 'lucide-react'
import { api, ApiError, errorMessage } from './api'
import CopyButton from './CopyButton'
import type { TextPreview } from './useTextPreview'

type Length = 'short' | 'medium' | 'long'
type Style = 'bullet_points' | 'structured_headings'
type Result = {
  summary: string
  key_terms: { term: string; definition: string }[]
  key_takeaways: string[]
  engine_used: 'ollama' | 'extractive'
  chunk_count: number
  compression_ratio: number
}

function Results({ result, style }: { result: Result; style: Style }) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [result])

  return (
    <>
      <section
        className="workspace-card mt-6 p-5 sm:p-6"
        ref={panel}
        aria-labelledby="generated-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="generated-heading" className="workspace-heading">
            <Sparkles aria-hidden="true" />
            Generated Summary
          </h2>
          <CopyButton text={result.summary} />
        </div>
        <div className="summary-badges">
          <span>
            <Cpu />
            {result.engine_used === 'ollama' ? 'Local Ollama' : 'Local extractive'}
          </span>
          <span>
            <Layers />
            {result.chunk_count} {result.chunk_count === 1 ? 'chunk' : 'chunks'}
          </span>
          <span title="Summary word count divided by source word count">
            <Minimize2 />
            {(result.compression_ratio * 100).toLocaleString(undefined, {
              maximumFractionDigits: 1,
            })}
            % of source
          </span>
        </div>
        <div
          className="mt-5 text-[0.96rem] leading-relaxed wrap-anywhere text-secondary"
          dir="auto"
        >
          {style === 'bullet_points' ? (
            <ul className="ms-5 list-disc space-y-2 marker:text-accent">
              {result.summary.split('\n').map((line, index) => (
                <li key={index} className="ps-1">
                  {line.replace(/^- /, '')}
                </li>
              ))}
            </ul>
          ) : (
            result.summary.split('\n\n').map((section, index) => {
              const [heading, ...body] = section.split('\n')
              return (
                <div key={index} className="mt-4">
                  <h3 className="mb-1 font-semibold text-ink">{heading.replace(/^## /, '')}</h3>
                  <p>{body.join(' ')}</p>
                </div>
              )
            })
          )}
        </div>
      </section>
      <section className="workspace-card mt-6 p-5 sm:p-6" aria-labelledby="insights-heading">
        <h2 id="insights-heading" className="workspace-heading">
          <BookOpen aria-hidden="true" />
          Key Terms &amp; Important Points
        </h2>
        <div className="mt-5 grid gap-7 border-t border-line pt-5 wrap-anywhere md:grid-cols-2">
          <div>
            <h3 className="mb-4 font-semibold">Key Terms</h3>
            <dl className="space-y-4 text-sm leading-relaxed">
              {result.key_terms.map(({ term, definition }) => (
                <div key={term}>
                  <dt className="font-semibold text-accent" dir="auto">
                    {term}
                  </dt>
                  <dd className="text-secondary" dir="auto">
                    {definition}
                  </dd>
                </div>
              ))}
            </dl>
            {!result.key_terms.length && (
              <p className="text-sm text-muted">No terms with enough context to define.</p>
            )}
          </div>
          <div className="border-line md:border-l md:pl-7">
            <h3 className="mb-4 font-semibold">Important Points</h3>
            <ol className="space-y-4 text-sm leading-relaxed text-secondary">
              {result.key_takeaways.map((point, index) => (
                <li className="flex items-start gap-3" key={index}>
                  <span
                    aria-hidden="true"
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-bold text-accent"
                  >
                    {index + 1}
                  </span>
                  <span dir="auto">{point}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </>
  )
}

export default function SummaryWorkspace({
  preview,
  onLogout,
}: {
  preview?: TextPreview
  onLogout: () => void
}) {
  const [length, setLength] = useState<Length>('medium')
  const [style, setStyle] = useState<Style>('bullet_points')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result>()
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
      const title =
        preview.filename === 'pasted-text.txt'
          ? ''
          : preview.filename.replace(/\.[^.]+$/, '').slice(0, 200)
      const data = await api<Result>('/summarize', {
        method: 'POST',
        body: JSON.stringify({ text: preview.text, title, length, style }),
        signal: controller.signal,
      })
      if (!controller.signal.aborted) setResult(data)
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
      {result && <Results result={result} style={style} />}
    </>
  )
}
