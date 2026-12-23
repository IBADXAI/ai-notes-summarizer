import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ClipboardPaste,
  Clock3,
  FileText,
  FolderOpen,
  LoaderCircle,
  Maximize2,
  NotebookPen,
  ScanText,
  Upload,
  X,
} from 'lucide-react'
import { useTextPreview, type TextPreview } from './useTextPreview'
import SummaryWorkspace from './SummaryWorkspace'
import type { History } from './useSavedNotes'
import { readingTime } from './metrics'
import { useReadingSpeed } from './Settings'
import CopyButton from './CopyButton'
import Modal from './Modal'

const sample = `Machine Learning Foundations

Machine learning is a branch of artificial intelligence in which models learn patterns from data.
A feature is a measurable property of an example, such as the floor area of a house.
A label is the answer a model should predict, such as the sale price.
Supervised learning uses examples with known labels to predict outcomes for new inputs.
Regression is the task of predicting a numerical value.
Classification is the task of assigning an input to a category.
Unsupervised learning looks for patterns without using target labels.
Clustering is a technique for grouping similar observations.

Training and evaluation
The training set is the collection of examples used to fit a model.
A validation set helps us choose settings such as the depth of a decision tree.
Overfitting occurs when a model learns details of training data that do not generalize to new examples.
A deep tree can memorize unusual examples and make unreliable predictions on unseen data.
Regularization can reduce overfitting by discouraging excessive model complexity.
Keep the test set separate until the final evaluation to avoid an overly optimistic result.
When evaluating house prices, compare the model against a simple baseline such as the median training price.
Mean absolute error is the average absolute difference between a predicted value and its true value.
Smaller errors indicate closer predictions on that test set, but the result depends on how well the sample represents future houses.`

function FileDrop({ file, onSelect }: { file: File | null; onSelect: (files: FileList) => void }) {
  const picker = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    setDragging(false)
    onSelect(event.dataTransfer.files)
  }
  return (
    <>
      <input
        type="file"
        ref={picker}
        className="hidden"
        aria-label="Choose a document"
        accept=".pdf,.docx,.txt"
        onChange={(event) => {
          const input = event.currentTarget
          if (input.files?.length) onSelect(input.files)
          input.value = ''
        }}
      />
      <button
        type="button"
        className="drop-zone"
        data-dragging={dragging}
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'copy'
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        onClick={() => picker.current?.click()}
      >
        <span className="folder" aria-hidden="true" data-loaded={!!file}>
          <span key={file?.name} className="insert">
            <FileText />
          </span>
          <i />
        </span>
        <strong className="max-w-full truncate" title={file?.name}>
          {dragging ? 'Drop your file here' : (file?.name ?? 'Drag and drop a file here')}
        </strong>
        <span className="file-info">
          {file
            ? file.name.split('.').pop()?.toUpperCase() +
              ' · ' +
              (file.size < 1024 * 1024
                ? Math.ceil(file.size / 1024) + ' KB'
                : (file.size / 1024 / 1024).toFixed(1) + ' MB')
            : 'PDF, DOCX or TXT · Up to 10 MB'}
        </span>
        <span className="secondary-button">
          <FolderOpen />
          {file ? 'Replace file' : 'Browse files'}
        </span>
      </button>
    </>
  )
}

function PreviewPanel({ preview, busy }: { preview?: TextPreview; busy: boolean }) {
  const speed = useReadingSpeed()
  const [expanded, setExpanded] = useState(false)
  const words = preview?.word_count ?? 0
  const characters = preview?.character_count ?? 0
  return (
    <section className="preview" aria-labelledby="preview-heading">
      <div className="panel-title">
        <h2 id="preview-heading" className="workspace-heading">
          <ScanText aria-hidden="true" />
          Source Text Preview
        </h2>
        {preview && (
          <div className="flex">
            <CopyButton text={preview.text} />
            <button
              className="icon-button"
              aria-label="Expand source"
              title="Expand source"
              onClick={() => setExpanded(true)}
            >
              <Maximize2 />
            </button>
          </div>
        )}
      </div>
      {preview ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Cleaned text"
          className="preview-text ruled"
          dir="auto"
        >
          {preview.text}
        </div>
      ) : (
        <div className="empty-preview ruled">
          {busy ? (
            <p className="flex items-center gap-2" role="status">
              <LoaderCircle size={18} className="animate-spin" />
              Preparing preview…
            </p>
          ) : (
            <>
              <img src="/paper.svg" alt="" width="108" height="82" />
              <strong>No source text yet</strong>
              <p>Upload a file or paste your notes to preview the cleaned text.</p>
            </>
          )}
        </div>
      )}
      <footer className="preview-counts" aria-live="polite" aria-atomic="true">
        <span>
          {words.toLocaleString()} {words === 1 ? 'word' : 'words'}
        </span>
        <span>
          {characters.toLocaleString()} {characters === 1 ? 'character' : 'characters'}
        </span>
        {preview && (
          <span>
            <Clock3 size={14} />
            Est. {readingTime(words, speed)} read
          </span>
        )}
      </footer>
      {expanded && preview && (
        <Modal title="Source text" close={() => setExpanded(false)}>
          <div className="flex items-center justify-between text-sm text-muted">
            {words.toLocaleString()} words · Est. {readingTime(words, speed)} read
            <CopyButton text={preview.text} />
          </div>
          <div dir="auto" className="ruled reader">
            {preview.text}
          </div>
        </Modal>
      )}
    </section>
  )
}

export default function DocumentWorkspace({
  onLogout,
  history,
  name,
  children,
}: {
  onLogout: () => void
  history: History
  name: string
  children: ReactNode
}) {
  const [pasting, setPasting] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [selectionError, setSelectionError] = useState('')
  const [draft, setDraft] = useState('')
  const [example, setExample] = useState<string>()
  const uploaded = useTextPreview(file, onLogout)
  const pasted = useTextPreview((example ?? draft).trim() ? (example ?? draft) : null, onLogout)
  const { preview, busy, error } = pasting ? pasted : uploaded
  const message = pasting ? error : selectionError || error
  function selectFile(files: FileList) {
    const next = files[0]
    if (files.length !== 1 || !/\.(pdf|docx|txt)$/i.test(next.name)) {
      setFile(null)
      setSelectionError(
        files.length !== 1
          ? 'Choose one file at a time.'
          : 'Unsupported file type. Choose a PDF, DOCX, or TXT file.',
      )
      return
    }
    setSelectionError('')
    setFile(next)
  }
  function clear() {
    if (pasting) {
      if (example !== undefined) setExample(undefined)
      else setDraft('')
    } else {
      setFile(null)
      setSelectionError('')
    }
  }
  return (
    <>
      <div className="heading-row">
        <h1 className="page-title">
          Welcome, {name}
          <span>.</span>
        </h1>
        <button
          className="secondary-button sample"
          onClick={() => {
            setExample(example !== undefined && pasting ? undefined : (example ?? sample))
            setPasting(true)
          }}
        >
          <NotebookPen />
          {example !== undefined && pasting
            ? draft
              ? 'Restore my notes'
              : 'Leave sample'
            : 'Try Sample Notes'}
          <ArrowUpRight />
        </button>
      </div>
      {children}
      <div className="folio panel">
        <section className="source-input" aria-labelledby="source-heading">
          <div className="panel-title">
            <h2 id="source-heading" className="workspace-heading">
              <NotebookPen aria-hidden="true" />
              Add your notes
            </h2>
            {(pasting ? example !== undefined || draft : file || selectionError) && (
              <button className="workspace-action" onClick={clear}>
                <X />
                Clear
              </button>
            )}
          </div>
          <div className="source-toggle" role="group" aria-label="Input method">
            <button aria-pressed={!pasting} onClick={() => setPasting(false)}>
              <Upload />
              Upload file
            </button>
            <button aria-pressed={pasting} onClick={() => setPasting(true)}>
              <ClipboardPaste />
              Paste text
            </button>
          </div>
          {pasting ? (
            <textarea
              className="source-editor"
              aria-label="Paste your notes"
              dir="auto"
              placeholder="Type or paste your notes here. The preview updates automatically."
              value={example ?? draft}
              onChange={(event) =>
                (example !== undefined ? setExample : setDraft)(event.target.value)
              }
            />
          ) : (
            <FileDrop file={file} onSelect={selectFile} />
          )}
          {message && (
            <p className="error mt-3" role="alert">
              {message}
            </p>
          )}
        </section>
        <PreviewPanel preview={preview} busy={busy} />
      </div>
      <SummaryWorkspace
        preview={preview}
        onLogout={onLogout}
        file={pasting ? null : file}
        history={history}
      />
    </>
  )
}
