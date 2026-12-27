import { useState } from 'react'
import Cards from './Cards'
import Learning from './Learning'
import { useRows, type Book, type Source } from './Notebooks'
import type { History } from './useSavedNotes'
import './exam.css'

const noop = () => {}
export default function StudyTools({
  history,
  openDocs,
}: {
  history: History
  openDocs: () => void
}) {
  const [cards, setCards] = useState(false)
  const [chosen, setChosen] = useState<number>()
  const books = useRows<Book>('/notebooks', history)
  const eligible = books.rows?.filter((book) => book.count > 0)
  const book = eligible?.find((book) => book.id === chosen) ?? eligible?.[0]
  return (
    <section className="exam">
      <h1 className="page-title">
        Study Tools<span>.</span>
      </h1>
      <div className="source-toggle my-4" role="group" aria-label="Study activity">
        <button aria-pressed={!cards} onClick={() => setCards(false)}>
          Practice quiz
        </button>
        <button aria-pressed={cards} onClick={() => setCards(true)}>
          Flashcards
        </button>
      </div>
      {cards ? (
        <Cards history={history} openBooks={openDocs} />
      ) : (
        <>
          {books.status}
          {book && (
            <label className="block">
              Quiz notebook{' '}
              <select value={book.id} onChange={(e) => setChosen(Number(e.target.value))}>
                {eligible?.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {book ? (
            <Practice key={book.id} book={book} history={history} />
          ) : (
            eligible && <p className="mt-4">Add your lecture in My Documents to generate a quiz.</p>
          )}
        </>
      )}
    </section>
  )
}

function Practice({ book, history }: { book: Book; history: History }) {
  const path = '/notebooks/' + book.id
  const files = useRows<Source>(path + '/sources', history)
  const [ids, setIds] = useState<number[]>([])
  const [taking, setTaking] = useState(false)
  return (
    <>
      {files.status}
      <fieldset className="panel exam-sheet mt-4" disabled={taking}>
        <legend>Documents for the quiz</legend>
        {files.rows?.map((file) => (
          <label className="quiz-check" key={file.id}>
            <input
              type="checkbox"
              checked={ids.includes(file.id)}
              disabled={ids.length >= 100 && !ids.includes(file.id)}
              onChange={(e) =>
                setIds(e.target.checked ? [...ids, file.id] : ids.filter((id) => id !== file.id))
              }
            />
            {file.filename}
          </label>
        ))}
      </fieldset>
      <Learning
        path={path + '/learn'}
        history={history}
        practice={ids}
        plan={null}
        topics={[]}
        setTaking={setTaking}
        refresh={noop}
      />
    </>
  )
}
