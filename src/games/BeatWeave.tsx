import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Headphones, Music, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { BEAT_LANES, BAND_NAMES, ALBUM_TITLES, laneRows } from './coopDecks'
import { BEAT_STEPS, BEAT_STEP_MS, BeatMachine } from './beatAudio'
import { GameCard, IntroActions, SpectatorHint } from './shared'
import { PlayerAvatar } from '../components/Avatar'
import { cn, hashString } from '../lib/utils'
import { downloadCanvas } from '../lib/download'
import { BEAT_ENCORE_SECONDS } from './timers'

const ACCENT = '#A78BFA'
const STEP_LABELS = Array.from({ length: BEAT_STEPS }, (_, index) => index + 1)

function bandNameFor(roomCode: string): string {
  return BAND_NAMES[hashString(roomCode) % BAND_NAMES.length] ?? BAND_NAMES[0]
}

function albumTitleFor(roomCode: string): string {
  return ALBUM_TITLES[hashString(`${roomCode}-album`) % ALBUM_TITLES.length] ?? ALBUM_TITLES[0]
}

function drawCover(state: PartyState): HTMLCanvasElement | null {
  const beat = state.beat
  if (!beat) return null
  const size = 900
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const bg = ctx.createLinearGradient(0, 0, size, size)
  bg.addColorStop(0, '#2b1055')
  bg.addColorStop(0.45, '#4c1d95')
  bg.addColorStop(1, '#0f172a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  // Retro sunburst.
  ctx.save()
  ctx.translate(size / 2, size * 0.62)
  for (let index = 0; index < 24; index += 1) {
    if (index % 2) continue
    ctx.fillStyle = 'rgba(251,146,60,.16)'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, size, (index * Math.PI) / 12, ((index + 1) * Math.PI) / 12)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // Vinyl.
  ctx.save()
  ctx.translate(size / 2, size * 0.6)
  ctx.fillStyle = '#0b1020'
  ctx.beginPath()
  ctx.arc(0, 0, 300, 0, Math.PI * 2)
  ctx.fill()
  for (let ring = 1; ring <= 9; ring += 1) {
    ctx.strokeStyle = 'rgba(255,255,255,.06)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, 80 + ring * 22, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = '#fbbf24'
  ctx.beginPath()
  ctx.arc(0, 0, 74, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2b1055'
  ctx.beginPath()
  ctx.arc(0, 0, 20, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.fillStyle = '#fbbf24'
  ctx.font = '800 22px system-ui, sans-serif'
  ctx.fillText('LIVE LOOP SESSION', 56, 76)
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 66px "Trebuchet MS", system-ui, sans-serif'
  const name = bandNameFor(state.roomCode)
  ctx.fillText(name.length > 22 ? `${name.slice(0, 21)}…` : name, 56, 146)
  ctx.fillStyle = '#e9d5ff'
  ctx.font = '700 30px system-ui, sans-serif'
  ctx.fillText(albumTitleFor(state.roomCode), 56, 190)

  ctx.fillStyle = 'rgba(15,23,42,.72)'
  ctx.fillRect(48, 700, size - 96, 150)
  ctx.fillStyle = '#fbbf24'
  ctx.font = '800 18px system-ui, sans-serif'
  ctx.fillText('BAND MEMBERS', 72, 734)
  const members = beat.participants
    .map((id) => state.players.find((player) => player.id === id)?.name)
    .filter((value): value is string => Boolean(value))
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 21px system-ui, sans-serif'
  const perLine = 3
  members.slice(0, 12).forEach((member, index) => {
    const column = index % perLine
    const row = Math.floor(index / perLine)
    ctx.fillText(member.length > 16 ? `${member.slice(0, 15)}…` : member, 72 + column * 262, 766 + row * 30)
  })
  if (!members.length) ctx.fillText('An empty stage', 72, 766)

  ctx.fillStyle = '#c4b5fd'
  ctx.font = '700 16px system-ui, sans-serif'
  ctx.fillText('SIDE A · ONE TAKE · C MAJOR PENTATONIC', 56, 878)
  ctx.textAlign = 'right'
  ctx.fillText(`BANTERBOX · ROOM ${state.roomCode}`, size - 56, 878)
  return canvas
}

function CoverArt({ state }: { state: PartyState }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const cover = drawCover(state)
    if (!cover) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = cover.width
    canvas.height = cover.height
    ctx.drawImage(cover, 0, 0)
  }, [state])
  return <canvas ref={ref} className="mx-auto w-full max-w-md rounded-3xl shadow-2xl" aria-label="The album cover" />
}

export function BeatWeave({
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
  const beat = state.beat
  const machineRef = useRef<BeatMachine | null>(null)
  if (!machineRef.current) machineRef.current = new BeatMachine()
  const rowsRef = useRef<number[]>(beat?.rows ?? [])
  rowsRef.current = beat?.rows ?? []
  const clockRef = useRef<{ at: number; step: number } | null>(null)
  const visRef = useRef<HTMLCanvasElement | null>(null)
  const [audioOn, setAudioOn] = useState(false)
  const [step, setStep] = useState(0)
  const [encoreLeft, setEncoreLeft] = useState(BEAT_ENCORE_SECONDS)

  const rawLane = beat?.lanes[selfId]
  // A lane that is missing or out of range must read as "no layer", not crash the grid.
  const myLane = typeof rawLane === 'number' && rawLane >= 0 && rawLane < BEAT_LANES.length ? rawLane : -1
  const active = state.phase === 'INPUT' || state.phase === 'REVEAL'
  const rows = beat?.rows ?? []

  const startAudio = useMemo(
    () => async () => {
      const machine = machineRef.current
      if (!machine) return
      const ok = await machine.unlock()
      setAudioOn(ok)
    },
    [],
  )

  // Any tap in the game unlocks the browser audio engine. Browsers demand a gesture.
  useEffect(() => {
    if (audioOn) return
    const onGesture = () => {
      void startAudio()
    }
    window.addEventListener('pointerdown', onGesture, { once: true })
    return () => window.removeEventListener('pointerdown', onGesture)
  }, [audioOn, startAudio])

  useEffect(() => {
    const machine = machineRef.current
    if (!machine) return
    if (!audioOn || !active) {
      machine.stop()
      machine.setMastered(false)
      clockRef.current = null
      return
    }
    const startStep =
      state.phase === 'REVEAL'
        ? 0
        : Math.max(0, Math.floor((Date.now() - state.phaseStartedAt) / BEAT_STEP_MS)) % BEAT_STEPS
    clockRef.current = { at: performance.now(), step: startStep }
    machine.setMastered(state.phase === 'REVEAL')
    machine.start({ stepMs: BEAT_STEP_MS, getRows: () => rowsRef.current, startStep })
    if (state.phase === 'REVEAL') {
      const id = window.setTimeout(() => {
        machine.stop()
        machine.setMastered(false)
      }, BEAT_ENCORE_SECONDS * 1000)
      // Leaving the reveal early must stop the encore, not only cancel its timer.
      return () => {
        window.clearTimeout(id)
        machine.stop()
        machine.setMastered(false)
      }
    }
    return () => machine.stop()
  }, [audioOn, active, state.phase, state.round])

  useEffect(
    () => () => {
      // Close the context when the game unmounts, or repeated visits exhaust the browser limit.
      machineRef.current?.dispose()
    },
    [],
  )

  useEffect(() => {
    if (!audioOn || !active) return
    const id = window.setInterval(() => {
      const clock = clockRef.current
      if (!clock) return
      setStep((clock.step + Math.floor((performance.now() - clock.at) / BEAT_STEP_MS)) % BEAT_STEPS)
    }, 60)
    return () => window.clearInterval(id)
  }, [audioOn, active])

  useEffect(() => {
    if (state.phase !== 'REVEAL') return
    setEncoreLeft(BEAT_ENCORE_SECONDS)
    const id = window.setInterval(() => setEncoreLeft((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(id)
  }, [state.phase, state.round])

  // A light visualizer on a canvas, so 60fps does not rerender React.
  useEffect(() => {
    const canvas = visRef.current
    if (!canvas || !audioOn) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let raf = 0
    const draw = () => {
      const machine = machineRef.current
      const level = machine?.level() ?? 0
      const width = canvas.width
      const height = canvas.height
      ctx.clearRect(0, 0, width, height)
      const bars = 28
      const gap = 3
      const barWidth = (width - gap * (bars - 1)) / bars
      for (let index = 0; index < bars; index += 1) {
        const wave = 0.35 + 0.65 * Math.abs(Math.sin(index * 0.7 + performance.now() / 260))
        const barHeight = 6 + level * height * 0.9 * wave
        const gradient = ctx.createLinearGradient(0, height - barHeight, 0, height)
        gradient.addColorStop(0, '#c084fc')
        gradient.addColorStop(1, '#7c3aed')
        ctx.fillStyle = gradient
        ctx.fillRect(index * (barWidth + gap), height - barHeight, barWidth, barHeight)
      }
      raf = window.requestAnimationFrame(draw)
    }
    draw()
    return () => window.cancelAnimationFrame(raf)
  }, [audioOn, state.phase])

  if (!beat) return null

  const members = beat.participants
    .map((id) => state.players.find((player) => player.id === id))
    .filter((player): player is NonNullable<typeof player> => Boolean(player))

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <Music className="h-3.5 w-3.5" /> Tonight’s line-up
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {BEAT_LANES.map((lane) => (
              <div
                key={lane.id}
                className="rounded-2xl border p-3"
                style={{ borderColor: `${lane.accent}33`, background: `${lane.accent}12` }}
              >
                <p className="text-[10px] font-black uppercase tracking-wide" style={{ color: lane.accent }}>
                  {lane.name}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">{lane.rowNames.join(' · ')}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Everything is in C major pentatonic. Layer anything on top of anything and it still harmonises.
          </p>
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    return (
      <div className="space-y-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> The encore drop
                </p>
                <h2 className="mt-1 font-display text-2xl font-black text-slate-900 sm:text-3xl">
                  {bandNameFor(state.roomCode)}
                </h2>
                <p className="text-sm text-slate-600">{albumTitleFor(state.roomCode)}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {!audioOn ? (
                  <button
                    type="button"
                    className="btn-amber px-3 py-2 text-xs"
                    onClick={() => void startAudio()}
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Tap to hear the encore
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn px-3 py-2 text-xs text-white"
                  style={{ background: ACCENT }}
                  onClick={() => {
                    const cover = drawCover(state)
                    if (cover) downloadCanvas(cover, `beatweave-${state.roomCode}.png`)
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Save album cover
                </button>
                {isHost ? (
                  <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'replay' })}>
                    <RotateCcw className="h-3.5 w-3.5" /> Jam again
                  </button>
                ) : null}
                <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'lobby' })}>
                  Back to the game list
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="chip px-2 py-0.5 text-[10px]">
                <Headphones className="h-3 w-3" />
                {!audioOn ? 'Sound is off' : encoreLeft > 0 ? 'Mastered mix playing' : 'Encore finished'}
              </span>
              <span className="text-[10px] font-bold tabular-nums text-slate-500">
                {encoreLeft > 0 ? `${encoreLeft}s` : 'Play it back any time with Jam again'}
              </span>
            </div>

            <div className="mt-3 overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-950 p-2">
              <canvas ref={visRef} width={640} height={140} className="h-24 w-full" aria-hidden="true" />
            </div>

            <div className="mt-4">
              <CoverArt state={state} />
            </div>
          </GameCard>

          <div className="space-y-3">
            <GameCard accent={ACCENT}>
              <p className="eyebrow">The band</p>
              <ul className="mt-2 space-y-1.5">
                {members.map((member, index) => {
                  const lane = BEAT_LANES[beat.lanes[member.id] ?? index % BEAT_LANES.length]
                  return (
                    <li key={member.id} className="flex items-center gap-2">
                      <PlayerAvatar player={member} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">{member.name}</span>
                      <span className="shrink-0 text-[9px] font-black uppercase tracking-wide" style={{ color: lane?.accent }}>
                        {lane?.short}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </GameCard>
            <GameCard accent={ACCENT}>
              <p className="eyebrow">Final groove</p>
              <div className="mt-2">
                <MixerGrid rows={rows} step={-1} />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                {rows.reduce((sum, mask) => sum + countBits(mask), 0)} beats across 11 rows.
              </p>
            </GameCard>
          </div>
        </div>
      </div>
    )
  }

  if (state.phase !== 'INPUT') return null

  const lane = myLane >= 0 ? BEAT_LANES[myLane] : null
  const myRows = myLane >= 0 ? laneRows(myLane) : []
  const editable = (row: number) => myLane >= 0 && (isHost || myRows.includes(row))

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-3">
        {myLane < 0 ? <SpectatorHint /> : null}

        {!audioOn ? (
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-2xl border border-violet-400/40 bg-violet-50 px-3 py-2.5 text-left text-sm text-violet-900"
            onClick={() => void startAudio()}
          >
            <VolumeX className="h-4 w-4 shrink-0" />
            <span className="font-bold">Tap to hear the room.</span>
            <span className="text-violet-700">Browsers need one tap before audio can play.</span>
          </button>
        ) : null}

        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Music className="h-3.5 w-3.5" /> Your layer
              </p>
              <p className="mt-0.5 font-display text-xl font-black text-slate-900">
                {lane ? lane.name : 'Watching the jam'}
              </p>
              <p className="text-[11px] text-slate-500">
                {lane ? lane.rowNames.join(' · ') : 'You joined after the loop started.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> {audioOn ? 'Sound on' : 'Sound off'}
            </div>
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-950 p-2">
            <canvas ref={visRef} width={640} height={140} className="h-16 w-full" aria-hidden="true" />
          </div>

          {lane ? (
            <div className="no-scrollbar mt-3 space-y-1.5 overflow-x-auto">
              <div
                className="grid min-w-[31rem] items-center gap-1"
                style={{ gridTemplateColumns: `4.2rem repeat(${BEAT_STEPS}, minmax(0,1fr))` }}
              >
                <span />
                {STEP_LABELS.map((label) => (
                  <span
                    key={label}
                    className={cn(
                      'text-center text-[9px] font-bold tabular-nums',
                      label - 1 === step ? 'text-violet-600' : 'text-slate-400',
                    )}
                  >
                    {label}
                  </span>
                ))}
              </div>
              {myRows.map((row, rowIndex) => (
                <div
                  key={row}
                  className="grid min-w-[31rem] items-center gap-1"
                  style={{ gridTemplateColumns: `4.2rem repeat(${BEAT_STEPS}, minmax(0,1fr))` }}
                >
                  <span className="truncate pr-1 text-[10px] font-black uppercase tracking-wide text-slate-500">
                    {lane.rowNames[rowIndex]}
                  </span>
                  {STEP_LABELS.map((label) => {
                    const index = label - 1
                    const on = isStepOn(rows[row] ?? 0, index)
                    return (
                      <button
                        key={`${row}-${index}`}
                        type="button"
                        onClick={() => send({ type: 'beatToggle', row, step: index })}
                        className={cn(
                          'aspect-square w-full rounded-md border transition',
                          on ? 'border-transparent' : 'border-slate-900/10 bg-slate-900/[0.04] hover:bg-slate-900/10',
                          index === step && 'ring-2 ring-amber-500/70 ring-offset-1',
                        )}
                        style={on ? { background: lane.accent } : undefined}
                        aria-label={`${lane.rowNames[rowIndex]} step ${label} ${on ? 'on' : 'off'}`}
                        aria-pressed={on}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          ) : null}

          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Your changes reach the room at once. Every note is C, D, E, G or A, so nothing can clash.
          </p>
        </GameCard>

        <GameCard accent={ACCENT}>
          <div className="flex items-center justify-between">
            <p className="eyebrow">The whole groove</p>
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">11 rows · 16 steps</span>
          </div>
          <div className="mt-3">
            <MixerGrid rows={rows} step={step} editable={isHost ? (row) => editable(row) : undefined} onToggle={(row, index) => send({ type: 'beatToggle', row, step: index })} />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {BEAT_LANES.map((item, index) => (
              <span key={item.id} className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wide" style={{ color: item.accent }}>
                <span className="h-2 w-2 rounded-sm" style={{ background: item.accent }} />
                {item.short}
                {myLane === index ? ' · you' : ''}
              </span>
            ))}
          </div>
        </GameCard>
      </div>

      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow">Who plays what</p>
          <ul className="mt-2 space-y-1">
            {BEAT_LANES.map((item, index) => {
              const owners = members.filter((member) => beat.lanes[member.id] === index)
              return (
                <li key={item.id} className="rounded-xl bg-slate-900/[0.03] px-2 py-1.5">
                  <p className="text-[10px] font-black uppercase tracking-wide" style={{ color: item.accent }}>
                    {item.name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {owners.length ? (
                      owners.map((owner) => (
                        <span key={owner.id} className="inline-flex items-center gap-1">
                          <PlayerAvatar player={owner} size="xs" />
                          <span className="max-w-[5.5rem] truncate text-[10px] font-bold text-slate-700">
                            {owner.name}
                          </span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-400">Open — the host can fill it in</span>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </GameCard>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">How to jam</p>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-600">
            <li>Tap blocks in your own grid to switch beats on and off.</li>
            <li>Drop the drums for a breakdown. Bring them back for the drop.</li>
            <li>{BEAT_ENCORE_SECONDS} seconds after the clock, the mix locks and the encore plays.</li>
            <li>Tap the sound banner if you cannot hear anything.</li>
          </ul>
          <p className="mt-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <Volume2 className="h-3 w-3" /> Web Audio · no samples
          </p>
        </GameCard>
      </div>
    </div>
  )
}

function countBits(mask: number): number {
  let value = mask
  let count = 0
  while (value) {
    count += value & 1
    value >>>= 1
  }
  return count
}

function isStepOn(mask: number, step: number): boolean {
  return (mask & (1 << step)) !== 0
}

function MixerGrid({
  rows,
  step,
  editable,
  onToggle,
}: {
  rows: number[]
  step: number
  editable?: (row: number) => boolean
  onToggle?: (row: number, step: number) => void
}) {
  return (
    <div className="space-y-[3px]">
      {rows.map((mask, row) => (
        <div
          key={row}
          className="grid items-center gap-[2px]"
          style={{ gridTemplateColumns: '3.2rem repeat(16, minmax(0,1fr))' }}
        >
          <span className="truncate pr-1 text-[8px] font-bold uppercase tracking-wide text-slate-400">
            {laneNameForRow(row)}
          </span>
          {Array.from({ length: 16 }, (_, index) => {
            const on = isStepOn(mask, index)
            const canEdit = Boolean(editable?.(row) && onToggle)
            const cellClass = cn(
              'h-2 rounded-[2px] transition',
              on ? '' : 'bg-slate-900/[0.06]',
              index === step && 'ring-1 ring-amber-500',
              canEdit && 'cursor-pointer hover:opacity-80',
            )
            if (canEdit) {
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => onToggle?.(row, index)}
                  className={cellClass}
                  style={on ? { background: rowColor(row) } : undefined}
                  aria-label={`Row ${row + 1} step ${index + 1}`}
                />
              )
            }
            return (
              <span
                key={index}
                className={cellClass}
                style={on ? { background: rowColor(row) } : undefined}
                aria-hidden="true"
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}

function laneNameForRow(row: number): string {
  const lane = BEAT_LANES.find((item) => item.rows.includes(row))
  const rowIndex = lane ? lane.rows.indexOf(row) : 0
  return lane ? lane.rowNames[rowIndex] ?? lane.short : '—'
}

function rowColor(row: number): string {
  return BEAT_LANES.find((item) => item.rows.includes(row))?.accent ?? ACCENT
}
