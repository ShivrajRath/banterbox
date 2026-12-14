import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { Check, Eraser, Pencil, Send, Trash2, Undo2 } from 'lucide-react'
import type { DrawnStroke, PartyAction, PartyState } from '../types'
import { DRAW_WORDS } from './decks'
import { DRAWER_POINTS, FAST_POINTS, SLOW_POINTS } from './engine'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LiveScores, LockedPanel, SpectatorHint } from './shared'

const ACCENT = '#38BDF8'
const BOARD_W = 1000
const BOARD_H = 700
const PAPER = '#f8fafc'
const INK_COLORS = ['#0f172a', '#ef4444', '#f97316', '#eab308', '#22c55e', '#0ea5e9', '#8b5cf6', '#ec4899']
const BRUSH_SIZES = [
  { label: 'S', size: 5 },
  { label: 'M', size: 11 },
  { label: 'L', size: 20 },
]

function numbersOf(path: string): number[] {
  return path ? path.split(' ').map(Number) : []
}

function paintStroke(ctx: CanvasRenderingContext2D, stroke: DrawnStroke): void {
  const points = numbersOf(stroke.path)
  if (points.length < 2) return
  ctx.strokeStyle = stroke.color
  ctx.fillStyle = stroke.color
  ctx.lineWidth = stroke.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (points.length < 4) {
    ctx.beginPath()
    ctx.arc(points[0], points[1], Math.max(1.5, stroke.width / 2), 0, Math.PI * 2)
    ctx.fill()
    return
  }
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.stroke()
}

function DrawBoard({
  strokes,
  canDraw,
  round,
  send,
}: {
  strokes: DrawnStroke[]
  canDraw: boolean
  round: number
  send: (action: PartyAction) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [inkColor, setInkColor] = useState(INK_COLORS[0])
  const [brush, setBrush] = useState(BRUSH_SIZES[1].size)
  const [eraser, setEraser] = useState(false)
  const drawingRef = useRef(false)
  const pathRef = useRef<number[]>([])
  const strokeIdRef = useRef('')
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)
  const lastSentRef = useRef(0)
  const counterRef = useRef(0)
  const colorRef = useRef(inkColor)
  const widthRef = useRef(brush)
  const activeColor = eraser ? PAPER : inkColor

  useEffect(() => {
    colorRef.current = activeColor
    widthRef.current = brush
  }, [activeColor, brush])

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, BOARD_W, BOARD_H)
    for (const stroke of strokes) paintStroke(ctx, stroke)
  }, [strokes])

  // Do not wipe a half-drawn line while the drawer is still moving the pointer.
  useEffect(() => {
    if (!drawingRef.current) redraw()
  }, [redraw])

  const pointFrom = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.round(Math.min(BOARD_W, Math.max(0, ((event.clientX - rect.left) / rect.width) * BOARD_W))),
      y: Math.round(Math.min(BOARD_H, Math.max(0, ((event.clientY - rect.top) / rect.height) * BOARD_H))),
    }
  }

  const emit = () => {
    const path = pathRef.current
    if (path.length < 2 || !strokeIdRef.current) return
    send({
      type: 'drawStroke',
      stroke: {
        id: strokeIdRef.current,
        color: colorRef.current,
        width: widthRef.current,
        path: path.join(' '),
      },
    })
    lastSentRef.current = Date.now()
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return
    event.preventDefault()
    const canvas = event.currentTarget
    const point = pointFrom(event)
    try {
      canvas.setPointerCapture(event.pointerId)
    } catch {
      // Some browsers refuse capture on synthetic input. Drawing still works.
    }
    drawingRef.current = true
    counterRef.current += 1
    strokeIdRef.current = `s-${round}-${Date.now()}-${counterRef.current}`
    pathRef.current = [point.x, point.y]
    lastPointRef.current = point
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = colorRef.current
      ctx.beginPath()
      ctx.arc(point.x, point.y, Math.max(1.5, widthRef.current / 2), 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || !drawingRef.current) return
    const point = pointFrom(event)
    const last = lastPointRef.current
    if (!last) return
    if (Math.hypot(point.x - last.x, point.y - last.y) < 2) return
    pathRef.current.push(point.x, point.y)
    lastPointRef.current = point
    const ctx = event.currentTarget.getContext('2d')
    if (ctx) {
      ctx.strokeStyle = colorRef.current
      ctx.lineWidth = widthRef.current
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(last.x, last.y)
      ctx.lineTo(point.x, point.y)
      ctx.stroke()
    }
    if (Date.now() - lastSentRef.current > 120) emit()
  }

  const finishStroke = (event?: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    emit()
    pathRef.current = []
    lastPointRef.current = null
    if (event) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        // Capture can already be gone after a cancel.
      }
    }
  }

  return (
    <div>
      <div className="mx-auto w-full" style={{ maxWidth: 'calc(45vh * 1.4286)' }}>
        <canvas
          ref={canvasRef}
          width={BOARD_W}
          height={BOARD_H}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onContextMenu={(event) => event.preventDefault()}
          className="aspect-[10/7] w-full touch-none rounded-3xl border border-slate-900/15 bg-slate-50 shadow-inner"
          style={{ cursor: canDraw ? 'crosshair' : 'default' }}
          aria-label={canDraw ? 'Drawing canvas. Draw with your mouse or finger.' : 'The drawing'}
        />
      </div>

      {canDraw ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {INK_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Ink color ${color}`}
                onClick={() => {
                  setInkColor(color)
                  setEraser(false)
                }}
                className={cn(
                  'h-7 w-7 rounded-full border-2 transition',
                  !eraser && inkColor === color ? 'scale-110 border-slate-900' : 'border-slate-900/20 hover:border-slate-900/50',
                )}
                style={{ background: color }}
              />
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-slate-900/10 bg-slate-900/5 p-1">
            {BRUSH_SIZES.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setBrush(item.size)}
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-black transition',
                  brush === item.size ? 'bg-sky-400 text-slate-900' : 'text-slate-600 hover:text-slate-900',
                )}
                aria-label={`Brush size ${item.label}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setEraser((value) => !value)}
            className={cn(
              'btn-icon h-8 w-8',
              eraser ? 'border-sky-400/60 bg-sky-400/20 text-sky-700' : 'text-slate-700',
            )}
            aria-label="Eraser"
            aria-pressed={eraser}
          >
            <Eraser className="h-4 w-4" />
          </button>
          <div className="ml-auto flex gap-1.5">
            <button
              type="button"
              className="btn-ghost px-3 py-2 text-xs"
              disabled={!strokes.length}
              onClick={() => send({ type: 'drawUndo' })}
            >
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>
            <button
              type="button"
              className="btn-ghost px-3 py-2 text-xs"
              disabled={!strokes.length}
              onClick={() => send({ type: 'drawClear' })}
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function DrawGame({
  state,
  selfId,
  send,
}: {
  state: PartyState
  selfId: string
  send: (action: PartyAction) => void
}) {
  const st = state.draw
  const word = st ? DRAW_WORDS[st.wordIndex] : undefined
  const [guess, setGuess] = useState('')
  const isDrawer = st?.drawerId === selfId
  // Anyone in the room can guess this round, even when the host added them after it began.
  const amParticipant = (st?.participants.includes(selfId) ?? false) || state.players.some((player) => player.id === selfId)
  const solved = st?.guesses[selfId]?.correct ?? false
  const myLastGuess = st?.guesses[selfId]

  useEffect(() => {
    setGuess('')
  }, [state.round])

  if (!st || !word) return null

  const present = st.participants.filter((id) => state.players.some((player) => player.id === id))
  const guessers = present.filter((id) => id !== st.drawerId)
  const solvedIds = st.correctIds.filter((id) => present.includes(id))
  const pattern = word.word.replace(/[a-z]/gi, '_')
  const letters = word.word.replace(/[^a-z]/gi, '').length

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { title: 'Correct guess', body: `up to ${FAST_POINTS} points`, color: ACCENT },
            { title: 'The drawer', body: `+${DRAWER_POINTS} per correct guess`, color: '#FBBF24' },
            { title: 'Slow guess', body: `${SLOW_POINTS} points near the buzzer`, color: '#94A3B8' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{item.title}</p>
              <p className="mt-1 text-sm font-bold" style={{ color: item.color }}>
                {item.body}
              </p>
            </div>
          ))}
        </div>
        <IntroActions state={state} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    return (
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          {!amParticipant ? <SpectatorHint /> : null}

          <div className="xl:hidden">
            <GameCard accent={ACCENT}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="eyebrow flex items-center gap-1.5">
                    <Pencil className="h-3.5 w-3.5" /> {isDrawer ? 'You are drawing' : 'Guess the drawing'}
                  </p>
                  <p className="mt-1 font-display text-2xl font-black uppercase tracking-wide text-slate-900">
                    {isDrawer ? word.word : pattern}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {word.category}
                    {isDrawer
                      ? ' · You are drawing'
                      : ` · ${letters} letters · ${playerName(state, st.drawerId)} is drawing`}
                  </p>
                </div>
                <span className="chip px-2 py-0.5 text-[10px]">
                  <Check className="h-3 w-3 text-mint" /> {solvedIds.length}/{guessers.length} guessed
                </span>
              </div>
            </GameCard>
          </div>

          <DrawBoard strokes={st.strokes} canDraw={isDrawer && state.phase === 'INPUT'} round={state.round} send={send} />

          {isDrawer ? (
            <p className="rounded-2xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-xs text-sky-800">
              Only you can draw. The room sees every line as you make it.
            </p>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="hidden xl:block">
            <GameCard accent={ACCENT}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  {isDrawer ? (
                    <>
                      <p className="eyebrow flex items-center gap-1.5">
                        <Pencil className="h-3.5 w-3.5" /> You are drawing
                      </p>
                      <p className="mt-1 font-display text-3xl font-black uppercase tracking-wide text-slate-900">
                        {word.word}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{word.category} · Draw it. Do not write the word.</p>
                    </>
                  ) : (
                    <>
                      <p className="eyebrow flex items-center gap-1.5">
                        <Pencil className="h-3.5 w-3.5" /> Guess the drawing
                      </p>
                      <p className="mt-1 font-display text-2xl font-black tracking-[0.12em] text-slate-900">
                        {pattern}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {word.category} · {letters} letters · {playerName(state, st.drawerId)} is drawing
                      </p>
                    </>
                  )}
                </div>
                <span className="chip px-2 py-0.5 text-[10px]">
                  <Check className="h-3 w-3 text-mint" /> {solvedIds.length}/{guessers.length} guessed
                </span>
              </div>
            </GameCard>
          </div>

          {!isDrawer && amParticipant ? (
            solved ? (
              <LockedPanel accent={ACCENT}>
                <p className="font-bold text-slate-900">You guessed it.</p>
                <p className="mt-1 text-slate-700">
                  You scored {st.roundPoints[selfId] ?? 0} points. Stay quiet and let the rest of the room sweat.
                </p>
              </LockedPanel>
            ) : (
              <form
                className="rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3"
                onSubmit={(event) => {
                  event.preventDefault()
                  const text = guess.trim()
                  if (!text) return
                  sfx.play('click')
                  send({ type: 'drawGuess', text })
                  setGuess('')
                }}
              >
                <label className="label" htmlFor="draw-guess">
                  Your guess
                </label>
                <div className="flex gap-2">
                  <input
                    id="draw-guess"
                    className="input"
                    value={guess}
                    onChange={(event) => setGuess(event.target.value)}
                    maxLength={48}
                    placeholder="Type the word you see…"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <button type="submit" className="btn shrink-0" style={{ background: ACCENT, color: '#0f172a' }}>
                    <Send className="h-4 w-4" /> Guess
                  </button>
                </div>
                {myLastGuess && !myLastGuess.correct ? (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Last guess: <span className="text-slate-700">{myLastGuess.text}</span> — not it. Try again.
                  </p>
                ) : (
                  <p className="mt-2 text-[11px] text-slate-500">Case and punctuation do not matter.</p>
                )}
              </form>
            )
          ) : null}

          <GameCard accent={ACCENT}>
            <p className="eyebrow">Guess feed</p>
            {solvedIds.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {solvedIds.map((id) => {
                  const player = state.players.find((item) => item.id === id)
                  if (!player) return null
                  return (
                    <span key={id} className="flex items-center gap-1.5 rounded-full bg-mint/10 px-2 py-1">
                      <PlayerAvatar player={player} size="xs" />
                      <span className="max-w-[6rem] truncate text-[10px] font-bold text-mint">{player.name}</span>
                    </span>
                  )
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">No one has guessed it yet.</p>
            )}

            <ul className="mt-3 space-y-1.5 border-t border-slate-900/5 pt-2">
              {Object.entries(st.guesses)
                .sort((a, b) => b[1].at - a[1].at)
                .slice(0, 6)
                .map(([id, entry]) => {
                  const player = state.players.find((item) => item.id === id)
                  if (!player) return null
                  return (
                    <li key={id} className="flex items-center gap-2 rounded-xl bg-slate-900/[0.02] px-2 py-1.5">
                      <PlayerAvatar player={player} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-slate-700">{player.name}</span>
                      <span className={cn('max-w-[7rem] truncate text-[11px]', entry.correct ? 'text-mint' : 'text-slate-500')}>
                        {entry.correct ? 'guessed it!' : entry.text}
                      </span>
                    </li>
                  )
                })}
              {!Object.keys(st.guesses).length ? (
                <li className="px-2 py-1.5 text-xs text-slate-500">Guesses will appear here.</li>
              ) : null}
            </ul>
          </GameCard>

          <LiveScores state={state} selfId={selfId} accent={ACCENT} />
        </div>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    return (
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          <GameCard accent={ACCENT}>
            <p className="eyebrow">The word was</p>
            <p className="mt-1 font-display text-4xl font-black uppercase tracking-wide text-slate-900 sm:text-5xl">
              {word.word}
            </p>
            <p className="mt-2 text-sm text-slate-600">
              {word.category} · {playerName(state, st.drawerId)} drew this · {solvedIds.length} of{' '}
              {guessers.length} guessed it.
            </p>
            <div className="mt-4 space-y-1.5">
              {guessers.map((id) => {
                const player = state.players.find((item) => item.id === id)
                if (!player) return null
                const correct = solvedIds.includes(id)
                return (
                  <div
                    key={id}
                    className={cn(
                      'flex items-center gap-2 rounded-xl px-2.5 py-2',
                      id === selfId ? 'bg-slate-900/[0.07]' : 'bg-slate-900/[0.02]',
                    )}
                  >
                    <PlayerAvatar player={player} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">{player.name}</span>
                    {correct ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-mint">
                        <Check className="h-3.5 w-3.5" /> +{st.roundPoints[id] ?? 0}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">no guess</span>
                    )}
                  </div>
                )
              })}
            </div>
          </GameCard>
          <DrawBoard strokes={st.strokes} canDraw={false} round={state.round} send={send} />
        </div>
        <LiveScores state={state} selfId={selfId} accent={ACCENT} />
      </div>
    )
  }

  return null
}

function playerName(state: PartyState, id: string): string {
  return state.players.find((player) => player.id === id)?.name ?? 'Someone'
}
