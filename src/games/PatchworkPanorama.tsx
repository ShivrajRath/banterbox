import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  Check,
  Download,
  Eraser,
  Lock,
  PaintBucket,
  Palette as PaletteIcon,
  Pencil,
  RotateCcw,
  Sparkles,
  Stamp,
  Undo2,
} from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { MURAL_THEMES } from './coopDecks'
import { STAMPS, STAMP_COLORS, type MuralStamp } from './stamps'
import {
  MURAL_PALETTE,
  TILE_H,
  TILE_W,
  decodeGrid,
  emptyGrid,
  encodeGrid,
  floodFill,
  inTile,
  neighborsOf,
  paintCell,
  renderTile,
  stampInto,
  type TileGrid,
} from './muralGrid'
import { GameCard, IntroActions, SpectatorHint } from './shared'
import { PlayerAvatar } from '../components/Avatar'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { downloadCanvas } from '../lib/download'

const ACCENT = '#FB923C'
const CELL = 20
const CANVAS_W = TILE_W * CELL
const CANVAS_H = TILE_H * CELL
const BRUSH_SIZES = [1, 2, 3]

function toCell(event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } | null {
  const rect = event.currentTarget.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * TILE_W)
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * TILE_H)
  return inTile(x, y) ? { x, y } : null
}

function strokeBetween(from: { x: number; y: number }, to: { x: number; y: number }): Array<{ x: number; y: number }> {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))
  if (steps === 0) return [to]
  const points: Array<{ x: number; y: number }> = []
  for (let i = 1; i <= steps; i += 1) {
    points.push({
      x: Math.round(from.x + ((to.x - from.x) * i) / steps),
      y: Math.round(from.y + ((to.y - from.y) * i) / steps),
    })
  }
  return points
}

function StampPreview({ stamp }: { stamp: MuralStamp }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    stamp.art.forEach((row, y) => {
      for (let x = 0; x < row.length; x += 1) {
        const key = row[x]
        if (key === '.') continue
        ctx.fillStyle = STAMP_COLORS[key] ?? '#0f172a'
        ctx.fillRect(x * 4, y * 4, 4, 4)
      }
    })
  }, [stamp])
  return (
    <canvas
      ref={ref}
      width={stamp.w * 4}
      height={stamp.h * 4}
      className="h-8 w-auto"
      aria-hidden="true"
    />
  )
}

/** A 12px strip of the neighbour's edge, so both sides can meet. */
function BleedStrip({ raw, side, color }: { raw: string | null; side: 'left' | 'right' | 'up' | 'down'; color: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (!raw) return
    const grid = decodeGrid(raw)
    const vertical = side === 'left' || side === 'right'
    const cell = 10
    const blocks: Array<{ x: number; y: number; w: number; h: number; color: string }> = []
    const push = (cx: number, cy: number, px: number, py: number) => {
      const value = grid[cy * TILE_W + cx]
      if (!value) return
      blocks.push({ x: px, y: py, w: cell, h: cell, color: MURAL_PALETTE[value - 1] })
    }
    if (vertical) {
      const columns = side === 'left' ? [TILE_W - 1, TILE_W - 2] : [0, 1]
      for (let y = 0; y < TILE_H; y += 1) {
        columns.forEach((cx, order) => {
          const px = side === 'left' ? order * cell : (1 - order) * cell
          push(cx, y, px, y * cell)
        })
      }
    } else {
      const rows = side === 'up' ? [TILE_H - 1, TILE_H - 2] : [0, 1]
      for (let x = 0; x < TILE_W; x += 1) {
        rows.forEach((cy, order) => {
          const py = side === 'up' ? order * cell : (1 - order) * cell
          push(x, cy, x * cell, py)
        })
      }
    }
    for (const block of blocks) {
      ctx.globalAlpha = 0.85
      ctx.fillStyle = block.color
      ctx.fillRect(block.x, block.y, block.w, block.h)
    }
    ctx.globalAlpha = 1
    // A soft edge marker, so the strip reads as "next door" and not as your own paint.
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 2
    ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2)
    ctx.globalAlpha = 1
  }, [raw, side, color])

  const vertical = side === 'left' || side === 'right'
  return (
    <canvas
      ref={ref}
      width={vertical ? 20 : TILE_W * 10}
      height={vertical ? TILE_H * 10 : 20}
      className={cn(
        'pointer-events-none absolute opacity-60',
        side === 'left' && 'bottom-0 left-0 top-0 h-full w-3',
        side === 'right' && 'bottom-0 right-0 top-0 h-full w-3',
        side === 'up' && 'left-0 right-0 top-0 h-3 w-full',
        side === 'down' && 'bottom-0 left-0 right-0 h-3 w-full',
      )}
      aria-hidden="true"
    />
  )
}

function PosterTile({ raw, delay, revealed }: { raw: string | null; delay: number; revealed: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const cell = 12
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    if (!raw) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    renderTile(ctx, decodeGrid(raw), 0, 0, cell)
  }, [raw])
  return (
    <canvas
      ref={ref}
      width={TILE_W * cell}
      height={TILE_H * cell}
      className={cn(
        'block h-auto w-full transition-all duration-700 ease-out',
        revealed ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-[1.06] opacity-0',
      )}
      style={{ transitionDelay: `${delay}ms` }}
      aria-hidden="true"
    />
  )
}

function posterBlob(state: PartyState): HTMLCanvasElement | null {
  const mural = state.mural
  if (!mural) return null
  const cell = 14
  const width = mural.cols * TILE_W * cell
  const height = mural.rows * TILE_H * cell
  const header = 130
  const footer = 70
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height + header + footer
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const theme = MURAL_THEMES[mural.themeIndex] ?? MURAL_THEMES[0]
  const slots = mural.cols * mural.rows
  // A late joiner can hold a place in the room without a slot in the grid.
  const painters = mural.participants.slice(0, slots)
  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#0f172a'
  ctx.font = '800 44px "Trebuchet MS", system-ui, sans-serif'
  ctx.fillText(`${theme.emoji} ${theme.name}`, 44, 66)
  ctx.fillStyle = '#64748b'
  ctx.font = '600 20px system-ui, sans-serif'
  ctx.fillText('A Patchwork Panorama, painted one hidden tile at a time.', 44, 100)

  painters.forEach((id, index) => {
    const cx = (index % mural.cols) * TILE_W * cell
    const cy = header + Math.floor(index / mural.cols) * TILE_H * cell
    const raw = mural.tiles[id]
    if (raw) {
      renderTile(ctx, decodeGrid(raw), cx, cy, cell)
    } else {
      const sky = ctx.createLinearGradient(0, cy, 0, cy + TILE_H * cell)
      sky.addColorStop(0, '#dbeafe')
      sky.addColorStop(1, '#f0f9ff')
      ctx.fillStyle = sky
      ctx.fillRect(cx, cy, TILE_W * cell, TILE_H * cell)
    }
  })
  // Spare slots in an uneven grid stay open sky, never blank paper.
  for (let index = painters.length; index < slots; index += 1) {
    const cx = (index % mural.cols) * TILE_W * cell
    const cy = header + Math.floor(index / mural.cols) * TILE_H * cell
    const sky = ctx.createLinearGradient(0, cy, 0, cy + TILE_H * cell)
    sky.addColorStop(0, '#dbeafe')
    sky.addColorStop(1, '#f0f9ff')
    ctx.fillStyle = sky
    ctx.fillRect(cx, cy, TILE_W * cell, TILE_H * cell)
  }

  ctx.fillStyle = '#64748b'
  ctx.font = '600 18px system-ui, sans-serif'
  const names = painters
    .map((id) => state.players.find((player) => player.id === id)?.name)
    .filter(Boolean)
    .join(' · ')
  ctx.fillText(names.length > 120 ? `${names.slice(0, 117)}…` : names, 44, canvas.height - 28)
  ctx.textAlign = 'right'
  ctx.fillText(`Banterbox · room ${state.roomCode}`, width - 44, canvas.height - 28)
  return canvas
}

export function PatchworkPanorama({
  state,
  selfId,
  isHost,
  send,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
}) {
  const mural = state.mural
  const myIndex = mural ? mural.participants.indexOf(selfId) : -1
  const amParticipant = myIndex >= 0
  const myRaw = mural && amParticipant ? mural.tiles[selfId] ?? null : null
  const isDone = Boolean(mural?.done.includes(selfId))
  const [grid, setGrid] = useState<TileGrid>(() => decodeGrid(myRaw ?? undefined))
  const gridRef = useRef<TileGrid>(grid)
  const commit = (next: TileGrid) => {
    gridRef.current = next
    setGrid(next)
  }
  const [tool, setTool] = useState<'brush' | 'fill' | 'stamp'>('brush')
  const [color, setColor] = useState(3)
  const [size, setSize] = useState(2)
  const [stampId, setStampId] = useState(STAMPS[0]?.id ?? '')
  const [revealed, setRevealed] = useState(false)
  const history = useRef<string[]>([])
  const drawing = useRef(false)
  const lastCell = useRef<{ x: number; y: number } | null>(null)
  const lastRaw = useRef<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sendRef = useRef(send)
  sendRef.current = send

  const theme = mural ? MURAL_THEMES[mural.themeIndex] ?? MURAL_THEMES[0] : MURAL_THEMES[0]
  const stamp = STAMPS.find((item) => item.id === stampId) ?? STAMPS[0]

  useEffect(() => {
    const next = decodeGrid(myRaw ?? undefined)
    gridRef.current = next
    setGrid(next)
    lastRaw.current = myRaw
  }, [myRaw, state.round])

  useEffect(() => {
    if (state.phase !== 'REVEAL') {
      setRevealed(false)
      return
    }
    const id = window.setTimeout(() => setRevealed(true), 120)
    return () => window.clearTimeout(id)
  }, [state.phase, state.round])

  // A new session starts from a clean tile, so old undo steps never come back.
  useEffect(() => {
    if (state.phase !== 'INTRO') return
    history.current = []
    drawing.current = false
    lastCell.current = null
  }, [state.phase, state.round])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    renderTile(ctx, grid, 0, 0, CELL)
    if (isDone) {
      ctx.fillStyle = 'rgba(248,250,252,.35)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
  }, [grid, isDone])

  useEffect(() => {
    redraw()
  }, [redraw])

  const publish = (next: TileGrid) => {
    const raw = encodeGrid(next)
    lastRaw.current = raw
    sendRef.current({ type: 'muralTile', tile: raw })
  }

  const remember = () => {
    history.current = [...history.current.slice(-19), encodeGrid(gridRef.current)]
  }

  if (!mural) return null

  const owners = mural.participants
  const neighbors = myIndex >= 0 ? neighborsOf(myIndex, mural.cols, mural.rows, owners) : null
  const neighborPlayer = (id: string | null) => (id ? state.players.find((player) => player.id === id) ?? null : null)
  // Count only players still in the room, so a player who left cannot stall the "done" chip.
  const presentOwners = owners.filter((id) => state.players.some((player) => player.id === id))
  const doneCount = presentOwners.filter((id) => mural.done.includes(id)).length
  const locked = isDone || state.phase !== 'INPUT' || !amParticipant

  const applyStamp = (cellX: number, cellY: number) => {
    if (!stamp) return
    remember()
    const next = new Uint8Array(gridRef.current)
    stampInto(next, stamp, cellX, cellY)
    commit(next)
    publish(next)
    sfx.play('click')
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (locked) return
    event.preventDefault()
    const cell = toCell(event)
    if (!cell) return
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture can fail on old browsers. Painting still works.
    }
    if (tool === 'stamp') {
      applyStamp(cell.x, cell.y)
      return
    }
    remember()
    const next = new Uint8Array(gridRef.current)
    if (tool === 'fill') {
      floodFill(next, cell.x, cell.y, color)
      commit(next)
      publish(next)
      sfx.play('click')
      return
    }
    drawing.current = true
    lastCell.current = cell
    paintCell(next, cell.x, cell.y, color, size)
    commit(next)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (locked || !drawing.current || tool !== 'brush') return
    const cell = toCell(event)
    if (!cell) return
    const previous = lastCell.current
    if (!previous || (previous.x === cell.x && previous.y === cell.y)) return
    const next = new Uint8Array(gridRef.current)
    for (const point of strokeBetween(previous, cell)) paintCell(next, point.x, point.y, color, size)
    lastCell.current = cell
    commit(next)
  }

  const finishStroke = () => {
    if (!drawing.current) return
    drawing.current = false
    lastCell.current = null
    publish(gridRef.current)
  }

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <PaletteIcon className="h-3.5 w-3.5" /> This panorama
          </p>
          <p className="mt-2 font-display text-2xl font-black text-slate-900 sm:text-3xl">
            <span aria-hidden="true" className="mr-2">
              {theme.emoji}
            </span>
            {theme.name}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{theme.prompt}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {STAMPS.slice(0, 10).map((item) => (
              <span key={item.id} className="rounded-xl border border-slate-900/10 bg-white p-1.5">
                <StampPreview stamp={item} />
              </span>
            ))}
            <span className="self-center text-[11px] font-bold text-slate-500">+ {STAMPS.length - 10} more</span>
          </div>
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const tileCount = mural.cols * mural.rows
    return (
      <div className="space-y-3">
        <div className="overflow-hidden rounded-3xl border border-slate-900/10 bg-white p-3 shadow-sm sm:p-5">
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> The big reveal
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-slate-900 sm:text-3xl">
                <span aria-hidden="true" className="mr-2">
                  {theme.emoji}
                </span>
                {theme.name}
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="btn px-3 py-2 text-xs text-white"
                style={{ background: ACCENT }}
                onClick={() => {
                  const canvas = posterBlob(state)
                  if (canvas) {
                    downloadCanvas(canvas, `patchwork-panorama-${state.roomCode}.png`)
                    sfx.play('star')
                  }
                }}
              >
                <Download className="h-3.5 w-3.5" /> Download Team Poster
              </button>
              {isHost ? (
                <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'replay' })}>
                  <RotateCcw className="h-3.5 w-3.5" /> New panorama
                </button>
              ) : null}
              <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'lobby' })}>
                Back to the game list
              </button>
            </div>
          </div>

          <div
            className="mt-4 grid overflow-hidden rounded-2xl border-4 border-white shadow-[0_18px_50px_-24px_rgba(15,23,42,.55)] transition-transform duration-[1200ms] ease-out"
            style={{
              gridTemplateColumns: `repeat(${mural.cols}, minmax(0,1fr))`,
              transform: revealed ? 'scale(1)' : 'scale(1.45)',
            }}
          >
            {Array.from({ length: tileCount }, (_, index) => {
              const owner = owners[index]
              const player = neighborPlayer(owner)
              const raw = owner ? mural.tiles[owner] ?? null : null
              if (!owner) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="aspect-[28/21] w-full bg-gradient-to-b from-sky-100 to-sky-50"
                    aria-label="Open sky"
                  />
                )
              }
              return (
                <div key={owner} className="relative">
                  <PosterTile raw={raw} delay={index * 60} revealed={revealed} />
                  {player ? (
                    <span className="absolute bottom-1 left-1 max-w-[90%] truncate rounded-full bg-white/85 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-slate-700 shadow-sm">
                      {player.name}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-center text-[11px] text-slate-500">
            Every border you lined up was a small miracle. {mural.participants.length} painters, one poster.
          </p>
        </div>
      </div>
    )
  }

  if (state.phase !== 'INPUT') return null

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-3">
        {!amParticipant ? <SpectatorHint /> : null}

        {amParticipant && isDone ? (
          <div className="flex items-center gap-2 rounded-2xl border border-mint/30 bg-mint/10 px-3 py-2 text-sm text-emerald-800">
            <Check className="h-4 w-4 shrink-0" /> Your tile is locked. Waiting for the rest of the room.
          </div>
        ) : null}

        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5" /> {amParticipant ? 'Your hidden tile' : 'No tile this time'}
              </p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                {theme.emoji} {theme.name}
              </p>
            </div>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Lock className="h-3 w-3 text-amber" /> {doneCount}/{presentOwners.length} done
            </span>
          </div>

          <div className="mx-auto mt-3 w-full max-w-[44rem]">
            <div className="relative aspect-[28/21] w-full overflow-hidden rounded-2xl border border-slate-900/10 bg-[#fdfaf3] shadow-inner">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={finishStroke}
                onPointerCancel={finishStroke}
                onContextMenu={(event) => event.preventDefault()}
                className={cn('absolute inset-0 h-full w-full touch-none', locked ? 'cursor-default' : 'cursor-crosshair')}
                aria-label={amParticipant ? 'Your mural tile' : 'An empty tile. You joined after the painting began.'}
              />
              {neighbors
                ? (['left', 'right', 'up', 'down'] as const).map((side) => {
                    const ownerId = neighbors[side]
                    if (!ownerId) return null
                    const player = neighborPlayer(ownerId)
                    return (
                      <BleedStrip
                        key={side}
                        raw={mural.tiles[ownerId] ?? null}
                        side={side}
                        color={player?.color ?? ACCENT}
                      />
                    )
                  })
                : null}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500">
              <span>You only see a 12px strip of your neighbours. Continue their lines.</span>
              <span className="font-bold text-slate-600">
                {neighbors
                  ? [
                      neighbors.left && 'left',
                      neighbors.right && 'right',
                      neighbors.up && 'above',
                      neighbors.down && 'below',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Edge tile'
                  : 'Watching'}
              </span>
            </div>
          </div>

          {!amParticipant ? (
            <p className="mt-3 rounded-xl border border-sky-400/25 bg-sky-50 px-3 py-2 text-xs text-sky-800">
              You joined after the painting began, so you have no tile this time.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'brush' as const, label: 'Marker', icon: Pencil },
                  { id: 'fill' as const, label: 'Bucket', icon: PaintBucket },
                  { id: 'stamp' as const, label: 'Stamp', icon: Stamp },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTool(item.id)}
                    disabled={isDone}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-40',
                      tool === item.id
                        ? 'border-transparent bg-slate-900 text-white'
                        : 'border-slate-900/10 bg-white text-slate-600 hover:bg-slate-900/5',
                    )}
                  >
                    <item.icon className="h-3.5 w-3.5" /> {item.label}
                  </button>
                ))}
                {tool === 'brush' ? (
                  <div className="flex items-center gap-1 rounded-xl border border-slate-900/10 bg-white p-1">
                    {BRUSH_SIZES.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSize(value)}
                        disabled={isDone}
                        className={cn(
                          'grid h-6 w-6 place-items-center rounded-lg text-[10px] font-black transition',
                          size === value ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-900/5',
                        )}
                        aria-label={`Marker size ${value}`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    className="btn-ghost px-2.5 py-1.5 text-xs"
                    disabled={isDone || !history.current.length}
                    onClick={() => {
                      const previous = history.current.pop()
                      if (!previous) return
                      const decoded = decodeGrid(previous)
                      commit(decoded)
                      publish(decoded)
                      sfx.play('click')
                    }}
                  >
                    <Undo2 className="h-3.5 w-3.5" /> Undo
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2.5 py-1.5 text-xs"
                    disabled={isDone}
                    onClick={() => {
                      remember()
                      const next = emptyGrid()
                      commit(next)
                      publish(next)
                    }}
                  >
                    <Eraser className="h-3.5 w-3.5" /> Clear
                  </button>
                  <button
                    type="button"
                    className="btn px-2.5 py-1.5 text-xs text-white"
                    style={{ background: ACCENT }}
                    disabled={isDone}
                    onClick={() => {
                      publish(gridRef.current)
                      sfx.play('lock')
                      send({ type: 'muralDone' })
                    }}
                  >
                    <Check className="h-3.5 w-3.5" /> I’m done
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {MURAL_PALETTE.map((hex, index) => {
                  const value = index + 1
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setColor(value)
                        setTool((current) => (current === 'stamp' ? 'brush' : current))
                      }}
                      disabled={isDone}
                      className={cn(
                        'h-7 w-7 rounded-full border-2 transition disabled:opacity-40',
                        color === value ? 'scale-110 border-slate-900' : 'border-white hover:scale-105',
                      )}
                      style={{ background: hex, boxShadow: '0 1px 3px rgba(15,23,42,.25)' }}
                      aria-label={`Colour ${hex}`}
                      aria-pressed={color === value}
                    />
                  )
                })}
                <span className="ml-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  marker + bucket
                </span>
              </div>
            </div>
          )}
        </GameCard>
      </div>

      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex items-center justify-between">
            <p className="eyebrow flex items-center gap-1.5">
              <Stamp className="h-3.5 w-3.5" /> Stamp shelf
            </p>
            <span className="text-[10px] font-bold text-slate-400">{STAMPS.length} stamps</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {tool === 'stamp' && stamp ? `Tap your tile to place the ${stamp.name}.` : 'Pick a stamp, then tap your tile.'}
          </p>
          <div className="no-scrollbar mt-2 grid max-h-56 grid-cols-5 gap-1 overflow-y-auto rounded-xl border border-slate-900/10 bg-slate-900/[0.02] p-1.5">
            {STAMPS.map((item) => (
              <button
                key={item.id}
                type="button"
                title={item.name}
                disabled={isDone}
                onClick={() => {
                  setStampId(item.id)
                  setTool('stamp')
                  sfx.play('click')
                }}
                className={cn(
                  'grid aspect-square place-items-center rounded-lg border transition disabled:opacity-40',
                  stampId === item.id && tool === 'stamp'
                    ? 'border-orange-400 bg-orange-100'
                    : 'border-transparent bg-white hover:border-slate-900/15',
                )}
              >
                <StampPreview stamp={item} />
              </button>
            ))}
          </div>
        </GameCard>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">Who is here</p>
          <ul className="mt-2 space-y-1">
            {owners.map((id, index) => {
              const player = state.players.find((item) => item.id === id)
              if (!player) return null
              const done = mural.done.includes(id)
              return (
                <li key={id} className="flex items-center gap-2 rounded-xl px-1.5 py-1">
                  <PlayerAvatar player={player} size="xs" />
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-700">
                    {player.name}
                    {id === selfId ? <span className="ml-1 text-[9px] uppercase text-orange-600">you</span> : null}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wide text-slate-400">
                    tile {(index % mural.cols) + 1}·{Math.floor(index / mural.cols) + 1}
                  </span>
                  {done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}
                </li>
              )
            })}
          </ul>
        </GameCard>

        {state.players.some((player) => player.isBot && mural.participants.includes(player.id)) ? (
          <p className="rounded-2xl border border-sky-400/25 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
            Demo bots already painted their tiles. Nobody knows what they made until the reveal.
          </p>
        ) : null}
      </div>
    </div>
  )
}
