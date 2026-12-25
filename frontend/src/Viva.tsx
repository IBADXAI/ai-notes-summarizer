import { useState, useRef, useEffect } from 'react'
import { Speech } from 'lucide-react'
import { Dictate, ReadAloud } from './Voice'
import { api } from './api'
import { useRows, type Book, type Source } from './Notebooks'
import type { History } from './useSavedNotes'
import './exam.css'
import './viva.css'

type Question = {
  text: string
  label: string
  level: number
  target: number
  hint: string[] | null
  follow: boolean
}
type Turn = {
  question: Question
  answer: string
  quote: string
  found: string[]
  missing: string[]
  caution: boolean
  score: number
  maximum: number
  seconds: number
  dispute: string | null
}
type RecordInfo = {
  id: number
  count: number
  closed: boolean
  settings: { mode: 'concept' | 'project' | 'research'; strict: boolean; limit: number }
  score: number
  maximum: number
  seconds: number
  disputed: number
}
type Report = RecordInfo & { turns: Turn[]; question: Question | null }
const modes = {
  concept: 'Conceptual explanation',
  project: 'Technical project defence',
  research: 'Research paper defence',
}
const levels = ['Beginner', 'Intermediate', 'Advanced']
const guidance = {
  'Simple English': [
    'You included all the key terms. Check that the meaning matches the source.',
    'Explain these missing details in your answer',
    'Check the numbers and words like “not” against the source.',
  ],
  'Academic English': [
    'Your response covers all assessed terms. Check whether it preserves the source’s claim.',
    'Address the following omissions with evidence',
    'A possible change in polarity or quantity requires manual comparison with the original statement.',
  ],
  'Beginner friendly': [
    'You found the key words. Now try linking them in one clear sentence.',
    'Look for these words in the example and try again',
    'Read the original again. Did a number or a negative word change?',
  ],
  'University technical': [
    'All rubric tokens matched. Verify the relationship between the entities and the stated constraints.',
    'Account for these unaddressed rubric terms',
    'The quantity or negation check flagged a possible contradiction. Inspect the cited expression.',
  ],
  Urdu: [
    'آپ نے تمام اہم اصطلاحات شامل کی ہیں۔ اصل عبارت سے مفہوم کی تصدیق کریں۔',
    'جواب میں ان اصطلاحات کی وضاحت بھی کریں',
    'اصل عبارت سے اعداد اور نفی کے الفاظ کا موازنہ کریں۔',
  ],
  'Roman Urdu': [
    'Aap ne tamam aham istilahaat shamil ki hain. Asal matn se matlab ki tasdeeq karein.',
    'Jawab mein in lafzon ki wazahat bhi karein',
    'Asal matn se adad aur nafi ke alfaaz ka muqabla karein.',
  ],
}
type Language = keyof typeof guidance

export default function Viva({ history, openBooks }: { history: History; openBooks: () => void }) {
  const books = useRows<Book>('/notebooks', history)
  const options = books.rows?.filter((b) => b.count)
  const [choice, setChoice] = useState<number>()
  const book = options?.find((b) => b.id === choice) ?? options?.[0]
  return (
    <section className="exam viva">
      <div className="heading-row">
        <h1 className="page-title">
          Practice viva<span>.</span>
        </h1>
        {book && (
          <select
            aria-label="Viva notebook"
            value={book.id}
            onChange={(e) => setChoice(Number(e.target.value))}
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
      {!options?.length && books.rows && (
        <div className="book-empty">
          <Speech size={42} className="mx-auto" />
          <h2>Practise defending your work</h2>
          <p>Add a report, paper, presentation, code file or lecture to a notebook.</p>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {book && <Practice key={book.id} book={book.id} history={history} openBooks={openBooks} />}
    </section>
  )
}

function Practice({
  book,
  history,
  openBooks,
}: {
  book: number
  history: History
  openBooks: () => void
}) {
  const root = '/notebooks/' + book
  const path = root + '/vivas'
  const files = useRows<Source>(root + '/sources', history)
  const sessions = useRows<RecordInfo>(path, history)
  const [session, setSession] = useState<Report>()
  const response = useRef<HTMLTextAreaElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<number>()
  const [language, setLanguage] = useState<Language>('Simple English')
  const [strict, setStrict] = useState(false)
  const [notice, setNotice] = useState('')
  const [ids, setIds] = useState<number[]>([])
  const area = useRef<HTMLDivElement>(null)
  const control = useRef<AbortController | null>(null)
  useEffect(() => () => control.current?.abort(), [])

  async function run(suffix: string, method = 'POST', data?: object) {
    if (busy) return
    const request = new AbortController()
    control.current = request
    setBusy(true)
    setError('')
    setNotice('')
    setConfirm(undefined)
    try {
      const result = await api<Report | undefined>(path + suffix, {
        method,
        body: data ? JSON.stringify(data) : undefined,
        signal: request.signal,
      })
      if (request.signal.aborted) return
      setSession(result)
      if (method === 'DELETE') setNotice('Practice session deleted.')
      if (method !== 'GET') sessions.refresh()
      window.requestAnimationFrame(() => area.current?.focus())
    } catch (err) {
      if (!request.signal.aborted) setError(history.handleError(err))
    } finally {
      setBusy(false)
    }
  }
  const q = session?.question
  return (
    <div ref={area} tabIndex={-1} className="viva-area">
      {busy && <p role="status">Checking this session…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="error">
          {error}{' '}
          <button
            className="text-link"
            onClick={() => {
              setError('')
              sessions.refresh()
              setSession(undefined)
            }}
          >
            Reload sessions
          </button>
        </p>
      )}
      {!session ? (
        <>
          <form
            className="panel exam-sheet quiz"
            onSubmit={(e) => {
              e.preventDefault()
              const input = new FormData(e.currentTarget)
              void run('', 'POST', {
                ids,
                level: Number(input.get('level')),
                strict,
                mode: input.get('mode'),
                limit: Number(input.get('limit')),
                retain: input.has('retain'),
              })
            }}
          >
            <fieldset disabled={busy}>
              <div className="panel-title">
                <h2 className="workspace-heading">Choose your evidence</h2>
                <button type="button" className="workspace-action" onClick={openBooks}>
                  Manage files
                </button>
              </div>
              <p>
                Select up to 12 sources. Code is read as text. Remove any secrets before importing.
              </p>
              {files.status}
              <div className="viva-files">
                {files.rows?.map((f) => (
                  <label className="quiz-check" key={f.id}>
                    <input
                      type="checkbox"
                      checked={ids.includes(f.id)}
                      disabled={
                        (!ids.includes(f.id) && ids.length >= 12) || (f.ocr && !f.corrected)
                      }
                      onChange={(e) =>
                        setIds(e.target.checked ? [...ids, f.id] : ids.filter((id) => id !== f.id))
                      }
                    />
                    {f.filename}
                    {f.ocr && !f.corrected ? ' · Review OCR first' : ''}
                  </label>
                ))}
              </div>
              <div className="quiz-options">
                <label>
                  Practice focus
                  <select name="mode">
                    {Object.entries(modes).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Starting difficulty
                  <select name="level">
                    {levels.map((l, i) => (
                      <option key={l} value={i + 1}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Examiner
                  <select
                    value={strict ? 'strict' : 'friendly'}
                    onChange={(e) => setStrict(e.target.value === 'strict')}
                  >
                    <option value="friendly">Friendly tutor</option>
                    <option value="strict">Strict examiner</option>
                  </select>
                </label>
                <label>
                  Question limit
                  <input name="limit" type="number" min={1} max={15} required defaultValue={5} />
                </label>
              </div>
              <p>
                {strict
                  ? 'Strict mode requires all selected terms for credit and hides hints.'
                  : 'Tutor mode gives initials as hints and partial credit for matching source terms.'}{' '}
                Answers are checked for wording. Paraphrases can be missed, and a term match alone
                cannot establish understanding.
              </p>
              <label className="quiz-check">
                <input type="checkbox" name="retain" required />
                Save my answers, evidence, challenges and timing in this notebook for review.
              </label>
              <button className="primary-button" disabled={!ids.length}>
                Start viva
              </button>
            </fieldset>
          </form>
          <section className="panel exam-sheet">
            <h2 className="workspace-heading">Saved sessions</h2>
            {sessions.status}
            {sessions.rows?.length === 0 && <p>No practice sessions yet.</p>}
            {sessions.rows?.map((s) => (
              <div className="viva-row" key={s.id}>
                <div>
                  <strong>
                    {modes[s.settings.mode]} · #{s.id}
                  </strong>
                  <p>
                    {s.closed ? 'Complete' : 'In progress'} · {s.count} answered · {s.seconds}s
                    elapsed
                  </p>
                </div>
                <button
                  className="workspace-action"
                  disabled={busy}
                  onClick={() => run('/' + s.id, 'GET')}
                >
                  {s.closed ? 'View report' : 'Resume'}
                </button>
                <button
                  className="workspace-action"
                  disabled={busy}
                  onClick={() => (confirm === s.id ? run('/' + s.id, 'DELETE') : setConfirm(s.id))}
                >
                  {confirm === s.id ? 'Confirm deletion' : 'Delete session'}
                </button>
              </div>
            ))}
          </section>
        </>
      ) : (
        <>
          <section className="panel exam-sheet quiz">
            <div className="panel-title">
              <h2 className="workspace-heading">
                {q ? modes[session.settings.mode] : 'Viva performance report'}
              </h2>
              <button
                className="workspace-action"
                disabled={busy}
                onClick={() => setSession(undefined)}
              >
                {q ? 'Save and leave' : 'Saved sessions'}
              </button>
            </div>
            <p role="status">
              Practice estimate ·{' '}
              {session.maximum
                ? session.score + ' / ' + session.maximum + ' marks'
                : 'No graded evidence'}{' '}
              · {session.count} answered · {session.disputed} disputed · {session.seconds}s elapsed
            </p>
            <p>
              Scores measure source-term recall. Disputed answers are excluded. Timing includes
              breaks.
            </p>
            {q && (
              <form
                key={session.count}
                onSubmit={(e) => {
                  e.preventDefault()
                  void run('/' + session.id + '/answer', 'POST', {
                    index: session.count,
                    answer: new FormData(e.currentTarget).get('answer'),
                  })
                }}
              >
                <fieldset disabled={busy}>
                  <p className="eyebrow">
                    {q.follow ? 'Follow-up' : 'Question'} {session.count + 1} ·{' '}
                    {levels[q.level - 1]}
                  </p>
                  <h3>{q.text}</h3>
                  <ReadAloud text={q.text} label="Listen to question" />
                  <p>
                    {q.label} · {q.target} assessed {q.target === 1 ? 'term' : 'terms'}
                    {q.hint ? ' · Initials ' + q.hint.join(' ') : ' · All terms required'}
                  </p>
                  <label>
                    Your response
                    <textarea
                      ref={response}
                      data-start-focus
                      name="answer"
                      rows={4}
                      maxLength={3000}
                      required
                    />
                  </label>
                  <Dictate
                    max={3000}
                    disabled={busy}
                    apply={(text) => {
                      if (response.current) response.current.value = text
                    }}
                  />
                  <div className="quiz-actions">
                    <button className="primary-button">Assess answer</button>
                    <button
                      type="button"
                      className="workspace-action"
                      onClick={() => run('/' + session.id + '/finish')}
                    >
                      Finish viva
                    </button>
                  </div>
                </fieldset>
              </form>
            )}
            {!q && (
              <p>
                {session.count
                  ? 'Review any missing terms against the original passage below.'
                  : 'This session ended before a response was submitted.'}
              </p>
            )}
          </section>
          {session.count > 0 && (
            <section className="panel exam-sheet quiz">
              <div className="panel-title">
                <h2 className="workspace-heading">Answer review</h2>
                <select
                  aria-label="Feedback language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  {Object.keys(guidance).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </div>
              <p>
                Language changes the study guidance. Technical terms and quotations keep their
                original wording. This is template-based guidance.
              </p>
              {[...session.turns].reverse().map((turn, i) => {
                const index = session.count - i - 1
                const guide = guidance[language]
                return (
                  <details key={index} open={i === 0}>
                    <summary>
                      Response {index + 1} ·{' '}
                      {turn.dispute ? 'Disputed' : turn.score + ' / ' + turn.maximum} ·{' '}
                      {turn.seconds}s
                    </summary>
                    <h3>{turn.question.text}</h3>
                    <p>Your response · {turn.answer}</p>
                    <p>
                      <strong>Matched</strong> · {turn.found.join(', ') || 'None'}
                    </p>
                    <p>
                      <strong>Missing</strong> · {turn.missing.join(', ') || 'None'}
                    </p>
                    <p
                      className="viva-guidance"
                      lang={
                        language === 'Urdu' ? 'ur' : language === 'Roman Urdu' ? 'ur-Latn' : 'en'
                      }
                      dir={language === 'Urdu' ? 'rtl' : 'ltr'}
                    >
                      {guide[turn.caution ? 2 : turn.missing.length ? 1 : 0]}{' '}
                      {turn.missing.length > 0 && <bdi>{turn.missing.join(', ')}</bdi>}
                    </p>
                    {turn.caution && (
                      <p>
                        Check for changed numbers or negation. Credit was withheld for manual
                        review.
                      </p>
                    )}
                    {session.settings.strict && !!turn.missing.length && (
                      <p>Strict marking requires every assessed term.</p>
                    )}
                    <ReadAloud text={turn.quote} label="Listen to reference" />
                    <blockquote className="quiz-explanation" dir="auto">
                      {turn.quote}
                      <p>{turn.question.label}</p>
                    </blockquote>
                    {turn.dispute ? (
                      <p>Challenge recorded · {turn.dispute}</p>
                    ) : (
                      <details>
                        <summary>Challenge this mark</summary>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault()
                            void run('/' + session.id + '/challenge', 'POST', {
                              index,
                              reason: new FormData(e.currentTarget).get('reason'),
                            })
                          }}
                        >
                          <label>
                            Reason for review
                            <textarea name="reason" rows={2} required maxLength={1000} />
                          </label>
                          <p>
                            This keeps the original feedback and excludes the disputed mark from the
                            total.
                          </p>
                          <button className="secondary-button" disabled={busy}>
                            Record challenge
                          </button>
                        </form>
                      </details>
                    )}
                  </details>
                )
              })}
            </section>
          )}
        </>
      )}
    </div>
  )
}
