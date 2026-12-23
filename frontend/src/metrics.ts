import type { Note } from './useSavedNotes'

// Match the API's whitespace count of selected sentences, excluding layout markers.
export function summaryWords(note: Note) {
  let prose = note.content
  if (note.style === 'bullet_points') prose = prose.replace(/^- /gm, '')
  if (note.style === 'structured_headings') prose = prose.replace(/^## .*$/gm, '')
  return prose.match(/\S+/g)?.length ?? 0
}

export function readingTime(words: number, speed = 200) {
  const seconds = Math.round((words * 60) / speed)
  if (words > 0 && seconds === 0) return '<1s'
  if (seconds < 60) return seconds + 's'
  const minutes = Math.floor(seconds / 60)
  return minutes + 'm' + (seconds % 60 ? ' ' + (seconds % 60) + 's' : '')
}

export function percent(value: number) {
  return (100 * value).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '%'
}

export function studyStats(notes: Note[]) {
  const known = notes.filter((note) => note.source_word_count != null)
  const rates = notes.flatMap((note) =>
    note.compression_ratio == null ? [] : [note.compression_ratio],
  )
  return {
    count: notes.length,
    words: known.reduce((sum, note) => sum + note.source_word_count!, 0),
    retained: rates.length ? rates.reduce((sum, value) => sum + value, 0) / rates.length : null,
    saved: known.reduce(
      (sum, note) => sum + Math.max(0, note.source_word_count! - summaryWords(note)),
      0,
    ),
    recorded: known.length,
  }
}
