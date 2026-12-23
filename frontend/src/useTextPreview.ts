import { useEffect, useState } from 'react'
import { api, ApiError, errorMessage } from './api'

export type TextPreview = {
  references?: { line: number; label: string }[]
  unverified_ocr_lines?: number[]
  filename: string
  text: string
  word_count: number
  character_count: number
}

type Source = File | string | null
type Result = { source: Source; preview?: TextPreview; error?: string }

export function useTextPreview(source: Source, onLogout: () => void) {
  const [result, setResult] = useState<Result>()

  useEffect(() => {
    if (!source) {
      setResult(undefined)
      return
    }
    const controller = new AbortController()
    const { signal } = controller

    async function upload(input: File | string) {
      // Both input methods use the same server-side cleanup and counting rules.
      const file =
        typeof input === 'string'
          ? new File([input], 'pasted-text.txt', { type: 'text/plain' })
          : input
      if (file.size > 10 * 1024 * 1024) {
        setResult({ source: input, error: 'This source exceeds 10 MB. Try a smaller selection.' })
        return
      }

      const body = new FormData()
      body.append('file', file)
      try {
        const preview = await api<TextPreview>('/documents/upload', {
          method: 'POST',
          body,
          signal,
        })
        if (!signal.aborted) setResult({ source: input, preview })
      } catch (error) {
        if (signal.aborted) return
        if (error instanceof ApiError && error.status === 401) onLogout()
        else setResult({ source: input, error: errorMessage(error) })
      }
    }

    const timer = window.setTimeout(() => void upload(source), typeof source === 'string' ? 350 : 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [source, onLogout])

  // Do not show a previous result while a new source is being processed.
  const current = result?.source === source ? result : undefined
  return { preview: current?.preview, error: current?.error, busy: Boolean(source && !current) }
}
