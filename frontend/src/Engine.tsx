import { useState } from 'react'
import {
  ArrowRight,
  BookMarked,
  FileInput,
  FileText,
  Layers,
  ListChecks,
  ScanText,
  SlidersHorizontal,
  TextSearch,
} from 'lucide-react'
import stats from '../../evaluation/data/dataset_stats.json'
import results from '../../evaluation/data/predictions.json'
import './engine.css'
import Research from './Research'
import Walkthrough from './Walkthrough'

const stages = [
  {
    name: 'Document input',
    icon: FileInput,
    tool: 'React · FastAPI',
    text: 'Upload a PDF, DOCX or TXT file up to 10 MB. Pasted notes and sample notes become UTF-8 text files in the browser. Both paths use the same authenticated upload endpoint.',
    example:
      'The preview stays in your session. Saving keeps the summary and up to 500 source characters in your library.',
  },
  {
    name: 'Text extraction',
    icon: ScanText,
    tool: 'PyMuPDF · python-docx',
    text: 'PyMuPDF reads embedded text in page order. Scanned images need OCR first. For DOCX, python-docx walks body paragraphs and table rows in order. Plain text uses Unicode decoding.',
    example: 'A page break separates paragraphs. Table cells become words separated by whitespace.',
  },
  {
    name: 'Text preprocessing',
    icon: SlidersHorizontal,
    tool: 'Unicode NFC · Python',
    text: 'Nukta normalizes line endings, removes stray control characters and collapses extra spaces. This keeps broken line breaks and hidden characters from distorting counts and sentence boundaries.',
    example: '“A   model    learns.” → “A model learns.” The preview counts 3 words.',
  },
  {
    name: 'Document chunking',
    icon: Layers,
    tool: '1,200 units · up to 150 shared',
    text: 'The server splits sentences into bounded passages and packs them into chunks. Each passage costs its word count or one unit per nine UTF-8 bytes rounded up, whichever is higher. Adjacent chunks share some passages to retain context.',
    example:
      'Long documents are reduced in rounds. Each chunk contributes up to ten distinct passages within a 300-unit budget. Later rounds remove duplicate overlap.',
  },
  {
    name: 'Local AI / TF-IDF ranking',
    icon: TextSearch,
    tool: 'Ollama · Python',
    text: 'TF-IDF weights words by how often they occur within a sentence and how rare they are across sentences. The ranker also rewards recurring topics and title matches. It shortlists dense inputs for an installed local Ollama model that selects numbered sentences.',
    example:
      'If the model is disabled, missing, times out or returns unusable results, Python reruns selection from the full input. This lets you study offline.',
  },
  {
    name: 'Summary generation',
    icon: FileText,
    tool: 'Source sentences · 3 lengths',
    text: 'The server selects distinct source passages and renders bullets or fixed headings. Short, medium and long target 22%, 42% and 68% of candidate passages, capped at 3, 6 and 10 respectively.',
    example:
      'Compression ratio = selected words ÷ source words, capped at 1. A 60-word summary of 200 words retains 30% and removes 70%. Headings and bullet markers are excluded.',
  },
  {
    name: 'Key terms and takeaways',
    icon: BookMarked,
    tool: 'Source matching · Flashcards',
    text: 'The glossary favors explicitly defined subjects, checks suggested labels against the source and quotes nearby text. Takeaways use distinct sentences, with priority for the main idea and outcomes.',
    example:
      'Each term becomes a card front. Its excerpt goes on the back with a related takeaway, when available. Studying makes no additional model requests.',
  },
]

function Evaluation() {
  const [sample, setSample] = useState('mean')
  const rows = sample === 'mean' ? results : results.filter((row) => row.id === sample)
  const mean = (key: 'rouge_1' | 'rouge_2' | 'rouge_l' | 'compression_ratio') =>
    rows.reduce((sum, row) => sum + row[key], 0) / rows.length

  return (
    <section className="panel evaluation" aria-labelledby="eval-heading">
      <div className="heading-row">
        <h2 className="workspace-heading" id="eval-heading">
          <ListChecks />
          Model evaluation
        </h2>
        <select
          className="note-input"
          aria-label="Evaluation sample"
          value={sample}
          onChange={(e) => setSample(e.target.value)}
        >
          <option value="mean">All evaluated samples · Mean</option>
          {results.map((row) => (
            <option key={row.id}>{row.id}</option>
          ))}
        </select>
      </div>
      <div className="evaluation-data">
        <div>
          <h3>
            {stats.sample_count} benchmark records · {results.length} evaluated
          </h3>
          <p>
            The benchmark pairs {stats.datasets['allenai/scitldr'].sample_count} SciTLDR abstracts
            with short references and {stats.datasets['ccdv/arxiv-summarization'].sample_count}{' '}
            arXiv papers with their abstracts. Local subsets come from allenai/scitldr and
            ccdv/arxiv-summarization test splits.
          </p>
          <p>
            The offline test uses three abstracts and two papers selected by length. FastAPI
            generated medium bullet points with the extractive engine. Each sample has equal weight
            in the mean.
          </p>
        </div>
        <div key={sample} aria-live="polite">
          {(['rouge_1', 'rouge_2', 'rouge_l', 'compression_ratio'] as const).map((key) => (
            <div className="evaluation-bar" key={key}>
              <span>
                {key === 'compression_ratio'
                  ? 'Compression ratio'
                  : key.toUpperCase().replace('_', '-')}
              </span>
              <b>
                {key === 'compression_ratio'
                  ? (mean(key) * 100).toFixed(2) + '%'
                  : mean(key).toFixed(4)}
              </b>
              <div>
                <i style={{ width: mean(key) * 100 + '%' }} />
              </div>
            </div>
          ))}
          {sample !== 'mean' && (
            <p>
              {rows[0].source_words.toLocaleString()} source words · {rows[0].summary_words}{' '}
              retained · {rows[0].chunk_count} {rows[0].chunk_count === 1 ? 'chunk' : 'chunks'}
            </p>
          )}
        </div>
      </div>
      <p>
        ROUGE F1 scores run from 0 to 1. They measure overlap with the reference in words, word
        pairs and longest common subsequences. This small test cannot establish factual accuracy or
        Ollama quality. No human ratings have been recorded.
      </p>
    </section>
  )
}

export default function Engine() {
  const [index, setIndex] = useState(0)
  const { name, icon: Icon, tool, text, example } = stages[index]
  return (
    <>
      <h1 className="page-title">
        How Nukta Works<span>.</span>
      </h1>
      <p className="engine-intro">
        Select a stage to explore the pipeline. This is a teaching example, separate from live
        processing.
      </p>
      <div className="pipeline panel">
        <ol aria-label="Summarization stages">
          {stages.map(({ name }, i) => (
            <li key={name}>
              <button aria-pressed={index === i} onClick={() => setIndex(i)}>
                <span>0{i + 1}</span>
                {name}
              </button>
            </li>
          ))}
        </ol>
        <section className="stage" aria-live="polite">
          <div key={index} className="stage-content">
            <Icon size={36} />
            <p className="eyebrow">{tool}</p>
            <h2>{name}</h2>
            <p>{text}</p>
            <p>{example}</p>
          </div>
          <button
            className="workspace-action"
            onClick={() => setIndex((index + 1) % stages.length)}
          >
            {index === stages.length - 1 ? 'Back to the start' : 'Next stage'}
            <ArrowRight />
          </button>
        </section>
      </div>
      <Walkthrough />
      <Evaluation />
      <Research />
    </>
  )
}
