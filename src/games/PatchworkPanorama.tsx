import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  Check,
  Download,
  Eraser,
  Lock,
  Palette as PaletteIcon,
  Pencil,
  RotateCcw,
  Sparkles,
  Undo2,
} from 'lucide-react'
import type { MuralState, PartyAction, PartyState } from '../types'
import { CREATURES, CREATURE_SLOTS, dealMuralParts, type Creature, type CreaturePart } from './coopDecks'
import {
  INK_H,
  INK_PALETTE,
  INK_W,
  MAX_TILE_POINTS,
  MAX_TILE_STROKES,
  appendPoint,
  countInkPoints,
  decodeInk,
  decodePoints,
  encodeInk,
  encodePoint,
  renderInk,
  type InkStroke,
} from './muralInk'
import { GameCard, IntroActions, SpectatorHint } from './shared'
import { PlayerAvatar } from '../components/Avatar'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { downloadCanvas } from '../lib/download'

const ACCENT = '#FB923C'
const CANVAS_W = 800
const CANVAS_H = 600
const INK_SIZES = [3, 6, 10]

function creatureFor(mural: MuralState | null): Creature {
  return (mural ? CREATURES[mural.subjectIndex] : undefined) ?? CREATURES[0]
}

function presentPlayers(state: PartyState, mural: MuralState) {
  return state.players.filter((player) => mural.participants.includes(player.id))
}

function toPoint(event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } | null {
  const rect = event.currentTarget.getBoundingClientRect()
  if (!rect.width || !rect.height) return null
  const x = ((event.clientX - rect.left) / rect.width) * INK_W
  const y = ((event.clientY - rect.top) / rect.height) * INK_H
  if (x < 0 || y < 0 || x > INK_W || y > INK_H) return null
  return { x: Math.round(x), y: Math.round(y) }
}

/** A small board that shows where your part sits in the creature. */
function PartMap({ indexes, mine }: { indexes: number[]; mine: number }) {
  return (
    <div className="w-full rounded-xl border border-slate-900/10 bg-white p-1.5">
      <div className="grid aspect-[4/3] w-full grid-cols-4 grid-rows-3 gap-1">
        {indexes.map((index) => {
          const slot = CREATURE_SLOTS[index]
          if (!slot) return null
          return (
            <div
              key={index}
              style={{ gridColumn: slot.col + 1, gridRow: slot.row + 1 }}
              className={cn(
                'rounded-[5px] transition-colors',
                index === mine ? 'bg-orange-400 ring-2 ring-orange-200' : 'bg-slate-200',
              )}
            />
          )
        })}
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
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    if (!raw) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return
    }
    renderInk(ctx, decodeInk(raw), 0, 0, canvas.width, canvas.height)
  }, [raw])
  return (
    <canvas
      ref={ref}
      width={400}
      height={300}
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

  const gap = 8
  const tileW = 392
  const tileH = 294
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
      renderInk(ctx, decodeInk(raw), x, y, tileW, tileH)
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
  const [color, setColor] = useState(1)
  const [size, setSize] = useState(6)
  const [revealed, setRevealed] = useState(false)
  const [, setInkVersion] = useState(0)
  const history = useRef<string[]>([])
  const drawing = useRef(false)
  const strokesRef = useRef<InkStroke[]>([])
  const activeRef = useRef<InkStroke | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sendRef = useRef(send)
  sendRef.current = send

  useEffect(() => {
    const next = decodeInk(myRaw ?? undefined)
    strokesRef.current = next
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) renderInk(ctx, next, 0, 0, canvas.width, canvas.height)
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
    activeRef.current = null
  }, [state.phase, state.round])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const current = activeRef.current
    const all = current ? [...strokesRef.current, current] : strokesRef.current
    renderInk(ctx, all, 0, 0, canvas.width, canvas.height)
    if (isDone) {
      ctx.fillStyle = 'rgba(248,250,252,.35)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
  }, [isDone])

  useEffect(() => {
    redraw()
  }, [redraw])

  const commit = (next: InkStroke[]) => {
    strokesRef.current = next
    setInkVersion((value) => value + 1)
    redraw()
  }

  const publish = (next: InkStroke[]) => {
    sendRef.current({ type: 'muralTile', tile: encodeInk(next) })
  }

  const remember = () => {
    history.current = [...history.current.slice(-19), encodeInk(strokesRef.current)]
  }

  if (!mural) return null

  const present = presentPlayers(state, mural)
  const dealt = [...new Set(Object.values(mural.assignments))]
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
    const previewParts = dealMuralParts(present.length)
      .map((index) => preview.parts[index])
      .filter((part): part is CreaturePart => Boolean(part))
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
    const boardRatio = (cols * INK_W) / (rows * INK_H)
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

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (locked) return
    event.preventDefault()
    const point = toPoint(event)
    if (!point) return
    if (strokesRef.current.length >= MAX_TILE_STROKES) return
    if (countInkPoints(strokesRef.current) >= MAX_TILE_POINTS) return
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture can fail on old browsers. Drawing still works.
    }
    remember()
    drawing.current = true
    activeRef.current = { color, width: size, path: encodePoint(point.x, point.y) }
    redraw()
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (locked || !drawing.current) return
    const current = activeRef.current
    if (!current) return
    const point = toPoint(event)
    if (!point) return
    const points = decodePoints(current.path)
    const last = points[points.length - 1]
    if (!last) return
    if (Math.abs(point.x - last.x) + Math.abs(point.y - last.y) < 3) return
    if (countInkPoints(strokesRef.current) + points.length >= MAX_TILE_POINTS) return
    activeRef.current = { ...current, path: appendPoint(current.path, point) }
    redraw()
  }

  const finishStroke = () => {
    if (!drawing.current) return
    drawing.current = false
    const current = activeRef.current
    activeRef.current = null
    if (!current) return
    const next = [...strokesRef.current, current]
    commit(next)
    publish(next)
    sfx.play('click')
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
              <PartMap indexes={dealt} mine={typeof myIndex === 'number' ? myIndex : -1} />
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
                Drag to sketch a smooth line. Draw only this part: the rest is somewhere else in the room.
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Pencil</span>
              <div className="flex items-center gap-1 rounded-xl border border-slate-900/10 bg-white p-1">
                {INK_SIZES.map((value, index) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSize(value)}
                    disabled={isDone}
                    className={cn(
                      'grid h-7 w-7 place-items-center rounded-lg transition',
                      size === value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-900/5',
                    )}
                    aria-label={`Pencil size ${index + 1}`}
                    aria-pressed={size === value}
                  >
                    <span
                      className="block rounded-full bg-current"
                      style={{ width: value + 1, height: value + 1 }}
                    />
                  </button>
                ))}
              </div>
              <div className="ml-auto flex gap-1.5">
                <button
                  type="button"
                  className="btn-ghost px-2.5 py-1.5 text-xs"
                  disabled={isDone || !history.current.length}
                  onClick={() => {
                    const previous = history.current.pop()
                    if (!previous) return
                    const decoded = decodeInk(previous)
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
                    commit([])
                    publish([])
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
                    publish(strokesRef.current)
                    sfx.play('lock')
                    send({ type: 'muralDone' })
                  }}
                >
                  <Check className="h-3.5 w-3.5" /> I’m done
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {INK_PALETTE.map((hex, index) => {
                const value = index + 1
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(value)}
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
                pencil colours
              </span>
            </div>
          </div>
        </GameCard>
      </div>

      <div className="space-y-3">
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
