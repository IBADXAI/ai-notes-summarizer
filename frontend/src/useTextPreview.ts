export type TextPreview = {
  references?: { line: number; label: string }[]
  unverified_ocr_lines?: number[]
  filename: string
  text: string
  word_count: number
  character_count: number
}
