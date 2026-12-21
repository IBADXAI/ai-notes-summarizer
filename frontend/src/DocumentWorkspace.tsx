import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  Check,
  ClipboardPaste,
  CloudUpload,
  Copy,
  FileText,
  FolderOpen,
  LoaderCircle,
  NotebookPen,
  ScanText,
  Upload,
  X,
} from 'lucide-react'
import { useTextPreview, type TextPreview } from './useTextPreview'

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
        <span className="upload-icon">{file ? <FileText /> : <CloudUpload />}</span>
        <span className="mt-5 max-w-full truncate font-semibold tracking-tight" title={file?.name}>
          {dragging ? 'Drop your file here' : (file?.name ?? 'Drag and drop a file here')}
        </span>
        <span className="mt-1.5 text-[0.825rem] text-muted">
          {file
            ? file.size < 1024 * 1024
              ? Math.ceil(file.size / 1024) + ' KB'
              : (file.size / 1024 / 1024).toFixed(1) + ' MB'
            : 'PDF, DOCX or TXT · Up to 10 MB'}
        </span>
        <span className="primary-button mt-5 h-10 w-auto gap-2 rounded-[10px] text-sm">
          <FolderOpen size={17} />
          {file ? 'Replace file' : 'Browse files'}
        </span>
      </button>
    </>
  )
}

function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState('Copy')
  useEffect(() => {
    setStatus('Copy')
  }, [text])
  useEffect(() => {
    if (status === 'Copy') return
    const timer = window.setTimeout(() => setStatus('Copy'), 2200)
    return () => window.clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('Copy failed')
    }
  }

  return (
    <button type="button" className="workspace-action" onClick={copy} aria-live="polite">
      {status === 'Copied' ? <Check /> : <Copy />} {status}
    </button>
  )
}

function PreviewPanel({ preview, busy }: { preview?: TextPreview; busy: boolean }) {
  const words = preview?.word_count ?? 0
  const characters = preview?.character_count ?? 0
  return (
    <section className="workspace-card flex flex-col" aria-labelledby="preview-heading">
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-line px-5 py-5 sm:px-6 sm:pt-6">
        <h2 id="preview-heading" className="workspace-heading">
          <ScanText aria-hidden="true" />
          Source Text Preview
        </h2>
        {preview && <CopyButton text={preview.text} />}
      </div>
      {preview ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Cleaned text"
          className="preview-text"
          dir="auto"
        >
          {preview.text}
        </div>
      ) : (
        <div className="grid min-h-60 flex-1 place-content-center justify-items-center px-6 py-6 text-center">
          {busy ? (
            <p className="flex items-center gap-2 text-sm text-muted" role="status">
              <LoaderCircle size={18} className="animate-spin text-accent" /> Preparing preview…
            </p>
          ) : (
            <>
              <img
                src="/notebook.png"
                width="140"
                height="93"
                alt=""
                className="mb-5 drop-shadow-lg"
              />
              <p className="font-semibold tracking-tight">No source text yet</p>
              <p className="mt-1.5 max-w-64 text-sm leading-relaxed text-muted">
                Upload a file or paste your notes to preview the cleaned text.
              </p>
            </>
          )}
        </div>
      )}
      <footer className="preview-counts" aria-live="polite" aria-atomic="true">
        <span>
          <strong>{words.toLocaleString()}</strong> {words === 1 ? 'word' : 'words'}
        </span>
        <span className="h-4 w-px bg-line" aria-hidden="true" />
        <span>
          <strong>{characters.toLocaleString()}</strong>{' '}
          {characters === 1 ? 'character' : 'characters'}
        </span>
      </footer>
    </section>
  )
}

export default function DocumentWorkspace({ onLogout }: { onLogout: () => void }) {
  const [pasting, setPasting] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [selectionError, setSelectionError] = useState('')
  const [draft, setDraft] = useState('')
  const uploaded = useTextPreview(file, onLogout)
  const pasted = useTextPreview(draft.trim() ? draft : null, onLogout)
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

  return (
    <div className="mt-7 grid gap-5 lg:grid-cols-[5fr_6fr] lg:gap-6">
      <section className="workspace-card p-5 sm:p-6" aria-labelledby="source-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="source-heading" className="workspace-heading">
            <NotebookPen aria-hidden="true" />
            Add your notes
          </h2>
          {(pasting ? draft : file || selectionError) && (
            <button
              type="button"
              className="workspace-action"
              onClick={() => {
                if (pasting) setDraft('')
                else {
                  setFile(null)
                  setSelectionError('')
                }
              }}
            >
              <X />
              Clear
            </button>
          )}
        </div>
        <div className="source-toggle" role="group" aria-label="Input method">
          <button type="button" aria-pressed={!pasting} onClick={() => setPasting(false)}>
            <Upload /> Upload file
          </button>
          <button type="button" aria-pressed={pasting} onClick={() => setPasting(true)}>
            <ClipboardPaste /> Paste text
          </button>
        </div>
        {pasting ? (
          <textarea
            className="source-editor"
            aria-label="Paste your notes"
            dir="auto"
            placeholder="Type or paste your notes here. The preview updates automatically."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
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
  )
}
