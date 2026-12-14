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
import type { MuralState, PartyAction, PartyState } from '../types'
import { CREATURES, CREATURE_SLOTS, type Creature, type CreaturePart } from './coopDecks'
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

function creatureFor(mural: MuralState | null): Creature {
  return (mural ? CREATURES[mural.subjectIndex] : undefined) ?? CREATURES[0]
}

function presentPlayers(state: PartyState, mural: MuralState) {
  return state.players.filter((player) => mural.participants.includes(player.id))
}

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

/** A small board that shows where your part sits in the creature. */
function PartMap({ used, mine }: { used: number; mine: number }) {
  return (
    <div className="w-full rounded-xl border border-slate-900/10 bg-white p-1.5">
      <div className="grid aspect-[4/3] w-full grid-cols-4 grid-rows-3 gap-1">
        {CREATURE_SLOTS.slice(0, used).map((slot, index) => (
          <div
            key={index}
            style={{ gridColumn: slot.col + 1, gridRow: slot.row + 1 }}
            className={cn(
              'rounded-[5px] transition-colors',
              index === mine ? 'bg-orange-400 ring-2 ring-orange-200' : 'bg-slate-200',
            )}
          />
        ))}
      </div>
      <p className="mt-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {mine >= 0 ? 'Your spot' : 'Part map'}
      </p>
    </div>
  )
}

function PartRoster({
  state,
  mural,
  creature,
  selfId,
}: {
  state: PartyState
  mural: MuralState
  creature: Creature
  selfId: string
}) {
  const rows = Object.entries(mural.assignments).sort((a, b) => a[1] - b[1])
  if (!rows.length) return null
  return (
    <ul className="mt-2 space-y-1">
      {rows.map(([id, index]) => {
        const player = state.players.find((item) => item.id === id)
        const part = creature.parts[index]
        if (!player || !part) return null
        const done = mural.done.includes(id)
        return (
          <li key={id} className="flex items-center gap-2 rounded-xl px-1.5 py-1">
            <PlayerAvatar player={player} size="xs" />
            <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-700">
              {player.name}
              {id === selfId ? <span className="ml-1 text-[9px] uppercase text-orange-600">you</span> : null}
            </span>
            <span className="max-w-[6.5rem] truncate text-[10px] font-bold text-slate-500">{part.name}</span>
            {done ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Pencil className="h-3 w-3 shrink-0 text-slate-300" />
            )}
          </li>
        )
      })}
    </ul>
  )
}

type PlacedPart = {
  id: string
  index: number
  part: CreaturePart
  slot: { col: number; row: number }
}

function placedParts(mural: MuralState, creature: Creature): PlacedPart[] {
  const placed: PlacedPart[] = []
  for (const [id, index] of Object.entries(mural.assignments)) {
    const part = creature.parts[index]
    const slot = CREATURE_SLOTS[index]
    if (part && slot) placed.push({ id, index, part, slot })
  }
  return placed.sort((a, b) => a.index - b.index)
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
        'block h-full w-full transition-all duration-700 ease-out',
        revealed ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-90 opacity-0',
      )}
      style={{ transitionDelay: `${delay}ms` }}
      aria-hidden="true"
    />
  )
}

/** Draw the finished creature, with every part and every painter, into one PNG. */
function posterBlob(state: PartyState): HTMLCanvasElement | null {
  const mural = state.mural
  if (!mural) return null
  const creature = creatureFor(mural)
  const placed = placedParts(mural, creature)
  if (!placed.length) return null

  const minCol = Math.min(...placed.map((entry) => entry.slot.col))
  const maxCol = Math.max(...placed.map((entry) => entry.slot.col))
  const minRow = Math.min(...placed.map((entry) => entry.slot.row))
  const maxRow = Math.max(...placed.map((entry) => entry.slot.row))
  const cols = maxCol - minCol + 1
  const rows = maxRow - minRow + 1

  const cell = 14
  const gap = 8
  const tileW = TILE_W * cell
  const tileH = TILE_H * cell
  const boardW = cols * tileW + (cols - 1) * gap
  const boardH = rows * tileH + (rows - 1) * gap
  const margin = 44
  const header = 158
  const footer = 78
  // A tall creature makes a narrow board. Keep the title and the credits inside the image.
  const minWidth = 780
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(margin * 2 + boardW, minWidth)
  canvas.height = header + boardH + footer
  const width = canvas.width
  const boardX = Math.round((width - boardW) / 2)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#0f172a'
  ctx.font = '800 42px "Trebuchet MS", system-ui, sans-serif'
  ctx.fillText(`${creature.emoji} ${creature.name}`, margin, 74)
  ctx.fillStyle = '#64748b'
  ctx.font = '600 19px system-ui, sans-serif'
  ctx.fillText('A Patchwork Panorama creature, drawn one part at a time.', margin, 108)
  ctx.textAlign = 'right'
  ctx.fillText(`${placed.length} parts`, width - margin, 74)
  ctx.textAlign = 'left'

  for (const entry of placed) {
    const x = boardX + (entry.slot.col - minCol) * (tileW + gap)
    const y = header + (entry.slot.row - minRow) * (tileH + gap)
    const raw = mural.tiles[entry.id]
    if (raw) {
      renderTile(ctx, decodeGrid(raw), x, y, cell)
    } else {
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(x, y, tileW, tileH)
    }
    const label = entry.part.name.toUpperCase()
    ctx.font = '800 13px system-ui, sans-serif'
    const labelWidth = ctx.measureText(label).width + 14
    ctx.fillStyle = 'rgba(255,253,248,.9)'
    ctx.fillRect(x + 8, y + 8, labelWidth, 22)
    ctx.fillStyle = '#334155'
    ctx.fillText(label, x + 15, y + 23)
  }

  ctx.fillStyle = '#64748b'
  ctx.font = '600 17px system-ui, sans-serif'
  const names = placed
    .map((entry) => state.players.find((player) => player.id === entry.id)?.name)
    .filter(Boolean)
    .join(' · ')
  const roomLabel = `Banterbox · room ${state.roomCode}`
  const roomWidth = ctx.measureText(roomLabel).width
  const namesMax = width - margin * 2 - roomWidth - 32
  let namesLine = names || 'The room'
  if (ctx.measureText(namesLine).width > namesMax) {
    while (namesLine.length && ctx.measureText(`${namesLine}…`).width > namesMax) namesLine = namesLine.slice(0, -1)
    namesLine = `${namesLine.trimEnd()}…`
  }
  ctx.fillText(namesLine, margin, canvas.height - 28)
  ctx.textAlign = 'right'
  ctx.fillText(roomLabel, width - margin, canvas.height - 28)
  ctx.textAlign = 'left'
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
  const creature = creatureFor(mural)
  const myIndex = mural?.assignments[selfId]
  const amParticipant = typeof myIndex === 'number'
  const myPart = amParticipant ? creature.parts[myIndex] : undefined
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sendRef = useRef(send)
  sendRef.current = send

  const stamp = STAMPS.find((item) => item.id === stampId) ?? STAMPS[0]

  useEffect(() => {
    const next = decodeGrid(myRaw ?? undefined)
    gridRef.current = next
    setGrid(next)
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
    sendRef.current({ type: 'muralTile', tile: encodeGrid(next) })
  }

  const remember = () => {
    history.current = [...history.current.slice(-19), encodeGrid(gridRef.current)]
  }

  if (!mural) return null

  const present = presentPlayers(state, mural)
  const partCount = Object.keys(mural.assignments).length
  const doneCount = present.filter((player) => mural.done.includes(player.id)).length
  const locked = !amParticipant || isDone || state.phase !== 'INPUT'

  if (state.phase === 'INTRO') {
    const votes = CREATURES.map(
      (_, index) => present.filter((player) => mural.votes[player.id] === index).length,
    )
    const myVote = mural.votes[selfId]
    // Show the leading creature when this player has not voted yet.
    const leading = votes.reduce((best, count, index) => (count > (votes[best] ?? 0) ? index : best), 0)
    const previewIndex = typeof myVote === 'number' ? myVote : (votes[leading] ?? 0) > 0 ? leading : mural.subjectIndex
    const preview = creatureFor({ ...mural, subjectIndex: previewIndex })
    const previewParts = preview.parts.slice(0, Math.max(1, Math.min(present.length, 12)))
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <PaletteIcon className="h-3.5 w-3.5" /> Pick the creature
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Every player draws one part. The creature with the most votes gets built. No peeking at the other
            parts.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {CREATURES.map((item, index) => {
              const picked = myVote === index
              const count = votes[index] ?? 0
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    send({ type: 'muralVote', subject: index })
                    sfx.play('click')
                  }}
                  aria-pressed={picked}
                  className={cn(
                    'rounded-2xl border p-2.5 text-left transition',
                    picked
                      ? 'border-orange-400 bg-orange-50 shadow-sm'
                      : 'border-slate-900/10 bg-white hover:border-slate-900/25',
                  )}
                >
                  <span className="text-2xl" aria-hidden="true">
                    {item.emoji}
                  </span>
                  <span className="mt-1 block text-xs font-black text-slate-900">{item.name}</span>
                  <span className={cn('text-[10px] font-bold', picked ? 'text-orange-700' : 'text-slate-500')}>
                    {count ? `${count} vote${count === 1 ? '' : 's'}` : 'No votes yet'}
                  </span>
                </button>
              )
            })}
          </div>
        </GameCard>

        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="eyebrow">
              {preview.emoji} {preview.name}
            </p>
            <span className="text-[11px] font-bold text-slate-500">
              {present.length} {present.length === 1 ? 'part' : 'parts'} for {present.length}{' '}
              {present.length === 1 ? 'player' : 'players'}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{preview.prompt}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {previewParts.map((part, index) => (
              <span key={part.name} className="chip px-2 py-0.5 text-[10px]">
                {index + 1}. {part.name}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            With {present.length} {present.length === 1 ? 'player' : 'players'}, the room draws{' '}
            {previewParts.length} of these parts. The rest stay empty.
          </p>
        </GameCard>

        <IntroActions state={state} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const placed = placedParts(mural, creature)
    const minCol = Math.min(...placed.map((entry) => entry.slot.col))
    const maxCol = Math.max(...placed.map((entry) => entry.slot.col))
    const minRow = Math.min(...placed.map((entry) => entry.slot.row))
    const maxRow = Math.max(...placed.map((entry) => entry.slot.row))
    const cols = maxCol - minCol + 1
    const rows = maxRow - minRow + 1
    // Fit the whole creature on screen, whether the board comes out tall or wide.
    const boardRatio = (cols * TILE_W) / (rows * TILE_H)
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
                  {creature.emoji}
                </span>
                {creature.name}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{creature.prompt}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className="btn px-3 py-2 text-xs text-white"
                style={{ background: ACCENT }}
                onClick={() => {
                  const canvas = posterBlob(state)
                  if (canvas) {
                    downloadCanvas(canvas, `patchwork-${creature.name.toLowerCase().replace(/\s+/g, '-')}-${state.roomCode}.png`)
                    sfx.play('star')
                  }
                }}
              >
                <Download className="h-3.5 w-3.5" /> Download creature
              </button>
              {isHost ? (
                <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'replay' })}>
                  <RotateCcw className="h-3.5 w-3.5" /> New creature
                </button>
              ) : null}
              <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'lobby' })}>
                Back to the game list
              </button>
            </div>
          </div>

          <div className="mx-auto mt-4 flex w-full max-w-3xl justify-center">
            <div
              className="grid w-full gap-1 rounded-2xl border border-slate-900/10 bg-gradient-to-b from-sky-50 to-amber-50/50 p-1 shadow-[0_18px_50px_-24px_rgba(15,23,42,.55)] transition-transform duration-[1200ms] ease-out"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`,
                gridTemplateRows: `repeat(${rows}, auto)`,
                maxWidth: `min(100%, calc(56vh * ${boardRatio}))`,
                transform: revealed ? 'scale(1)' : 'scale(1.2)',
              }}
            >
              {placed.map((entry) => {
                const player = state.players.find((item) => item.id === entry.id)
                const raw = mural.tiles[entry.id] ?? null
                return (
                  <div
                    key={entry.id}
                    className="relative overflow-hidden rounded-lg border border-white bg-[#fdfaf3] shadow-sm"
                    style={{
                      gridColumn: entry.slot.col - minCol + 1,
                      gridRow: entry.slot.row - minRow + 1,
                    }}
                  >
                    <PosterTile raw={raw} delay={entry.index * 70} revealed={revealed} />
                    <span className="pointer-events-none absolute bottom-1 left-1 max-w-[90%] truncate rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-slate-700 shadow-sm">
                      {entry.part.name}
                    </span>
                    {player ? (
                      <span
                        className="pointer-events-none absolute right-1 top-1 h-2.5 w-2.5 rounded-full border border-white shadow-sm"
                        style={{ background: player.color }}
                        title={`${entry.part.name} by ${player.name}`}
                      />
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] text-slate-500">
            {placed.length} parts from {present.length} players. Nobody knew what the other parts looked like.
          </p>
        </div>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">Who drew what</p>
          <PartRoster state={state} mural={mural} creature={creature} selfId={selfId} />
        </GameCard>
      </div>
    )
  }

  if (state.phase !== 'INPUT') return null

  if (!amParticipant || !myPart) {
    return (
      <div className="space-y-3">
        <SpectatorHint />
        <GameCard accent={ACCENT}>
          <p className="eyebrow">
            {creature.emoji} {creature.name}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            You joined after the parts were dealt, so you watch this creature. You get a part in the next one.
          </p>
          <PartRoster state={state} mural={mural} creature={creature} selfId={selfId} />
        </GameCard>
      </div>
    )
  }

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

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-3">
        {isDone ? (
          <div className="flex items-center gap-2 rounded-2xl border border-mint/30 bg-mint/10 px-3 py-2 text-sm text-emerald-800">
            <Check className="h-4 w-4 shrink-0" /> Your part is locked. Waiting for the rest of the room.
          </div>
        ) : null}

        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5" /> You draw the
              </p>
              <p className="mt-0.5 truncate font-display text-2xl font-black text-slate-900">{myPart.name}</p>
              <p className="text-[11px] font-bold text-slate-500">
                {creature.emoji} {creature.name}
              </p>
            </div>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Lock className="h-3 w-3 text-amber" /> {doneCount}/{present.length} done
            </span>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div className="space-y-2">
              <PartMap used={partCount} mine={typeof myIndex === 'number' ? myIndex : -1} />
              <p className="rounded-xl border border-orange-400/25 bg-orange-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-700">
                {myPart.hint}
              </p>
            </div>

            <div className="min-w-0">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-900/10 bg-[#fdfaf3] shadow-inner">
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
                  aria-label={`Your part: ${myPart.name}`}
                />
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                Draw only this part. The head, the legs and the tail are somewhere else in the room.
              </p>
            </div>
          </div>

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
                    aria-label={`Color ${hex}`}
                    aria-pressed={color === value}
                  />
                )
              })}
              <span className="ml-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                marker + bucket
              </span>
            </div>
          </div>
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
          <p className="eyebrow">Parts in this creature</p>
          <PartRoster state={state} mural={mural} creature={creature} selfId={selfId} />
        </GameCard>

        {state.players.some((player) => player.isBot && mural.participants.includes(player.id)) ? (
          <p className="rounded-2xl border border-sky-400/25 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
            Demo bots already painted their parts. Nobody knows what they made until the reveal.
          </p>
        ) : null}
      </div>
    </div>
  )
}
