import { useEffect, useRef, useState } from 'react'
import { PackageOpen, ShieldCheck, FileDown } from 'lucide-react'
import { api, request } from './api'
import type { History } from './useSavedNotes'
import { type Book, type Source, useRows } from './Notebooks'
import './exam.css'
import './exchange.css'

const base = '/exchange'
type Pack = {
  format: string
  token: string
  kind: 'concept' | 'notes'
  title: string
  text: string
  subject: string
  community: string
  alias: string
  reference: string
}
type Quality = {
  words: number
  sentences: number
  longest: number
  example: boolean
  mentions: boolean
}
type Preview = {
  digest: string
  raw: string
  flags: string[]
  possible_name: boolean
  quality: Quality
}
type Votes = {
  helpful: number
  reports: number
  verified: boolean
  blocked: boolean
  withdrawn: boolean
}
type Inspected = Votes & {
  digest: string
  pack: Pack
  quality: Quality
  possible_name: boolean
  duplicate: boolean
  local_match: string
  conflict: boolean
  overlap: string[]
  limited: boolean
}
type Item = Votes & {
  id: number
  notebook_id: number | null
  state: string
  pack: Pack | null
  created: string
  feedback: string
  verdict: string
}
type Shelf = { items: Item[]; points: number; teacher: boolean }
type Run = (label: string, work: (signal: AbortSignal) => Promise<void>, cancel?: boolean) => void
const post = (data: unknown, signal: AbortSignal) => ({
  method: 'POST',
  body: JSON.stringify(data),
  signal,
})
const sharing = {
  private: 'Private',
  concept: 'Share a concept',
  notes: 'Share complete notes',
  read: 'Import a pack',
}
type Mode = keyof typeof sharing
type Props = { history: History; openBooks: () => void }

function Metrics({ quality: q }: { quality: Quality }) {
  return (
    <p>
      {q.words} words · {q.sentences} sentences · Longest sentence {q.longest} words.{' '}
      {q.mentions ? 'Title appears in the text.' : 'Check topic coverage.'}{' '}
      {q.example ? 'Example wording detected.' : 'No explicit example found.'} Check clarity and the
      reference yourself.
    </p>
  )
}

function Trust({ votes: v }: { votes: Votes }) {
  return (
    <p>
      {v.withdrawn
        ? 'Withdrawn'
        : v.blocked
          ? 'Blocked by a local teacher'
          : v.verified
            ? 'Verified by a local teacher'
            : 'Unverified'}{' '}
      · {v.helpful} helpful votes · {v.reports} reports
    </p>
  )
}

export default function Exchange({ history, openBooks }: Props) {
  const library = useRows<Book>('/notebooks', history)
  const [choice, choose] = useState<number>()
  const [mode, setMode] = useState<Mode>('private')
  const [shelf, setShelf] = useState<Shelf>()
  const [busy, wait] = useState('')
  const [cancel, allowCancel] = useState(false)
  const [notice, say] = useState('')
  const [error, fail] = useState('')
  const active = useRef<AbortController | null>(null)
  const book = library.rows?.find((b) => b.id === choice) ?? library.rows?.[0]
  const [tag, filter] = useState('')
  useEffect(() => {
    const job = new AbortController()
    api<Shelf>(base, { signal: job.signal })
      .then((result) => {
        if (!job.signal.aborted) setShelf(result)
      })
      .catch((err) => {
        if (!job.signal.aborted) fail(history.handleError(err))
      })
    return () => {
      job.abort()
      active.current?.abort()
    }
  }, [history.handleError])
  async function run(label: string, work: (signal: AbortSignal) => Promise<void>, cancel = false) {
    if (active.current) return
    const job = new AbortController()
    active.current = job
    wait(label)
    allowCancel(cancel)
    fail('')
    say('')
    try {
      await work(job.signal)
    } catch (err) {
      if (job.signal.aborted) say('Cancelled.')
      else fail(err instanceof RangeError ? err.message : history.handleError(err))
    } finally {
      wait('')
      active.current = null
    }
  }
  async function refresh(signal: AbortSignal) {
    const result = await api<Shelf>(base, { signal })
    if (!signal.aborted) setShelf(result)
  }
  async function done(message: string, signal: AbortSignal) {
    if (signal.aborted) return
    setMode('private')
    say(message)
    filter('')
    await refresh(signal)
  }
  const matches = shelf?.items.filter(
    (i) => !tag || [i.pack?.subject, i.pack?.community].includes(tag),
  )
  function change(item: Item, action: string) {
    const id = base + '/' + item.id
    const remove = action === 'remove',
      revoke = action === 'revoke'
    if (
      (remove || revoke) &&
      !window.confirm(
        (revoke ? 'Revoke this contribution' : 'Remove this record') +
          '? This cannot erase exported files. ' +
          (item.state === 'approved'
            ? 'This blocks the exact pack on this installation.'
            : 'Any associated feedback or moderation decision will also be removed.'),
      )
    )
      return
    run('Updating record', async (signal) => {
      if (remove) await api(id, { method: 'DELETE', signal })
      else if (revoke) await api(id + '/revoke', { method: 'POST', signal })
      else await api(id + '/review', post({ action }, signal))
      await refresh(signal)
      say('Record updated.')
    })
  }
  function download(id: number) {
    run(
      'Preparing file',
      async (signal) => {
        const response = await request(base + '/' + id + '/download', { signal })
        const blob = await response.blob()
        if (signal.aborted) return
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = 'nukta-pack.json'
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
        say('Download started. Keep the file private until you choose a recipient.')
      },
      true,
    )
  }

  return (
    <section className="exam exchange quiz">
      <h1 className="page-title">
        Knowledge Exchange<span>.</span>
      </h1>
      <div className="panel exam-sheet">
        <h2 className="exchange-heading">
          <ShieldCheck size={22} />
          Manual exchange
        </h2>
        <p>
          Files stay on this device until you transfer them. Withdrawal here cannot erase offline
          copies. Each pack contains one reviewed item.
        </p>
        {library.status}
        <fieldset disabled={!!busy || !shelf}>
          <div className="quiz-options">
            <label>
              Sharing option
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value as Mode)
                  say('')
                  fail('')
                }}
              >
                {Object.entries(sharing).map(([id, title]) => (
                  <option value={id} key={id}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            {mode !== 'private' && book && (
              <label>
                Notebook
                <select
                  value={book.id}
                  onChange={(e) => {
                    choose(Number(e.target.value))
                    fail('')
                    say('')
                  }}
                >
                  {library.rows?.map((b) => (
                    <option value={b.id} key={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {mode === 'private' ? (
            <p>
              New material is private. Previously approved packs stay in your history until you
              revoke or remove them.
            </p>
          ) : !book ? (
            <button className="text-link" onClick={openBooks}>
              Create a notebook first
            </button>
          ) : mode === 'read' ? (
            <Import key={book.id} book={book} run={run} done={done} />
          ) : (
            <Prepare
              key={book.id + mode}
              kind={mode}
              book={book}
              history={history}
              run={run}
              done={done}
            />
          )}
        </fieldset>
      </div>
      {busy ? (
        <p role="status">
          {busy}…{' '}
          {cancel && (
            <button className="text-link" onClick={() => active.current?.abort()}>
              Cancel
            </button>
          )}
        </p>
      ) : !shelf && !error ? (
        <p role="status">Loading history…</p>
      ) : (
        notice && <p role="status">{notice}</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          {!shelf && (
            <button className="text-link" onClick={() => run('Loading history', refresh, true)}>
              Retry
            </button>
          )}
        </p>
      )}
      {shelf && (
        <fieldset disabled={!!busy} className="panel exam-sheet">
          <h2 className="exchange-heading">
            <PackageOpen size={22} />
            Exchange history
          </h2>
          <p>
            {shelf.points} contribution {shelf.points === 1 ? 'point' : 'points'}{' '}
            {shelf.points >= 3 ? ' · Helpful contributor' : ''} · One point per helpful vote on
            active contributions. Three earns a badge. Local votes and reports do not establish
            accuracy.
          </p>
          {shelf.items.length === 0 ? (
            <p>Approved packs and decisions on imports appear here.</p>
          ) : (
            <>
              <div className="quiz-options">
                <label>
                  Subject or community
                  <select value={tag} onChange={(e) => filter(e.target.value)}>
                    <option value="">All groups</option>
                    {[
                      ...new Set(
                        shelf.items.flatMap((i) =>
                          i.pack ? [i.pack.subject, i.pack.community] : [],
                        ),
                      ),
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="text-link"
                  onClick={() => {
                    filter('')
                    void run('Refreshing history', refresh, true)
                  }}
                >
                  Refresh history
                </button>
              </div>
              {!matches?.length && <p>No records in this group. Choose All groups.</p>}
              {matches?.map((item) => (
                <details key={item.id}>
                  <summary>
                    {item.pack?.title ?? 'Pack #' + item.id} · {item.state}
                    {item.withdrawn ? ' · withdrawn' : item.blocked ? ' · blocked' : ''}
                  </summary>
                  <p>
                    {item.created.slice(0, 10)} ·{' '}
                    {item.notebook_id
                      ? library.rows?.find((b) => b.id === item.notebook_id)?.title
                      : 'Contribution'}
                  </p>
                  {item.pack && (
                    <>
                      <Material pack={item.pack} />
                      <Trust votes={item} />
                    </>
                  )}
                  {item.state === 'approved' && (
                    <div className="quiz-actions">
                      {item.pack && (
                        <button className="workspace-action" onClick={() => download(item.id)}>
                          <FileDown size={16} />
                          Download pack
                        </button>
                      )}
                      <button className="text-link" onClick={() => change(item, 'revoke')}>
                        Revoke
                      </button>
                    </div>
                  )}
                  {item.state === 'accepted' && (
                    <>
                      <p>
                        Feedback is counted anonymously for this exact file on this installation.
                        Reporting flags the file for review by a local teacher who imports it.
                      </p>
                      <div className="quiz-actions">
                        {item.pack && (
                          <>
                            <button
                              aria-pressed={item.feedback === 'helpful'}
                              className="workspace-action"
                              onClick={() => change(item, 'helpful')}
                            >
                              Helpful
                            </button>
                            <button
                              aria-pressed={item.feedback === 'report'}
                              className="workspace-action"
                              onClick={() => change(item, 'report')}
                            >
                              Report content
                            </button>
                          </>
                        )}
                        {item.feedback && (
                          <button className="text-link" onClick={() => change(item, 'clear')}>
                            Clear feedback
                          </button>
                        )}
                      </div>
                      {shelf.teacher && !item.withdrawn && (
                        <div className="quiz-actions">
                          Teacher review
                          {item.pack && (
                            <>
                              <button
                                className="text-link"
                                onClick={() => change(item, 'verified')}
                              >
                                Verify
                              </button>
                              <button
                                className="text-link"
                                onClick={() => {
                                  if (window.confirm('Block this pack on this installation?'))
                                    change(item, 'blocked')
                                }}
                              >
                                Block pack
                              </button>
                            </>
                          )}
                          {item.verdict && (
                            <button
                              className="text-link"
                              onClick={() => change(item, 'unverified')}
                            >
                              Clear verdict
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  <button className="text-link mt-5" onClick={() => change(item, 'remove')}>
                    Remove record
                  </button>
                </details>
              ))}
            </>
          )}
        </fieldset>
      )}
    </section>
  )
}

function Material({ pack: p }: { pack: Pack }) {
  return (
    <article className="pack-body">
      <strong>{p.title}</strong>
      <p>
        {p.kind === 'notes' ? 'Complete notes' : 'Concept'} · {p.subject} · {p.community} ·{' '}
        {p.alias} (unconfirmed alias)
      </p>
      <blockquote>{p.text}</blockquote>
      <p>Reference · {p.reference}</p>
      <small>Pack {p.token}</small>
    </article>
  )
}
type ActionProps = {
  book: Book
  run: Run
  done: (message: string, signal: AbortSignal) => Promise<void>
}
function Prepare({
  book,
  history,
  kind,
  run,
  done,
}: ActionProps & { history: History; kind: Pack['kind'] }) {
  const path = '/notebooks/' + book.id + '/sources'
  const files = useRows<Source>(path, history)
  const [pack, write] = useState<Pack>(() => ({
    format: 'nukta-1',
    token: crypto.randomUUID(),
    kind,
    title: '',
    text: '',
    subject: '',
    community: 'Study group',
    alias: 'Anonymous',
    reference: '',
  }))
  const [preview, show] = useState<Preview>()
  const [source, setSource] = useState('')
  const [parts, setParts] = useState<{ text: string; locator: string }[]>([])
  const [rights, setRights] = useState(false)
  const [consent, allow] = useState(false)
  function edit(changes: Partial<Pack>) {
    write({ ...pack, ...changes })
    show(undefined)
    setRights(false)
    allow(false)
  }
  function loadSource(id: string) {
    setSource(id)
    setParts([])
    if (!id) return
    run(
      'Reading selected source',
      async (signal) => {
        const result = await api<{ parts: { text: string; locator: string }[] }>(path + '/' + id, {
          signal,
        })
        if (!signal.aborted) setParts(result.parts)
      },
      true,
    )
  }
  function check() {
    run(
      'Checking material',
      async (signal) => {
        const result = await api<Preview>(base + '/preview', post(pack, signal))
        if (!signal.aborted) show(result)
      },
      true,
    )
  }
  function approve() {
    if (!preview) return
    run('Approving this snapshot', async (signal) => {
      await api(base + '/approve', post({ pack, digest: preview.digest, rights, consent }, signal))
      await done('Pack approved. Open its history entry to download the exact file.', signal)
    })
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        check()
      }}
    >
      <p>
        Use your own wording or copy the selected source into the editor. Remove names, IDs, private
        details and metadata. Paraphrasing can still reveal personal information.
      </p>
      {files.status}
      <div className="quiz-options">
        <label>
          Source
          <select value={source} onChange={(e) => loadSource(e.target.value)}>
            <option value="">Enter material manually</option>
            {files.rows
              ?.filter((f) => !f.ocr || f.corrected)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.filename}
                </option>
              ))}
          </select>
        </label>
        {!!parts.length &&
          (kind === 'concept' ? (
            <label>
              Passage to copy
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value !== '') edit({ text: parts[Number(e.target.value)].text })
                }}
              >
                <option value="">Choose a passage</option>
                {parts.map((p, i) => (
                  <option key={i} value={i}>
                    {p.locator} · {p.text.slice(0, 52)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <button
              type="button"
              className="workspace-action"
              onClick={() => edit({ text: parts.map((p) => p.text).join('\n') })}
            >
              Copy full text into editor
            </button>
          ))}
      </div>
      <div className="quiz-options">
        {(['title', 'subject', 'community', 'alias'] as const).map((k) => (
          <label key={k}>
            {
              {
                title: 'Topic',
                subject: 'Subject',
                community: 'Community or university group',
                alias: 'Public alias',
              }[k]
            }
            <input
              required
              type="text"
              minLength={2}
              maxLength={k === 'alias' ? 32 : 90}
              value={pack[k]}
              onChange={(e) => edit({ [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        Supporting reference
        <input
          type="text"
          required
          minLength={3}
          maxLength={250}
          placeholder="Public title, chapter and page"
          value={pack.reference}
          onChange={(e) => edit({ reference: e.target.value })}
        />
      </label>
      <label>
        Material to share
        <textarea
          rows={6}
          required
          minLength={12}
          value={pack.text}
          onChange={(e) => edit({ text: e.target.value })}
        />
      </label>
      <p>
        {pack.text.length.toLocaleString()} / {kind === 'notes' ? '32,000' : '3,000'} characters ·
        Changing notebook or sharing option closes this draft.
      </p>
      <button
        className="primary-button"
        disabled={pack.text.length > (kind === 'notes' ? 32000 : 3000)}
      >
        Check and preview
      </button>
      {preview && (
        <section className="pack-preview">
          <h2 className="panel-title">Exact file preview</h2>
          <pre>{preview.raw}</pre>
          <Metrics quality={preview.quality} />
          {preview.possible_name && (
            <p role="alert">
              Possible name detected. Check every capitalized phrase, including the title.
            </p>
          )}
          {preview.flags.length ? (
            <p className="error" role="alert">
              Remove these risks and preview again. {preview.flags.join(' · ')}
            </p>
          ) : (
            <>
              <p>
                Automated screening can miss personal information. The pack includes every field
                shown above. It remains independent of your notebook even if the source is later
                deleted.
              </p>
              <label className="quiz-check">
                <input
                  type="checkbox"
                  checked={rights}
                  onChange={(e) => setRights(e.target.checked)}
                />
                I have permission to share this material and its references.
              </label>
              <label className="quiz-check">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => allow(e.target.checked)}
                />
                I checked the exact file for identifying details and approve storing and exporting
                it. Offline copies cannot be recalled.
              </label>
              <button
                type="button"
                disabled={!rights || !consent}
                className="primary-button"
                onClick={approve}
              >
                Approve pack
              </button>
            </>
          )}
        </section>
      )}
    </form>
  )
}
function Import({ book, run, done }: ActionProps) {
  const [inspect, show] = useState<Inspected>()
  const [raw, setRaw] = useState('')
  const [acknowledge, check] = useState(false)
  function open(file?: File) {
    show(undefined)
    check(false)
    setRaw('')
    if (!file) return
    run(
      'Checking file',
      async (signal) => {
        if (file.size > 65536 || !file.name.toLowerCase().endsWith('.json'))
          throw new RangeError('Choose a Nukta JSON file up to 64 KiB.')
        let text: string
        try {
          text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
            await file.arrayBuffer(),
          )
        } catch {
          throw new RangeError('Choose a UTF-8 JSON pack.')
        }
        const result = await api<Inspected>(
          base + '/inspect',
          post({ notebook_id: book.id, raw: text }, signal),
        )
        if (!signal.aborted) {
          show(result)
          setRaw(text)
        }
      },
      true,
    )
  }
  function decide(action: 'accepted' | 'rejected') {
    run('Saving decision', async (signal) => {
      await api(
        base + '/decide',
        post({ raw, notebook_id: book.id, digest: inspect?.digest, acknowledge, action }, signal),
      )
      await done(
        action === 'accepted'
          ? 'Supplement added to exchange history. Your source is unchanged.'
          : 'Rejected. Only a decision record was kept.',
        signal,
      )
    })
  }
  return (
    <>
      <p>
        Choose a file you received manually. Compare one item at a time. Treat the alias and
        reference as unverified claims.
      </p>
      {!inspect && (
        <label>
          Knowledge pack
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              open(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      )}
      {inspect && (
        <>
          <Material pack={inspect.pack} />
          <Trust votes={inspect} />
          <Metrics quality={inspect.quality} />
          {inspect.possible_name && (
            <p role="alert">Check possible personal names before accepting.</p>
          )}
          <p>
            {inspect.duplicate
              ? 'This material already appears in your notebook.'
              : inspect.conflict
                ? 'Possible conflict. Compare the imported explanation with your local material.'
                : 'No matching topic title found in the reviewed material. This may fill a gap.'}
          </p>
          {inspect.local_match && (
            <details>
              <summary>Compare with local material</summary>
              <blockquote>{inspect.local_match}</blockquote>
            </details>
          )}
          <p>
            Shared keywords · {inspect.overlap.join(', ') || 'None found'}.{' '}
            {inspect.limited ? 'Checked the first 300 passages.' : ''}
          </p>
          <label className="quiz-check">
            <input
              type="checkbox"
              checked={acknowledge}
              onChange={(e) => check(e.target.checked)}
            />
            I reviewed this item. Acceptance stores it separately with this notebook. Rejection
            keeps only the decision and file fingerprint.
          </label>
          <div className="quiz-actions">
            <button
              disabled={!acknowledge || inspect.duplicate}
              className="primary-button"
              onClick={() => decide('accepted')}
            >
              Accept supplement
            </button>
            <button
              disabled={!acknowledge}
              className="workspace-action"
              onClick={() => decide('rejected')}
            >
              Reject
            </button>
            <button className="text-link" onClick={() => open()}>
              Discard preview
            </button>
          </div>
        </>
      )}
    </>
  )
}
