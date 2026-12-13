import { STAMPS, STAMP_COLORS, type MuralStamp } from './stamps'
import { hashString } from '../lib/utils'

/** A shared tile grid. Every cell holds a palette index; 0 means paper. */
export const MURAL_PALETTE = [
  '#f8fafc',
  '#0f172a',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#0ea5e9',
  '#a855f7',
  '#92400e',
  '#fbbf24',
  '#14b8a6',
  '#ec4899',
]

const COLOR_TO_INDEX: Record<string, number> = MURAL_PALETTE.reduce<Record<string, number>>(
  (map, color, index) => {
    map[color] = index + 1
    return map
  },
  {},
)

/** STAMP_COLORS uses friendly keys. Map each key to the matching palette slot. */
export const STAMP_PALETTE: Record<string, number> = Object.fromEntries(
  Object.entries(STAMP_COLORS).map(([key, hex]) => [key, COLOR_TO_INDEX[hex] ?? 2]),
)

export const TILE_W = 28
export const TILE_H = 21
export const MAX_TILE_PAYLOAD = 2400

export type TileGrid = Uint8Array

export function emptyGrid(): TileGrid {
  return new Uint8Array(TILE_W * TILE_H)
}

/** Run-length encoding as `<count base36, 2 chars><value base36>`, 3 chars per run. */
export function encodeGrid(grid: TileGrid): string {
  let out = ''
  let index = 0
  while (index < grid.length) {
    const value = grid[index]
    let run = 1
    while (index + run < grid.length && grid[index + run] === value && run < 1295) run += 1
    out += `${run.toString(36).padStart(2, '0')}${value.toString(36)}`
    index += run
  }
  return out
}

export function decodeGrid(raw: string | undefined): TileGrid {
  const grid = emptyGrid()
  if (!raw) return grid
  let cell = 0
  for (let i = 0; i + 2 < raw.length; i += 3) {
    const run = Number.parseInt(raw.slice(i, i + 2), 36)
    const value = Number.parseInt(raw[i + 2], 36)
    if (!Number.isFinite(run) || !Number.isFinite(value) || run <= 0) break
    for (let n = 0; n < run && cell < grid.length; n += 1) {
      grid[cell] = value >= 0 && value <= MURAL_PALETTE.length ? value : 0
      cell += 1
    }
    if (cell >= grid.length) break
  }
  return grid
}

export function isTilePayload(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  if (!raw || raw.length > MAX_TILE_PAYLOAD || raw.length % 3 !== 0) return false
  if (!/^[0-9a-z]+$/.test(raw)) return false
  let cells = 0
  for (let i = 0; i + 2 < raw.length; i += 3) {
    const run = Number.parseInt(raw.slice(i, i + 2), 36)
    const value = Number.parseInt(raw[i + 2], 36)
    if (!Number.isFinite(run) || run <= 0) return false
    if (!Number.isFinite(value) || value < 0 || value > MURAL_PALETTE.length) return false
    cells += run
    if (cells > TILE_W * TILE_H) return false
  }
  return cells === TILE_W * TILE_H
}

export const EMPTY_TILE = encodeGrid(emptyGrid())

export function inTile(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < TILE_W && y < TILE_H
}

/** Chunky marker: a square of cells around the point. */
export function paintCell(grid: TileGrid, x: number, y: number, color: number, size = 2): void {
  const half = Math.floor(size / 2)
  for (let dy = -half; dy <= half; dy += 1) {
    for (let dx = -half; dx <= half; dx += 1) {
      const px = x + dx
      const py = y + dy
      if (inTile(px, py)) grid[py * TILE_W + px] = color
    }
  }
}

/** Paint-bucket fill over one contiguous area of the same colour. */
export function floodFill(grid: TileGrid, x: number, y: number, color: number): TileGrid {
  if (!inTile(x, y)) return grid
  const start = y * TILE_W + x
  const from = grid[start]
  if (from === color) return grid
  const stack = [start]
  while (stack.length) {
    const cell = stack.pop()
    if (cell === undefined) break
    if (grid[cell] !== from) continue
    grid[cell] = color
    const cx = cell % TILE_W
    const cy = Math.floor(cell / TILE_W)
    if (cx > 0) stack.push(cell - 1)
    if (cx < TILE_W - 1) stack.push(cell + 1)
    if (cy > 0) stack.push(cell - TILE_W)
    if (cy < TILE_H - 1) stack.push(cell + TILE_W)
  }
  return grid
}

export function stampInto(grid: TileGrid, stamp: MuralStamp, cx: number, cy: number): void {
  const ox = Math.round(cx - stamp.w / 2)
  const oy = Math.round(cy - stamp.h / 2)
  stamp.art.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const key = row[x]
      if (key === '.') continue
      const px = ox + x
      const py = oy + y
      if (inTile(px, py)) grid[py * TILE_W + px] = STAMP_PALETTE[key] ?? 2
    }
  })
}

/** Small deterministic PRNG, so demo-bot tiles look the same on every screen. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A playful, pre-filled tile for a demo bot. */
export function botTile(seed: string): string {
  const rand = mulberry32(hashString(seed))
  const grid = emptyGrid()
  const count = 4 + Math.floor(rand() * 3)
  for (let i = 0; i < count; i += 1) {
    const stamp = STAMPS[Math.floor(rand() * STAMPS.length)]
    if (!stamp) continue
    const cx = 3 + Math.floor(rand() * (TILE_W - 6))
    const cy = 3 + Math.floor(rand() * (TILE_H - 6))
    stampInto(grid, stamp, cx, cy)
  }
  const blobs = 1 + Math.floor(rand() * 2)
  for (let i = 0; i < blobs; i += 1) {
    const color = 1 + Math.floor(rand() * MURAL_PALETTE.length)
    const cx = Math.floor(rand() * TILE_W)
    const cy = Math.floor(rand() * TILE_H)
    paintCell(grid, cx, cy, color > MURAL_PALETTE.length ? 2 : color, 4)
  }
  return encodeGrid(grid)
}

/** A wide layout with one tile per player. The spare slots stay open sky. */
export function layoutFor(count: number): { cols: number; rows: number } {
  if (count <= 1) return { cols: 1, rows: 1 }
  if (count === 2) return { cols: 2, rows: 1 }
  if (count === 3) return { cols: 3, rows: 1 }
  if (count === 4) return { cols: 2, rows: 2 }
  if (count === 5 || count === 6) return { cols: 3, rows: 2 }
  if (count <= 8) return { cols: 4, rows: 2 }
  if (count === 9) return { cols: 3, rows: 3 }
  if (count <= 10) return { cols: 5, rows: 2 }
  return { cols: 4, rows: 3 }
}

export type Neighbors = {
  left: string | null
  right: string | null
  up: string | null
  down: string | null
}

export function neighborsOf(index: number, cols: number, rows: number, owners: string[]): Neighbors {
  const x = index % cols
  const y = Math.floor(index / cols)
  const at = (cx: number, cy: number): string | null => {
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return null
    return owners[cy * cols + cx] ?? null
  }
  return {
    left: at(x - 1, y),
    right: at(x + 1, y),
    up: at(x, y - 1),
    down: at(x, y + 1),
  }
}

/** Draw one tile grid into a canvas at the given cell size. */
export function renderTile(
  ctx: CanvasRenderingContext2D,
  grid: TileGrid,
  originX: number,
  originY: number,
  cell: number,
  paper = '#fdfaf3',
): void {
  ctx.fillStyle = paper
  ctx.fillRect(originX, originY, TILE_W * cell, TILE_H * cell)
  for (let y = 0; y < TILE_H; y += 1) {
    for (let x = 0; x < TILE_W; x += 1) {
      const value = grid[y * TILE_W + x]
      if (!value) continue
      ctx.fillStyle = MURAL_PALETTE[value - 1] ?? paper
      ctx.fillRect(originX + x * cell, originY + y * cell, cell + 0.25, cell + 0.25)
    }
  }
}
