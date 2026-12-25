import { useState, useEffect } from 'react'
import { Check, Copy } from 'lucide-react'

export default function CopyButton({ text }: { text: string }) {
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
    <button
      type="button"
      className="workspace-action"
      onClick={copy}
      aria-live="polite"
      data-copied={status === 'Copied'}
    >
      {status === 'Copied' ? <Check /> : <Copy />} {status}
    </button>
  )
}
