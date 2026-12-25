import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import type { History, Length, Note, Result, Style } from './useSavedNotes'
import type { TextPreview } from './useTextPreview'
import SummaryView from './SummaryView'
import Modal from './Modal'

type Job = {
  id: string
  title: string
  state: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'interrupted'
  attempt: number
  error: string | null
}
type Page = { items: Job[]; more: boolean; retention_hours: number }
type Detail = Job & {
  submission: {
    source: { text: string; length: Length; style: Style }
    filename: string | null
    file_size: number | null
  }
  result: Result
}
const active = (job: Job) => job.state === 'processing' || job.state === 'queued'

function resultNote(job: Detail): Note {
  const { summary, ...other } = job.result
  const { source, filename, file_size } = job.submission
  return {
    ...other, title: job.title, content: summary, length: source.length, style: source.style,
    source_type: filename ? 'file' : 'paste', filename, file_size,
    source_word_count: source.text.match(/\S+/g)?.length ?? 0,
    source_character_count: Array.from(source.text).length,
    source_snippet: Array.from(source.text.slice(0, 1000)).slice(0, 500).join(''),
  }
}

export default function JobQueue({ history, preview, file, length, style }: {
  history: History
  preview?: TextPreview
  file: File | null
  length: Length
  style: Style
}) {
  const [open, setOpen] = useState(false)
  const section = useRef<HTMLDetailsElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!open) return
    const panel = section.current?.closest('[role="tabpanel"]')
    const update = () => setVisible(!document.hidden && !panel?.hasAttribute('hidden'))
    const observer = new MutationObserver(update)
    if (panel) observer.observe(panel, { attributeFilter: ['hidden'] })
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [open])
  const [page, setPage] = useState<Page>()
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [consent, setConsent] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Detail>()
  const [deleting, setDeleting] = useState<Job>()
  const refresh = () => setRevision((v) => v + 1)
  useEffect(() => setConsent(false), [preview, open])
  useEffect(() => {
    if (!open || !visible) return
    const controller = new AbortController()
    const { signal } = controller
    let timer: number
    async function load() {
      try {
        const data = await api<Page>('/jobs?limit=5&offset=' + offset, { signal })
        if (signal.aborted) return
        if (!data.items.length && offset) {
          setOffset(Math.max(0, offset - 5))
          return
        }
        setPage(data)
        if (data.items.some(active)) timer = window.setTimeout(load, 1500)
      } catch (err) {
        if (!signal.aborted) setError(history.handleError(err))
      }
    }
    void load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [open, visible, offset, revision, history.handleError])

  async function act(action: 'add' | 'open' | 'cancel' | 'retry' | 'delete', job?: Job) {
    setPending(true)
    setError('')
    const path = '/jobs/' + job?.id
    try {
      if (action === 'add' && preview && consent) {
        const title = (file ? preview.filename.replace(/\.[^.]+$/, '') : preview.text.split('\n', 1)[0])
        await api('/jobs', {
          method: 'POST',
          body: JSON.stringify({
            retain_source: true, filename: file?.name, file_size: file?.size,
            source: { text: preview.text, title: Array.from(title).slice(0, 150).join(''), length, style },
          }),
        })
        setConsent(false)
        setOffset(0)
      } else if (action === 'open') {
        setResult(await api<Detail>(path))
      } else if (action === 'delete') {
        await api(path, { method: 'DELETE' })
      } else if (action === 'retry' || action === 'cancel') {
        await api(path + '/' + action, { method: 'POST' })
      }
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setDeleting(undefined)
      setPending(false)
      refresh()
    }
  }

  return (
    <details ref={section} className="job-queue" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Background summaries</summary>
      {open && <>
        <p>Queue a summary to keep working. You can return here after signing in again.</p>
        {error && <p className="error" role="alert">{error}{' '}
          <button className="text-link" onClick={() => { setError(''); refresh() }}>Refresh</button>
        </p>}
        {!page && !error && <p role="status">Checking the queue…</p>}
        {page && <>
          {preview && <div className="queue-row">
            <label>
              <input type="checkbox" checked={consent} disabled={pending}
                onChange={(e) => setConsent(e.target.checked)} />{' '}
              Keep this full source and result locally for retry and review.
              Finished jobs expire after {page.retention_hours} hours.
            </label>
            <button className="secondary-button" disabled={!consent || pending}
              onClick={() => act('add')}>Add to queue</button>
          </div>}
          {!page.items.length && <p>No background summaries yet.</p>}
          {page.items.map((job) => (
            <div className="queue-row" key={job.id}>
              <div>
                <strong>{job.title}</strong>
                <p role="status">{job.state} · attempt {job.attempt}</p>
                {job.error && <p className="error">{job.error}</p>}
              </div>
              {active(job) ? (
                <button className="workspace-action" disabled={pending}
                  onClick={() => act('cancel', job)}>Cancel job</button>
              ) : <>
                {job.state === 'completed'
                  ? <button className="workspace-action" disabled={pending}
                      onClick={() => act('open', job)}>Read summary</button>
                  : <button className="workspace-action" disabled={pending}
                      onClick={() => act('retry', job)}>Retry job</button>}
                <button className="workspace-action" disabled={pending}
                  onClick={() => setDeleting(job)}>Remove job</button>
              </>}
            </div>
          ))}
          {offset > 0 && <button className="workspace-action" onClick={() => setOffset(offset - 5)}>Newer jobs</button>}
          {page.more && <button className="workspace-action" onClick={() => setOffset(offset + 5)}>Older jobs</button>}
        </>}
        {pending && <p role="status">Updating…</p>}
        {result && <Modal title={result.title} close={() => setResult(undefined)}>
          <SummaryView note={resultNote(result)} source={result.submission.source.text} history={history} />
        </Modal>}
        {deleting && <Modal title="Remove background summary?" size="small"
          locked={pending} close={() => setDeleting(undefined)}>
          <p>Remove this job, its source and result. Separately saved notes stay in My Library.</p>
          <button className="primary-button mt-4" disabled={pending}
            onClick={() => act('delete', deleting)}>Confirm removal</button>
        </Modal>}
      </>}
    </details>
  )
}
