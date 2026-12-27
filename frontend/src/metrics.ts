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
