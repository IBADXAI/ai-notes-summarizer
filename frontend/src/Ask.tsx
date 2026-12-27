import { useEffect, useRef, useState } from 'react'
import { MessagesSquare, Send } from 'lucide-react'
import { api, request } from './api'
import type { History } from './useSavedNotes'
import { useRows, type Book, type Preview, type Source } from './Notebooks'
import CopyButton from './CopyButton'
import { Dictate, ReadAloud } from './Voice'
import { showExperiments } from './features'
import Modal from './Modal'
import './ask.css'

type Citation = {
  passage_id: number
  source_id: number
  quote: string
  filename: string
  locator: string
}
type Turn = { id: number; engine: string; question: string; citations: Citation[] }
type Thread = { id: number; ids: number[]; turns: Turn[] }
type Reference = { hit: Citation; text: string; index: number }

export default function Ask({ history, openBooks }: { history: History; openBooks: () => void }) {
  const books = useRows<Book>('/notebooks', history)
  const [choice, setChoice] = useState<number>()
  const options = books.rows?.filter((book) => book.count > 0)
  const current = choice ?? options?.[0]?.id
  return (
    <section className="ask">
      <div className="heading-row">
        <h1 className="page-title">
          Ask Nukta<span>.</span>
        </h1>
        {current && (
          <select
            aria-label="Choose notebook"
            value={current}
            onChange={(e) => setChoice(Number(e.target.value))}
          >
            {options?.map((book) => (
              <option key={book.id} value={book.id}>
                {book.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {books.status}
      {options?.length === 0 && (
        <div className="book-empty">
          <MessagesSquare size={38} className="mx-auto" />
          <h2>Start with a source</h2>
          <p>
            Add a lecture or the Machine Learning sample to a notebook, then ask a question here.
          </p>
          <button className="primary-button mt-5" onClick={openBooks}>
            Open My Notebooks
          </button>
        </div>
      )}
      {current && <Conversation key={current} book={current} history={history} />}
    </section>
  )
}

function Conversation({ book, history }: { book: number; history: History }) {
  const path = '/notebooks/' + book
  const endpoint = path + '/conversations'
  const sources = useRows<Source>(path + '/sources', history)
  const [search, setSearch] = useState('')
  const threads = useRows<{ id: number; title: string }>(
    endpoint + '?search=' + encodeURIComponent(search.slice(0, 200)),
    history,
  )
  const [ids, setIds] = useState<number[]>([])
  const [question, setQuestion] = useState('')
  const [model, setModel] = useState(false)
  const [thread, setThread] = useState<Thread>()
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [ref, setRef] = useState<Reference>()
  const [removing, setRemoving] = useState(false)
  const [saved, setSaved] = useState<number>()
  const requestRef = useRef<AbortController | null>(null)
  useEffect(() => () => requestRef.current?.abort(), [])
  useEffect(() => {
    setSuggestions([])
    if (!ids.length) return
    const control = new AbortController()
    api<string[]>(endpoint + '/suggestions', {
      method: 'POST',
      body: JSON.stringify({ ids }),
      signal: control.signal,
    })
      .then((rows) => {
        if (!control.signal.aborted) setSuggestions(rows)
      })
      .catch((err) => {
        if (!control.signal.aborted) setError(history.handleError(err))
      })
    return () => control.abort()
  }, [ids, endpoint, history.handleError])

  function reset() {
    setThread(undefined)
    setQuestion('')
    setError('')
    setSaved(undefined)
  }

  async function run(work: () => Promise<void>) {
    setError('')
    setPending(true)
    try {
      await work()
    } catch (err) {
      setError(history.handleError(err))
    } finally {
      setPending(false)
    }
  }

  async function ask(prompt: string) {
    if (pending || !ids.length || !prompt.trim()) return
    const control = new AbortController()
    requestRef.current = control
    await run(async () => {
      try {
        const response = await request(endpoint, {
          method: 'POST',
          signal: control.signal,
          body: JSON.stringify({
            ids,
            question: prompt,
            conversation_id: thread?.id,
            use_model: showExperiments && model,
          }),
        })
        const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
        let buffer = ''
        let next: Thread | undefined
        let complete = false
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          buffer += chunk.value
          const records = buffer.split('\n')
          buffer = records.pop()!
          for (const line of records) {
            const event = JSON.parse(line)
            if (event.conversation_id) {
              const turn = {
                id: event.id,
                question: event.question,
                engine: event.engine,
                citations: [],
              }
              next = { id: event.conversation_id, ids, turns: [...(thread?.turns ?? []), turn] }
            } else if (event.citation && next) {
              const turn = next.turns[next.turns.length - 1]
              next = {
                ...next,
                turns: [
                  ...next.turns.slice(0, -1),
                  { ...turn, citations: [...turn.citations, event.citation] },
                ],
              }
              setThread(next)
            } else if (event.done) complete = true
          }
        }
        if (!complete || !next) throw new Error('Interrupted response')
        setThread(next)
        setQuestion('')
        setSearch('')
      } catch (err) {
        setThread(thread)
        if (!control.signal.aborted) throw err
      } finally {
        requestRef.current = null
        threads.refresh()
      }
    })
  }

  function show(hit: Citation) {
    return run(async () => {
      const data = await api<Preview>(path + '/sources/' + hit.source_id)
      const text = data.parts.find((part) => part.id === hit.passage_id)?.text
      if (!text?.includes(hit.quote)) {
        setError('This passage has changed. Reopen the notebook before using this citation.')
        return
      }
      setRef({ hit, text, index: text.indexOf(hit.quote) })
    })
  }

  function save(turn: Turn, content: string) {
    return run(async () => {
      await history.save({
        title: Array.from(turn.question).slice(0, 200).join(''),
        content,
        source_type: 'notebook',
        notebook_id: book,
        filename: null,
        file_size: null,
        source_word_count: null,
        source_character_count: null,
        source_snippet: '',
        key_terms: [],
        key_takeaways: [],
        length: null,
        style: null,
        engine_used: null,
        chunk_count: null,
        compression_ratio: null,
      })
      setSaved(turn.id)
    })
  }

  return (
    <div className="ask-layout">
      <div className="ask-left">
        <fieldset disabled={pending}>
          <legend className="eyebrow">Selected sources · {ids.length}</legend>
          {sources.status}
          {sources.rows?.map((source) => (
            <label key={source.id}>
              <input
                type="checkbox"
                checked={ids.includes(source.id)}
                disabled={ids.length >= 100 && !ids.includes(source.id)}
                onChange={(e) => {
                  reset()
                  setIds(
                    e.target.checked ? [...ids, source.id] : ids.filter((id) => id !== source.id),
                  )
                }}
              />{' '}
              {source.filename}
            </label>
          ))}
        </fieldset>
        <p>Changing the selection starts a new conversation.</p>
        <label className="eyebrow" htmlFor="thread-search">
          Conversations
        </label>
        <input
          id="thread-search"
          type="search"
          placeholder="Find a question"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {threads.status}
        {threads.rows?.length === 0 && <p>{search ? 'No matches.' : 'No conversations yet.'}</p>}
        {threads.rows?.map((item) => (
          <button
            key={item.id}
            disabled={pending}
            aria-current={item.id === thread?.id ? 'true' : undefined}
            onClick={() =>
              run(async () => {
                const data = await api<Thread>(endpoint + '/' + item.id)
                setIds(data.ids)
                setThread(data)
                setQuestion('')
              })
            }
          >
            {item.title}
          </button>
        ))}
      </div>
      <section className="panel ask-paper" aria-label="Ask your sources">
        <div className="panel-title">
          <h2 className="workspace-heading">Source passages</h2>
          {thread && (
            <>
              <button disabled={pending} className="workspace-action" onClick={reset}>
                New chat
              </button>
              <button
                disabled={pending}
                className="workspace-action"
                onClick={() => setRemoving(true)}
              >
                Delete chat
              </button>
            </>
          )}
        </div>
        <p className="ask-help">
          Answers quote only your selected sources. Questions and references stay in this notebook
          until you delete the chat or remove a linked source.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void ask(question)
          }}
        >
          <label htmlFor="ask-question">{thread ? 'Ask a follow-up' : 'Your question'}</label>
          <textarea
            rows={3}
            id="ask-question"
            required
            maxLength={500}
            disabled={pending}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              ids.length
                ? 'Ask about a concept or compare two topics…'
                : 'Select one or more sources first.'
            }
          />
          {showExperiments && (
            <Dictate
              key={ids.join(',') + '-' + (thread?.id ?? 'new')}
              disabled={pending || !ids.length}
              max={500}
              apply={setQuestion}
            />
          )}
          <div className="book-tools">
            {showExperiments && (
              <label>
                <input
                  type="checkbox"
                  checked={model}
                  disabled={pending}
                  onChange={(e) => setModel(e.target.checked)}
                />{' '}
                Try local Ollama ranking
              </label>
            )}
            <button
              className="primary-button"
              disabled={pending || !ids.length || !question.trim()}
            >
              Ask <Send size={16} />
            </button>
          </div>
        </form>
        {!thread &&
          suggestions.map((q) => (
            <button
              key={q}
              className="workspace-action"
              disabled={pending}
              onClick={() => setQuestion(q)}
            >
              {q}
            </button>
          ))}
        {pending && (
          <div role="status">
            Working locally…{' '}
            {requestRef.current && (
              <button className="text-link" onClick={() => requestRef.current?.abort()}>
                Stop reading
              </button>
            )}
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {thread?.turns
          .slice()
          .reverse()
          .map((turn) => {
            const answer = turn.citations
              .map((c) => c.quote + '\n— ' + c.filename + ' · ' + c.locator)
              .join('\n\n')
            return (
              <article className="answer" key={turn.id}>
                <h3>{turn.question}</h3>
                <p className="ask-help">
                  {turn.engine === 'ollama'
                    ? 'Local Ollama ranked these excerpts.'
                    : 'Local extractive search · No language model used.'}
                </p>
                {!turn.citations.length && (
                  <p>Insufficient evidence in the selected sources. Try a term from your notes.</p>
                )}
                {turn.citations.map((hit) => (
                  <blockquote key={hit.passage_id}>
                    <p dir="auto">{hit.quote}</p>
                    <button className="text-link" disabled={pending} onClick={() => show(hit)}>
                      {hit.filename} · {hit.locator}
                    </button>
                  </blockquote>
                ))}
                <div className="book-tools">
                  {answer && (
                    <>
                      <CopyButton text={answer} />
                      {showExperiments && !pending && (
                        <ReadAloud
                          text={turn.citations.map((c) => c.quote).join(' ')}
                          label="Listen to answer"
                        />
                      )}
                      <button
                        className="workspace-action"
                        disabled={pending || turn.id === saved}
                        onClick={() => save(turn, answer)}
                      >
                        {saved === turn.id ? 'Saved to My Library' : 'Save as note'}
                      </button>
                    </>
                  )}
                  <button
                    className="workspace-action"
                    disabled={pending}
                    onClick={() => ask(turn.question)}
                  >
                    Regenerate
                  </button>
                </div>
              </article>
            )
          })}
      </section>
      {ref && (
        <Modal title={ref.hit.filename + ' · ' + ref.hit.locator} close={() => setRef(undefined)}>
          <p className="whitespace-pre-wrap leading-8 wrap-anywhere" dir="auto">
            {ref.text.slice(0, ref.index)}
            <mark>{ref.hit.quote}</mark>
            {ref.text.slice(ref.index + ref.hit.quote.length)}
          </p>
        </Modal>
      )}
      {removing && thread && (
        <Modal title="Delete conversation?" size="small" close={() => setRemoving(false)}>
          <p>
            Remove all questions and references from this conversation. Saved notes stay in My
            Library.
          </p>
          <button
            className="primary-button mt-4"
            disabled={pending}
            onClick={() => {
              setRemoving(false)
              void run(async () => {
                await api(endpoint + '/' + thread.id, { method: 'DELETE' })
                reset()
                threads.refresh()
              })
            }}
          >
            Confirm deletion
          </button>
        </Modal>
      )}
    </div>
  )
}
