import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Download, ZoomIn, ZoomOut } from 'lucide-react'

type Evidence = { quote: string; ref: string }
export type Concept = Evidence & {
  id: string
  book: number
  title: string
  term: string
  definition: boolean
  score: number | null
  attempts: number
}
export type Edge = {
  key: string
  basis: 'source' | 'prerequisite' | 'inferred'
  decision: 'pending' | 'confirmed' | 'corrected' | 'rejected'
  left: string
  right: string
  correction: string
  label: string
  evidence: Evidence | null
}
export type Graph = { nodes: Concept[]; edges: Edge[]; limited: string[]; empty: string[] }
export type Branch = { node: Concept; edge: Edge }
type Point = { x: number; y: number }
export const weak = (node: Concept) => node.score !== null && node.score < 0.6
export const level = (node: Concept) =>
  node.score === null
    ? 'No estimate'
    : (weak(node) ? 'Review · ' : 'Recall · ') + Math.round(node.score * 100) + '%'
export const basis = { source: 'Co-mention', prerequisite: 'Prerequisite', inferred: 'Inferred' }
const shorten = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1) + '…')

function Badge({
  node,
  point,
  active,
  select,
}: {
  node: Concept
  point: Point
  active: boolean
  select: (node: Concept) => void
}) {
  const color = weak(node) ? '#a23514' : node.score !== null ? '#126251' : '#324d68'
  return (
    <g
      transform={'translate(' + point.x + ' ' + point.y + ')'}
      role="button"
      tabIndex={0}
      aria-description={'Explore ' + node.term + ' in ' + node.title}
      style={{ cursor: 'pointer' }}
      onClick={() => select(node)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          select(node)
        }
      }}
    >
      <rect
        x={-99}
        y={-33}
        width={198}
        height={66}
        rx={9}
        stroke={color}
        strokeWidth={active ? 3 : 1.5}
        fill={active ? color : '#fffefa'}
      />
      <text fontSize="15" fontWeight="bold" fill={active ? 'white' : color} y="-4">
        {shorten(node.term, 21)}
      </text>
      <text fontSize="11.5" y="17" fill={active ? 'white' : color}>
        {shorten(node.title, 13)} · {level(node)}
      </text>
    </g>
  )
}

function download(svg: SVGSVGElement, lines: string[]) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.removeAttribute('style')
  const { width, height } = svg.viewBox.baseVal
  const captions = lines.flatMap((s) => s.match(/[\s\S]{1,82}/gu) ?? [])
  const total = height + captions.length * 21 + 20
  copy.setAttribute('viewBox', '0 0 ' + width + ' ' + total)
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(total))
  copy.querySelectorAll('[role="button"]').forEach((g) => {
    g.removeAttribute('tabindex')
    g.removeAttribute('style')
    g.removeAttribute('role')
  })
  captions.forEach((text, i) => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'text')
    line.textContent = text
    line.setAttribute('x', '18')
    line.setAttribute('y', String(height + i * 21 + 13))
    line.setAttribute('font-size', '13')
    line.setAttribute('text-anchor', 'start')
    line.setAttribute('fill', '#142f4f')
    copy.append(line)
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }),
  )
  link.download = 'nukta-map.svg'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

type Props = {
  focus: Concept
  branches: Branch[]
  items: Concept[]
  select: (node: Concept) => void
}
export default function ConceptGraph({ focus, branches, items, select }: Props) {
  const [mode, view] = useState('graph')
  const [rotation, turn] = useState(0)
  const [zoom, scale] = useState(100)
  const [include, reference] = useState(false)
  const screen = useRef<SVGSVGElement>(null)
  const port = useRef<HTMLDivElement>(null)
  const drag = useRef<Point | null>(null)
  const tree = mode === 'tree'
  const books = [...new Set(items.map((n) => n.book))].map((id) =>
    items.filter((n) => n.book === id),
  )
  const width = 820
  const count = branches.length
  const height = tree
    ? Math.max(300, items.length * 88 + 36)
    : Math.max(360, Math.ceil(count / 2) * 116 + 60)
  const center = { x: width / 2, y: height / 2 }
  const focusIndex = items.indexOf(focus)
  function centerView() {
    const box = port.current
    if (!box) return
    const x = tree ? 680 / width : 0.5
    const y = tree ? (focusIndex * 88 + 62) / height : 0.5
    box.scrollTo(
      box.scrollWidth * x - box.clientWidth / 2,
      box.scrollHeight * y - box.clientHeight / 2,
    )
  }
  useLayoutEffect(() => {
    centerView()
    const observer = new ResizeObserver(centerView)
    if (port.current) observer.observe(port.current)
    return () => observer.disconnect()
  }, [focus.id, focusIndex, mode, zoom, height])
  const points = branches.map((_, i) => {
    const side = i % 2 === 0 ? -1 : 1
    const y = (Math.floor(i / 2) - (Math.ceil(count / 2) - 1) / 2) * 116
    if (mode !== 'depth') return { x: center.x + side * 280, y: center.y + y }
    const angle = (rotation * Math.PI) / 180
    const z = Math.sin(angle) * side * 280
    const ratio = 1000 / (1000 - z)
    return {
      x: center.x + Math.cos(angle) * side * 269 * ratio,
      y: center.y + y * ratio * 0.88 + z * 0.32,
    }
  })
  function start(e: PointerEvent<HTMLDivElement>) {
    if (
      e.pointerType !== 'mouse' ||
      e.button !== 0 ||
      (e.target as Element).closest('[role="button"]')
    )
      return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      x: e.clientX + e.currentTarget.scrollLeft,
      y: e.clientY + e.currentTarget.scrollTop,
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    e.currentTarget.scrollLeft = drag.current.x - e.clientX
    e.currentTarget.scrollTop = drag.current.y - e.clientY
  }
  function save() {
    const lines = [
      tree ? 'Notebook hierarchy' : 'Connections for ' + focus.term + ' · ' + focus.title,
    ]
    const cite = (n: Evidence) => {
      if (include) lines.push(n.ref, n.quote)
    }
    if (tree)
      items.forEach((n) => {
        lines.push(n.title + ' · ' + n.term + ' · ' + level(n))
        cite(n)
      })
    else {
      cite(focus)
      branches.forEach(({ node, edge }) => {
        lines.push(
          node.term +
            ' · ' +
            node.title +
            ' · ' +
            basis[edge.basis] +
            ' · ' +
            edge.label +
            ' · ' +
            edge.decision,
        )
        if (edge.correction) lines.push('Student correction · ' + edge.correction)
        cite(node)
        if (edge.evidence) cite(edge.evidence)
      })
    }
    if (screen.current) download(screen.current, lines)
  }
  return (
    <div className="map-area">
      <div className="map-tools">
        <select aria-label="Map view" value={mode} onChange={(e) => view(e.target.value)}>
          <option value="graph">Connections</option>
          <option value="tree">Mind map</option>
          <option value="depth">3D perspective</option>
        </select>
        <button
          className="icon-button"
          aria-label="Zoom out"
          disabled={zoom <= 60}
          onClick={() => scale(zoom - 20)}
        >
          <ZoomOut size={18} />
        </button>
        <button
          className="text-link"
          aria-label={'Reset map view · ' + zoom + '%'}
          onClick={() => {
            turn(0)
            scale(100)
            centerView()
          }}
        >
          {zoom}%
        </button>
        <button
          className="icon-button"
          aria-label="Zoom in"
          disabled={zoom >= 200}
          onClick={() => scale(zoom + 20)}
        >
          <ZoomIn size={18} />
        </button>
      </div>
      {mode === 'depth' && (
        <label>
          Orbit
          <input
            type="range"
            min={-25}
            max={25}
            value={rotation}
            onChange={(e) => turn(Number(e.target.value))}
          />
        </label>
      )}
      <div
        className="map-port"
        ref={port}
        onPointerDown={start}
        onPointerMove={move}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        <svg
          ref={screen}
          xmlns="http://www.w3.org/2000/svg"
          viewBox={'0 0 ' + width + ' ' + height}
          width={zoom + '%'}
          fontFamily="Arial, sans-serif"
          textAnchor="middle"
          style={{ minWidth: 6.6 * zoom, maxWidth: 'none' }}
          role="group"
          aria-label="Interactive concept diagram"
        >
          <rect width="100%" height="100%" fill="#f6f4ec" />
          {tree ? (
            <>
              <rect x="24" y={center.y - 24} width="148" height="48" rx="10" fill="#142f4f" />
              <text fill="#fff" fontSize="16" x="98" y={center.y + 6}>
                My notebooks
              </text>
              {books.map((group) => {
                const y =
                  18 + group.reduce((v, n) => v + items.indexOf(n) * 88 + 44, 0) / group.length
                return (
                  <g key={group[0].book}>
                    <path
                      d={'M172 ' + center.y + ' H222 V' + y + ' H274'}
                      fill="none"
                      stroke="#597089"
                      strokeWidth={2}
                    />
                    <rect x="274" y={y - 24} width="206" height="48" rx="10" fill="#e6ded1" />
                    <text x="377" y={y + 6} fontSize="15" fill="#142f4f">
                      {shorten(group[0].title, 22)}
                    </text>
                    {group.map((n) => {
                      const point = { x: 680, y: items.indexOf(n) * 88 + 62 }
                      return (
                        <g key={n.id}>
                          <path
                            d={'M480 ' + y + ' H524 V' + point.y + ' H581'}
                            fill="none"
                            stroke="#597089"
                            strokeWidth={2}
                          />
                          <Badge node={n} point={point} active={focus === n} select={select} />
                        </g>
                      )
                    })}
                  </g>
                )
              })}
            </>
          ) : (
            <>
              {branches.map(({ edge }, i) => (
                <line
                  key={edge.key}
                  x1={center.x}
                  y1={center.y}
                  x2={points[i].x}
                  y2={points[i].y}
                  stroke={
                    edge.basis === 'prerequisite'
                      ? '#166252'
                      : edge.basis === 'inferred'
                        ? '#b34d27'
                        : '#526982'
                  }
                  strokeWidth={2}
                  strokeDasharray={edge.basis === 'inferred' ? '6 5' : undefined}
                />
              ))}
              {branches.map(({ node }, i) => (
                <Badge key={node.id} node={node} point={points[i]} active={false} select={select} />
              ))}
              <Badge node={focus} point={center} active select={select} />
            </>
          )}
        </svg>
      </div>
      <p>
        {tree
          ? 'Grouped by notebook.'
          : 'Solid lines show cited links. Dashed lines show suggestions.'}{' '}
        Select a topic to explore it. Drag or scroll to pan.
      </p>
      <div className="map-tools">
        <label className="quiz-check">
          <input type="checkbox" checked={include} onChange={(e) => reference(e.target.checked)} />
          Include passages and references
        </label>
        <button className="workspace-action" onClick={save}>
          <Download size={16} />
          Download SVG
        </button>
      </div>
    </div>
  )
}
