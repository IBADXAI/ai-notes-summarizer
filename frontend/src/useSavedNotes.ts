import { useCallback, useEffect, useState } from 'react'
import { api, ApiError, errorMessage } from './api'

export type Length = 'short' | 'medium' | 'long'
export type Style = 'bullet_points' | 'structured_headings'
export type Result = {
  summary: string
  key_terms: { term: string; definition: string }[]
  key_takeaways: string[]
  engine_used: 'ollama' | 'extractive'
  chunk_count: number
  compression_ratio: number
}

export type Note = Pick<Result, 'key_terms' | 'key_takeaways'> & {
  original_content?: string | null
  personal_notes?: string
  duration_ms?: number | null
  title: string
  content: string
  source_type: 'file' | 'paste' | 'notebook' | 'unknown'
  notebook_id?: number | null
  filename: string | null
  file_size: number | null
  source_word_count: number | null
  source_character_count: number | null
  source_snippet: string
  length: Length | null
  style: Style | null
  engine_used: Result['engine_used'] | null
  chunk_count: number | null
  compression_ratio: number | null
}

export type SavedNote = Note & { id: number; created_at: string; updated_at: string }
export type History = ReturnType<typeof useSavedNotes>

export function useSavedNotes(onLogout: () => void) {
  const [notes, setNotes] = useState<SavedNote[]>()
  const [loadError, setLoadError] = useState('')
  const [revision, setRevision] = useState(0)
  const handleError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) onLogout()
      return errorMessage(err)
    },
    [onLogout],
  )

  useEffect(() => {
    const controller = new AbortController()
    setLoadError('')
    api<SavedNote[]>('/summaries', { signal: controller.signal })
      .then((rows) => {
        if (!controller.signal.aborted) setNotes(rows)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(handleError(err))
      })
    return () => controller.abort()
  }, [handleError, revision])

  async function save(note: Note) {
    const saved = await api<SavedNote>('/summaries', { method: 'POST', body: JSON.stringify(note) })
    setNotes((rows) => [saved, ...(rows ?? [])])
    if (!notes || loadError) setRevision((value) => value + 1)
    return saved
  }

  async function rename(id: number, title: string, personal_notes?: string) {
    const updated = await api<SavedNote>('/summaries/' + id, {
      method: 'PATCH',
      body: JSON.stringify({ title, personal_notes }),
    })
    setNotes((rows) => [updated, ...(rows ?? []).filter((row) => row.id !== id)])
    return updated
  }

  async function remove(id: number) {
    await api<void>('/summaries/' + id, { method: 'DELETE' })
    setNotes((rows) => rows?.filter((row) => row.id !== id))
  }

  return {
    notes,
    loadError,
    handleError,
    save,
    rename,
    remove,
    refresh: () => setRevision((value) => value + 1),
  }
}
