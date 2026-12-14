import { hashString } from '../lib/utils'

/** Pencil colours for the creature parts. Index 1 is the first colour. */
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

/** A part tile is 4:3. Pencil points use this space, so every screen draws the same line. */
export const INK_W = 1000
export const INK_H = 750

/** The caps keep twelve tiles well under the 64 KB room state limit. */
export const MAX_TILE_POINTS = 380
export const MAX_TILE_STROKES = 40
export const MAX_TILE_PAYLOAD = 2600

/** An empty tile carries no strokes. */
export const EMPTY_INK = ''

export type InkPoint = { x: number; y: number }

export type InkStroke = {
  /** Index in INK_PALETTE, from 1. */
  color: number
  /** Line width in tile units. */
  width: number
  /** Points as four base36 chars each: two for x, two for y. */
  path: string
}

export function encodePoint(x: number, y: number): string {
  const px = Math.max(0, Math.min(INK_W, Math.round(x)))
  const py = Math.max(0, Math.min(INK_H, Math.round(y)))
  return px.toString(36).padStart(2, '0') + py.toString(36).padStart(2, '0')
}

/** Read the points of one stroke, and drop anything that does not fit the tile. */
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

/** Add one point to a stroke path. */
export function appendPoint(path: string, point: InkPoint): string {
  const next = encodePoint(point.x, point.y)
  return path ? `${path} ${next}` : next
}

export function countInkPoints(strokes: InkStroke[]): number {
  return strokes.reduce((sum, stroke) => sum + stroke.path.split(' ').filter(Boolean).length, 0)
}

export function encodeInk(strokes: InkStroke[]): string {
  return strokes.map((stroke) => `${stroke.color},${stroke.width}:${stroke.path}`).join('|')
}

export function decodeInk(raw: string | undefined): InkStroke[] {
  if (!raw) return []
  const strokes: InkStroke[] = []
  for (const part of raw.split('|')) {
    if (strokes.length >= MAX_TILE_STROKES) break
    const at = part.indexOf(':')
    if (at <= 0) continue
    const meta = part.slice(0, at).split(',')
    if (meta.length !== 2) continue
    const color = Number(meta[0])
    const width = Number(meta[1])
    if (!Number.isInteger(color) || color < 1 || color > INK_PALETTE.length) continue
    if (!Number.isFinite(width) || width < 1 || width > 12) continue
    const points = decodePoints(part.slice(at + 1))
    if (!points.length) continue
    strokes.push({ color, width, path: points.map((point) => encodePoint(point.x, point.y)).join(' ') })
  }
  return strokes
}

/** The host checks every tile before it reaches shared state. */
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
    if (meta.length !== 2) return false
    const color = Number(meta[0])
    const width = Number(meta[1])
    if (!Number.isInteger(color) || color < 1 || color > INK_PALETTE.length) return false
    if (!Number.isFinite(width) || width < 1 || width > 12) return false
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
  const count = 2 + Math.floor(rand() * 3)
  for (let index = 0; index < count; index += 1) {
    const color = 1 + Math.floor(rand() * INK_PALETTE.length)
    const width = 4 + Math.floor(rand() * 3) * 2
    let x = 100 + Math.floor(rand() * 800)
    let y = 80 + Math.floor(rand() * 590)
    const path: string[] = []
    const steps = 6 + Math.floor(rand() * 10)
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

/** Draw pencil strokes into a rectangle. Smooth through the middle of each point. */
export function renderInk(
  ctx: CanvasRenderingContext2D,
  strokes: InkStroke[],
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const scaleX = width / INK_W
  const scaleY = height / INK_H
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, width, height)
  ctx.clip()
  ctx.fillStyle = '#fdfaf3'
  ctx.fillRect(x, y, width, height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const stroke of strokes) {
    const points = decodePoints(stroke.path)
    if (!points.length) continue
    const color = INK_PALETTE[stroke.color - 1] ?? INK_PALETTE[0]
    ctx.strokeStyle = color
    ctx.fillStyle = color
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
