import { hashString } from '../lib/utils'

/** Pencil colours for the creature pieces. Index 1 is the first colour. */
export const INK_PALETTE = [
  '#0f172a',
  '#64748b',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#0ea5e9',
  '#a855f7',
  '#92400e',
  '#14b8a6',
  '#ec4899',
  '#fbbf24',
]

/** A piece is 4:3. Pencil points use this space, so every screen draws the same line. */
export const INK_W = 1000
export const INK_H = 750

/** The caps keep twelve pieces well under the 64 KB room state limit. */
export const MAX_TILE_POINTS = 380
export const MAX_TILE_STROKES = 40
export const MAX_TILE_PAYLOAD = 2600

/** An empty piece carries no strokes. */
export const EMPTY_INK = ''

/** A full-piece rectangle, used by the fill tool. */
export const TILE_FILL_PATH = [
  encodePoint(0, 0),
  encodePoint(INK_W, 0),
  encodePoint(INK_W, INK_H),
  encodePoint(0, INK_H),
].join(' ')

export type InkPoint = { x: number; y: number }

export type InkStroke = {
  /** Index in INK_PALETTE, from 1. */
  color: number
  /** Line width in tile units. */
  width: number
  /** Points as four base36 chars each: two for x, two for y. */
  path: string
  /** A stamp or a fill is a closed shape, not a line. */
  fill?: boolean
}

export function encodePoint(x: number, y: number): string {
  const px = Math.max(0, Math.min(INK_W, Math.round(x)))
  const py = Math.max(0, Math.min(INK_H, Math.round(y)))
  return px.toString(36).padStart(2, '0') + py.toString(36).padStart(2, '0')
}

export function decodePoints(path: string): InkPoint[] {
  const points: InkPoint[] = []
  for (const token of path.split(' ')) {
    if (token.length !== 4 || !/^[0-9a-z]{4}$/.test(token)) continue
    const x = Number.parseInt(token.slice(0, 2), 36)
    const y = Number.parseInt(token.slice(2), 36)
    if (!Number.isInteger(x) || !Number.isInteger(y) || x > INK_W || y > INK_H) continue
    points.push({ x, y })
  }
  return points
}

export function appendPoint(path: string, point: InkPoint): string {
  const next = encodePoint(point.x, point.y)
  return path ? `${path} ${next}` : next
}

export function countInkPoints(strokes: InkStroke[]): number {
  return strokes.reduce((sum, stroke) => sum + stroke.path.split(' ').filter(Boolean).length, 0)
}

export function encodeInk(strokes: InkStroke[]): string {
  return strokes
    .map((stroke) => `${stroke.color},${stroke.width},${stroke.fill ? 1 : 0}:${stroke.path}`)
    .join('|')
}

export function decodeInk(raw: string | undefined): InkStroke[] {
  if (!raw) return []
  const strokes: InkStroke[] = []
  for (const part of raw.split('|')) {
    if (strokes.length >= MAX_TILE_STROKES) break
    const at = part.indexOf(':')
    if (at <= 0) continue
    const meta = part.slice(0, at).split(',')
    if (meta.length < 2 || meta.length > 3) continue
    const color = Number(meta[0])
    const width = Number(meta[1])
    if (!Number.isInteger(color) || color < 1 || color > INK_PALETTE.length) continue
    if (!Number.isFinite(width) || width < 1 || width > 12) continue
    if (meta.length === 3 && meta[2] !== '0' && meta[2] !== '1') continue
    const points = decodePoints(part.slice(at + 1))
    if (!points.length) continue
    const path = points.map((point) => encodePoint(point.x, point.y)).join(' ')
    strokes.push({ color, width, path, fill: meta[2] === '1' })
  }
  return strokes
}

/** The host checks every piece before it reaches shared state. */
export function isInkPayload(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  if (raw.length > MAX_TILE_PAYLOAD) return false
  if (!raw) return true
  const parts = raw.split('|')
  if (parts.length > MAX_TILE_STROKES) return false
  let points = 0
  for (const part of parts) {
    const at = part.indexOf(':')
    if (at <= 0) return false
    const meta = part.slice(0, at).split(',')
    if (meta.length < 2 || meta.length > 3) return false
    const color = Number(meta[0])
    const width = Number(meta[1])
    if (!Number.isInteger(color) || color < 1 || color > INK_PALETTE.length) return false
    if (!Number.isFinite(width) || width < 1 || width > 12) return false
    if (meta.length === 3 && meta[2] !== '0' && meta[2] !== '1') return false
    for (const token of part.slice(at + 1).split(' ')) {
      if (!/^[0-9a-z]{4}$/.test(token)) return false
      const x = Number.parseInt(token.slice(0, 2), 36)
      const y = Number.parseInt(token.slice(2), 36)
      if (!Number.isInteger(x) || !Number.isInteger(y) || x > INK_W || y > INK_H) return false
      points += 1
      if (points > MAX_TILE_POINTS) return false
    }
  }
  return points > 0
}

/** A deterministic freehand doodle for a demo bot. */
export function botInk(seed: string): string {
  const rand = mulberry32(hashString(seed))
  const strokes: InkStroke[] = []
  const count = 3 + Math.floor(rand() * 3)
  for (let index = 0; index < count; index += 1) {
    const color = 1 + Math.floor(rand() * INK_PALETTE.length)
    const width = 4 + Math.floor(rand() * 3) * 2
    let x = 100 + Math.floor(rand() * 800)
    let y = 80 + Math.floor(rand() * 590)
    const path: string[] = []
    const steps = 7 + Math.floor(rand() * 10)
    for (let step = 0; step < steps; step += 1) {
      path.push(encodePoint(x, y))
      x = Math.max(0, Math.min(INK_W, x + Math.round((rand() - 0.5) * 260)))
      y = Math.max(0, Math.min(INK_H, y + Math.round((rand() - 0.5) * 200)))
    }
    strokes.push({ color, width, path: path.join(' ') })
  }
  return encodeInk(strokes)
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------- stamps

export type InkStamp = {
  id: string
  name: string
  /** Closed shape points in a 0..1 square. */
  points: Array<[number, number]>
}

function starPoints(teeth: number, inner: number): Array<[number, number]> {
  const points: Array<[number, number]> = []
  for (let i = 0; i < teeth * 2; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / teeth
    const radius = i % 2 === 0 ? 0.48 : inner
    points.push([0.5 + Math.cos(angle) * radius, 0.5 + Math.sin(angle) * radius])
  }
  return points
}

function circlePoints(): Array<[number, number]> {
  const points: Array<[number, number]> = []
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2
    points.push([0.5 + Math.cos(angle) * 0.46, 0.5 + Math.sin(angle) * 0.46])
  }
  return points
}

function heartPoints(): Array<[number, number]> {
  const points: Array<[number, number]> = []
  for (let i = 0; i < 28; i += 1) {
    const t = (i / 28) * Math.PI * 2
    const x = 16 * Math.sin(t) ** 3
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    points.push([0.5 + x / 40, 0.5 - y / 40])
  }
  return points
}

export const STAMP_SHAPES: InkStamp[] = [
  { id: 'star', name: 'Star', points: starPoints(5, 0.21) },
  { id: 'heart', name: 'Heart', points: heartPoints() },
  { id: 'dot', name: 'Dot', points: circlePoints() },
  { id: 'triangle', name: 'Triangle', points: [[0.5, 0.06], [0.95, 0.92], [0.05, 0.92]] },
  { id: 'diamond', name: 'Diamond', points: [[0.5, 0.04], [0.96, 0.5], [0.5, 0.96], [0.04, 0.5]] },
  { id: 'flower', name: 'Flower', points: starPoints(8, 0.24) },
  { id: 'sun', name: 'Sun', points: starPoints(12, 0.32) },
  {
    id: 'bolt',
    name: 'Bolt',
    points: [[0.56, 0.04], [0.24, 0.56], [0.45, 0.56], [0.36, 0.96], [0.76, 0.4], [0.53, 0.4], [0.64, 0.04]],
  },
  {
    id: 'drop',
    name: 'Drop',
    points: [
      [0.5, 0.04], [0.62, 0.22], [0.78, 0.38], [0.88, 0.56], [0.84, 0.74],
      [0.7, 0.9], [0.5, 0.96], [0.3, 0.9], [0.16, 0.74], [0.12, 0.56], [0.22, 0.38], [0.38, 0.22],
    ],
  },
  {
    id: 'cross',
    name: 'Cross',
    points: [
      [0.38, 0.06], [0.62, 0.06], [0.62, 0.38], [0.94, 0.38], [0.94, 0.62], [0.62, 0.62],
      [0.62, 0.94], [0.38, 0.94], [0.38, 0.62], [0.06, 0.62], [0.06, 0.38], [0.38, 0.38],
    ],
  },
  {
    id: 'arrow',
    name: 'Arrow',
    points: [[0.08, 0.38], [0.58, 0.38], [0.58, 0.16], [0.94, 0.5], [0.58, 0.84], [0.58, 0.62], [0.08, 0.62]],
  },
  { id: 'square', name: 'Square', points: [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]] },
]

/** Turn a stamp shape into a closed path around the tapped point. */
export function stampPath(stamp: InkStamp, center: InkPoint, size = 300): string {
  return stamp.points
    .map(([x, y]) => encodePoint(center.x + (x - 0.5) * size, center.y + (y - 0.5) * size))
    .join(' ')
}

// ---------------------------------------------------------------- drawing

/** Draw pencil strokes and filled stamps into a rectangle. */
export function renderInk(
  ctx: CanvasRenderingContext2D,
  strokes: InkStroke[],
  x: number,
  y: number,
  width: number,
  height: number,
  background = true,
): void {
  const scaleX = width / INK_W
  const scaleY = height / INK_H
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, width, height)
  ctx.clip()
  if (background) {
    ctx.fillStyle = '#fdfaf3'
    ctx.fillRect(x, y, width, height)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const stroke of strokes) {
    const points = decodePoints(stroke.path)
    if (!points.length) continue
    const color = INK_PALETTE[stroke.color - 1] ?? INK_PALETTE[0]
    ctx.strokeStyle = color
    ctx.fillStyle = color
    if (stroke.fill) {
      ctx.beginPath()
      points.forEach((point, index) => {
        const px = x + point.x * scaleX
        const py = y + point.y * scaleY
        if (index === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.closePath()
      ctx.fill()
      continue
    }
    const lineWidth = Math.max(1, stroke.width * scaleX)
    ctx.lineWidth = lineWidth
    const first = points[0]
    if (points.length === 1) {
      ctx.beginPath()
      ctx.arc(x + first.x * scaleX, y + first.y * scaleY, lineWidth / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.beginPath()
    ctx.moveTo(x + first.x * scaleX, y + first.y * scaleY)
    for (let i = 1; i < points.length - 1; i += 1) {
      const px = x + points[i].x * scaleX
      const py = y + points[i].y * scaleY
      const nx = x + points[i + 1].x * scaleX
      const ny = y + points[i + 1].y * scaleY
      ctx.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2)
    }
    const last = points[points.length - 1]
    ctx.lineTo(x + last.x * scaleX, y + last.y * scaleY)
    ctx.stroke()
  }
  ctx.restore()
}

// ---------------------------------------------------------------- piece guide

/** The creature art in public/creatures, keyed by its emoji code points. */
export function creatureArt(emoji: string): string {
  const code = [...emoji]
    .filter((char) => char !== '\uFE0F')
    .map((char) => char.codePointAt(0)?.toString(16))
    .join('-')
  return `/creatures/${code}.svg`
}

const guideCache = new Map<string, HTMLCanvasElement>()

/**
 * Show the light piece of the creature picture that belongs in this tile.
 * The full picture is stretched over the whole piece board, so the slices line up.
 * The tile is cached, so a pointer move never rasterizes the whole board again.
 */
export function renderGuide(
  ctx: CanvasRenderingContext2D,
  art: HTMLImageElement | null,
  cell: { col: number; row: number },
  layout: { cols: number; rows: number },
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  if (!art?.naturalWidth) return
  const key = `${art.src}|${cell.col},${cell.row}|${layout.cols}x${layout.rows}|${width}x${height}`
  let tile = guideCache.get(key)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = width
    tile.height = height
    const tileCtx = tile.getContext('2d')
    if (!tileCtx) return
    // Draw the whole picture at board size. The tile keeps its own slice only.
    tileCtx.drawImage(
      art,
      -cell.col * width,
      -cell.row * height,
      layout.cols * width,
      layout.rows * height,
    )
    if (guideCache.size > 8) {
      const oldest = guideCache.keys().next().value
      if (oldest) guideCache.delete(oldest)
    }
    guideCache.set(key, tile)
  }
  ctx.save()
  ctx.globalAlpha = 0.2
  ctx.drawImage(tile, x, y, width, height)
  ctx.restore()
}
