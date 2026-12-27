import { useState } from 'react'
import type { TextPreview } from './useTextPreview'
import Modal from './Modal'
import './repair.css'

export type Quote = { quote: string; section: string; line: number }

export function Citation({ item, preview }: { item: Quote; preview: TextPreview }) {
  const [open, setOpen] = useState(false)
  const ref = preview.references?.filter((r) => r.line <= item.line).at(-1)
  const label = ref?.label ?? 'Source line ' + item.line
  const text = open ? preview.text.split('\n')[item.line - 1] : ''
  const index = text.indexOf(item.quote)
  return (
    <>
      <button className="text-link" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <Modal title={label} close={() => setOpen(false)}>
          {index < 0 ? (
            <p role="alert">This excerpt could not be verified.</p>
          ) : (
            <p className="whitespace-pre-wrap leading-8 wrap-anywhere">
              {text.slice(0, index)}
              <mark>{item.quote}</mark>
              {text.slice(index + item.quote.length)}
            </p>
          )}
        </Modal>
      )}
    </>
  )
}
