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
import { CREATURES, muralLayout, type Creature, type MuralLayout } from './coopDecks'
import {
  INK_H,
  INK_PALETTE,
  INK_W,
  MAX_TILE_POINTS,
  MAX_TILE_STROKES,
  STAMP_SHAPES,
  TILE_FILL_PATH,
  appendPoint,
  countInkPoints,
  creatureArt,
  decodeInk,
  decodePoints,
  encodeInk,
  encodePoint,
  renderGuide,
  renderInk,
  stampPath,
  type InkStamp,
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

function pieceName(cell: number): string {
  return `Piece ${cell + 1}`
}

function layoutFor(mural: MuralState | null): MuralLayout {
  const count = mural ? Object.keys(mural.assignments).length : 0
  return muralLayout(Math.max(1, count))
}

/** A small board that shows where your piece sits in the picture. */
function PieceMap({ layout, filled, mine }: { layout: MuralLayout; filled: Set<number>; mine: number }) {
  const total = layout.cols * layout.rows
  return (
    <div className="w-full rounded-xl border border-slate-900/10 bg-white p-1.5">
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${layout.cols}, minmax(0,1fr))` }}>
        {Array.from({ length: total }, (_, cell) => (
          <div
            key={cell}
            className={cn(
              'aspect-[4/3] rounded-[5px] transition-colors',
              cell === mine
                ? 'bg-orange-400 ring-2 ring-orange-200'
                : filled.has(cell)
                  ? 'bg-slate-200'
                  : 'border border-dashed border-slate-300 bg-white',
            )}
          />
        ))}
      </div>
      <p className="mt-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {mine >= 0 ? 'Your piece' : `${layout.cols} by ${layout.rows} pieces`}
      </p>
    </div>
  )
}

function PieceRoster({ state, mural, selfId }: { state: PartyState; mural: MuralState; selfId: string }) {
  const rows = Object.entries(mural.assignments).sort((a, b) => a[1] - b[1])
  if (!rows.length) return null
  return (
    <ul className="mt-2 space-y-1">
      {rows.map(([id, cell]) => {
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
            <span className="text-[10px] font-bold text-slate-500">Piece {cell + 1}</span>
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

function StampPreview({ stamp, color }: { stamp: InkStamp; color: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 40, 40)
    ctx.fillStyle = color
    ctx.beginPath()
    stamp.points.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x * 40, y * 40)
      else ctx.lineTo(x * 40, y * 40)
    })
    ctx.closePath()
    ctx.fill()
  }, [stamp, color])
  return <canvas ref={ref} width={40} height={40} className="h-7 w-7" aria-hidden="true" />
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

/** Draw the finished picture, with every piece and every painter, into one PNG. */
function posterBlob(state: PartyState): HTMLCanvasElement | null {
  const mural = state.mural
  if (!mural) return null
  const creature = creatureFor(mural)
  const entries = Object.entries(mural.assignments)
  if (!entries.length) return null
  const layout = muralLayout(entries.length)
  const total = layout.cols * layout.rows
  const byCell = new Map<number, string>(entries.map(([id, cell]) => [cell, id]))

  const gap = 8
  const tileW = 392
  const tileH = 294
  const boardW = layout.cols * tileW + (layout.cols - 1) * gap
  const boardH = layout.rows * tileH + (layout.rows - 1) * gap
  const margin = 44
  const header = 158
  const footer = 78
  // Keep the title and the credits inside a narrow picture.
  const minWidth = 780
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(margin * 2 + boardW, minWidth)
  canvas.height = header + boardH + footer
  const width = canvas.width
  const boardX = Math.round((width - boardW) / 2)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(0, 0, width, canvas.height)
  ctx.fillStyle = '#0f172a'
  ctx.font = '800 42px "Trebuchet MS", system-ui, sans-serif'
  ctx.fillText(`${creature.emoji} ${creature.name}`, margin, 74)
  ctx.fillStyle = '#64748b'
  ctx.font = '600 19px system-ui, sans-serif'
  ctx.fillText(`A Patchwork Panorama creature, built from ${entries.length} pieces.`, margin, 108)
  ctx.textAlign = 'right'
  ctx.fillText(`${entries.length} of ${total} pieces`, width - margin, 74)
  ctx.textAlign = 'left'

  for (let cell = 0; cell < total; cell += 1) {
    const id = byCell.get(cell)
    const raw = id ? mural.tiles[id] : undefined
    const x = boardX + (cell % layout.cols) * (tileW + gap)
    const y = header + Math.floor(cell / layout.cols) * (tileH + gap)
    if (raw) {
      renderInk(ctx, decodeInk(raw), x, y, tileW, tileH)
    } else {
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(x, y, tileW, tileH)
    }
  }

  ctx.fillStyle = '#64748b'
  ctx.font = '600 17px system-ui, sans-serif'
  const names = [...byCell.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, id]) => state.players.find((player) => player.id === id)?.name)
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
  const myCell = mural?.assignments[selfId]
  const amParticipant = typeof myCell === 'number'
  const myRaw = mural && amParticipant ? mural.tiles[selfId] ?? null : null
  const isDone = Boolean(mural?.done.includes(selfId))
  const layout = layoutFor(mural)
  const filled = new Set(mural ? Object.values(mural.assignments) : [])
  const [color, setColor] = useState(1)
  const [size, setSize] = useState(6)
  const [tool, setTool] = useState<'pencil' | 'fill' | 'stamp'>('pencil')
  const [stampId, setStampId] = useState(STAMP_SHAPES[0]?.id ?? '')
  const [revealed, setRevealed] = useState(false)
  const [guideArt, setGuideArt] = useState<HTMLImageElement | null>(null)
  const [, setInkVersion] = useState(0)
  const history = useRef<string[]>([])
  const drawing = useRef(false)
  const strokesRef = useRef<InkStroke[]>([])
  const activeRef = useRef<InkStroke | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sendRef = useRef(send)
  sendRef.current = send
  const stamp = STAMP_SHAPES.find((item) => item.id === stampId) ?? STAMP_SHAPES[0]

  useEffect(() => {
    strokesRef.current = decodeInk(myRaw ?? undefined)
  }, [myRaw, state.round])

  useEffect(() => {
    if (state.phase !== 'REVEAL') {
      setRevealed(false)
      return
    }
    const id = window.setTimeout(() => setRevealed(true), 120)
    return () => window.clearTimeout(id)
  }, [state.phase, state.round])

  // A new session starts from a clean piece, so old undo steps never come back.
  useEffect(() => {
    if (state.phase !== 'INTRO') return
    history.current = []
    drawing.current = false
    activeRef.current = null
  }, [state.phase, state.round])

  useEffect(() => {
    setGuideArt(null)
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => setGuideArt(image)
    image.src = creatureArt(creature.emoji)
    return () => {
      image.onload = null
    }
  }, [creature.emoji])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const current = activeRef.current
    const all = current ? [...strokesRef.current, current] : strokesRef.current
    const fills = all.filter((stroke) => stroke.fill && stroke.path === TILE_FILL_PATH)
    const marks = all.filter((stroke) => !(stroke.fill && stroke.path === TILE_FILL_PATH))
    renderInk(ctx, fills, 0, 0, canvas.width, canvas.height)
    if (!isDone && typeof myCell === 'number') {
      renderGuide(
        ctx,
        guideArt,
        { col: myCell % layout.cols, row: Math.floor(myCell / layout.cols) },
        layout,
        0,
        0,
        canvas.width,
        canvas.height,
      )
    }
    // Lines and stamps sit above the guide, so the hint never hides your work.
    renderInk(ctx, marks, 0, 0, canvas.width, canvas.height, false)
    if (isDone) {
      ctx.fillStyle = 'rgba(248,250,252,.35)'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
  }, [isDone, myCell, layout, guideArt])

  useEffect(() => {
    redraw()
  }, [redraw, myRaw, state.round])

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
    const previewLayout = muralLayout(Math.max(1, present.length))
    const previewFilled = new Set(Array.from({ length: present.length }, (_, index) => index))
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <PaletteIcon className="h-3.5 w-3.5" /> Pick the creature
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            The picture is cut into one piece per player. You see only your piece while you draw, and the room
            joins them at the end.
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
              {present.length} {present.length === 1 ? 'piece' : 'pieces'} for {present.length}{' '}
              {present.length === 1 ? 'player' : 'players'}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">{preview.prompt}</p>
          <div className="mt-3 max-w-[13rem]">
            <PieceMap layout={previewLayout} filled={previewFilled} mine={-1} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            The picture is cut into {present.length} pieces in a {previewLayout.cols} by {previewLayout.rows}{' '}
            grid. Each player draws one piece. The faint picture in your tile is your guide, and the pieces join
            at the end.
          </p>
        </GameCard>

        <IntroActions state={state} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const entries = Object.entries(mural.assignments)
    const total = layout.cols * layout.rows
    const byCell = new Map<number, string>(entries.map(([id, cell]) => [cell, id]))
    const boardRatio = (layout.cols * 4) / (layout.rows * 3)
    const emptyCount = total - entries.length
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
                gridTemplateColumns: `repeat(${layout.cols}, minmax(0,1fr))`,
                maxWidth: `min(100%, calc(56vh * ${boardRatio}))`,
                transform: revealed ? 'scale(1)' : 'scale(1.2)',
              }}
            >
              {Array.from({ length: total }, (_, cell) => {
                const id = byCell.get(cell)
                const player = id ? state.players.find((item) => item.id === id) : undefined
                const raw = id ? mural.tiles[id] ?? null : null
                return (
                  <div
                    key={cell}
                    className="relative aspect-[4/3] overflow-hidden rounded-lg border border-white bg-[#fdfaf3] shadow-sm"
                  >
                    {id ? (
                      <PosterTile raw={raw} delay={cell * 70} revealed={revealed} />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center border border-dashed border-slate-300 bg-[#fdfaf3] text-[9px] font-bold uppercase tracking-wide text-slate-400">
                        Empty
                      </div>
                    )}
                    <span className="pointer-events-none absolute bottom-1 left-1 max-w-[90%] truncate rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-slate-700 shadow-sm">
                      {id ? pieceName(cell) : 'Empty piece'}
                    </span>
                    {player ? (
                      <span
                        className="pointer-events-none absolute right-1 top-1 h-2.5 w-2.5 rounded-full border border-white shadow-sm"
                        style={{ background: player.color }}
                        title={`${pieceName(cell)} by ${player.name}`}
                      />
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] text-slate-500">
            {entries.length} {entries.length === 1 ? 'piece' : 'pieces'} from {present.length}{' '}
            {present.length === 1 ? 'player' : 'players'}.{' '}
            {emptyCount ? `${emptyCount} ${emptyCount === 1 ? 'piece stayed' : 'pieces stayed'} empty. ` : ''}
            The pieces join into one creature.
          </p>
        </div>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">Who drew what</p>
          <PieceRoster state={state} mural={mural} selfId={selfId} />
        </GameCard>
      </div>
    )
  }

  if (state.phase !== 'INPUT') return null

  if (!amParticipant) {
    return (
      <div className="space-y-3">
        <SpectatorHint />
        <GameCard accent={ACCENT}>
          <p className="eyebrow">
            {creature.emoji} {creature.name}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            You joined after the pieces were dealt, so you watch this creature. You get a piece in the next one.
          </p>
          <PieceRoster state={state} mural={mural} selfId={selfId} />
        </GameCard>
      </div>
    )
  }

  const addFill = () => {
    remember()
    const fill: InkStroke = { color, width: 1, path: TILE_FILL_PATH, fill: true }
    const next = [fill, ...strokesRef.current.filter((stroke) => stroke.path !== TILE_FILL_PATH)]
    commit(next)
    publish(next)
    sfx.play('click')
  }

  const addStamp = (point: { x: number; y: number }) => {
    if (!stamp) return
    remember()
    const next: InkStroke[] = [
      ...strokesRef.current,
      { color, width: 1, path: stampPath(stamp, point), fill: true },
    ]
    commit(next)
    publish(next)
    sfx.play('click')
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (locked) return
    event.preventDefault()
    const point = toPoint(event)
    if (!point) return
    if (tool === 'fill') {
      addFill()
      return
    }
    if (tool === 'stamp') {
      addStamp(point)
      return
    }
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
            <Check className="h-4 w-4 shrink-0" /> Your piece is locked. Waiting for the rest of the room.
          </div>
        ) : null}

        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5" /> You build
              </p>
              <p className="mt-0.5 truncate font-display text-2xl font-black text-slate-900">{pieceName(myCell)}</p>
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
              <PieceMap layout={layout} filled={filled} mine={myCell} />
              <p className="rounded-xl border border-orange-400/25 bg-orange-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-700">
                The faint picture is your piece. Trace it, or draw your own version.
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
                  aria-label={`Your piece: ${pieceName(myCell)}`}
                />
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                Draw only this piece. The other pieces are with the rest of the room.
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'pencil' as const, label: 'Pencil', icon: Pencil },
                { id: 'fill' as const, label: 'Fill', icon: PaintBucket },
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
              {tool === 'pencil' ? (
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
              ) : null}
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
                pencil, fill and stamps
              </span>
            </div>
          </div>
        </GameCard>
      </div>

      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex items-center justify-between">
            <p className="eyebrow flex items-center gap-1.5">
              <Stamp className="h-3.5 w-3.5" /> Stamps
            </p>
            <span className="text-[10px] font-bold text-slate-400">{STAMP_SHAPES.length} shapes</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Pick a shape, then tap your piece.</p>
          <div className="mt-2 grid max-w-sm grid-cols-6 gap-1 rounded-xl border border-slate-900/10 bg-slate-900/[0.02] p-1.5">
            {STAMP_SHAPES.map((item) => (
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
                <StampPreview stamp={item} color={INK_PALETTE[color - 1] ?? INK_PALETTE[0]} />
              </button>
            ))}
          </div>
        </GameCard>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">The pieces</p>
          <PieceRoster state={state} mural={mural} selfId={selfId} />
        </GameCard>

        {state.players.some((player) => player.isBot && mural.participants.includes(player.id)) ? (
          <p className="rounded-2xl border border-sky-400/25 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-800">
            Demo bots already drew their pieces. Nobody knows what they made until the reveal.
          </p>
        ) : null}
      </div>
    </div>
  )
}
