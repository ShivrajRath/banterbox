import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeftRight, Check, Download, Flame, Layers, Plus, Sparkles, Trophy, Users } from 'lucide-react'
import type { PartyAction, PartyState, SplitCallout, SplitRoundResult, SplitSide } from '../types'
import { splitTally } from './engine'
import { SPLIT_DECKS, SPLIT_FLAME_TOKENS, SPLIT_ROUND_OPTIONS, parseSplitPrompt } from './splitDecks'
import { GameCard, IntroActions, SpectatorHint } from './shared'
import { PlayerAvatar } from '../components/Avatar'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti, celebrate } from '../lib/confetti'
import { downloadCanvas, wrapCanvasText } from '../lib/download'

const ACCENT = '#F43F5E'
const SIDE_B = '#38BDF8'

const CALLOUT_COPY: Record<SplitCallout, { label: string; blurb: string; color: string }> = {
  deadlock: { label: 'Deadlock alert', blurb: 'The room is almost perfectly split.', color: '#D97706' },
  lone: { label: 'Lone wolf', blurb: 'One player is out on their own.', color: '#7C3AED' },
  unanimous: { label: 'Unanimous', blurb: 'The whole room picked the same side.', color: '#059669' },
  normal: { label: 'The split is in', blurb: 'Every pick is on the board.', color: ACCENT },
}

type Vibe = {
  unanimous: string[]
  closest: { title: string; note: string } | null
  contrarian: { name: string; count: number; total: number } | null
  twin: { names: string; percent: number; shared: number } | null
}

const VIBE_LABELS = [
  { key: 'unanimous', label: 'Unanimous peaks', color: '#059669' },
  { key: 'closest', label: 'Closest split', color: '#D97706' },
  { key: 'contrarian', label: 'Team contrarian', color: '#7C3AED' },
  { key: 'twin', label: 'Team twin', color: '#0284C7' },
] as const

function picksOf(entry: SplitRoundResult): { a: number; b: number; total: number } {
  let a = 0
  let b = 0
  for (const side of Object.values(entry.picks)) {
    if (side === 'A') a += 1
    else b += 1
  }
  return { a, b, total: a + b }
}

/** The four highlights of the zero-winner finale, from the finished rounds. */
function vibeFor(state: PartyState): Vibe {
  const split = state.split
  const empty: Vibe = { unanimous: [], closest: null, contrarian: null, twin: null }
  if (!split) return empty
  // Every player in the room counts, including the ones who joined mid-game.
  const participants = state.players.map((p) => p.id)
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? 'A player'
  const unanimous: string[] = []
  let closest: { title: string; note: string; margin: number } | null = null
  const minority = new Map<string, number>()
  const picked = new Map<string, number>()
  const matched = new Map<string, number>()
  const shared = new Map<string, number>()
  for (const id of participants) {
    minority.set(id, 0)
    picked.set(id, 0)
  }
  for (const entry of split.history) {
    const { a, b, total } = picksOf(entry)
    if (total >= 2) {
      if (a === 0 || b === 0) {
        unanimous.push(`${entry.category} · ${a > b ? entry.a : entry.b}`)
      } else {
        const margin = Math.abs(a / total - 0.5)
        if (!closest || margin < closest.margin) {
          const percentA = Math.round((a / total) * 100)
          closest = {
            title: `${percentA}% / ${100 - percentA}%`,
            note: `${entry.category}: ${entry.a} vs ${entry.b}`,
            margin,
          }
        }
      }
    }
    for (const id of participants) {
      const side = entry.picks[id]
      if (!side) continue
      picked.set(id, (picked.get(id) ?? 0) + 1)
      const mine = side === 'A' ? a : b
      if (mine < total - mine) minority.set(id, (minority.get(id) ?? 0) + 1)
    }
    for (let i = 0; i < participants.length; i += 1) {
      for (let j = i + 1; j < participants.length; j += 1) {
        const left = entry.picks[participants[i]]
        const right = entry.picks[participants[j]]
        if (!left || !right) continue
        const key = `${participants[i]}|${participants[j]}`
        shared.set(key, (shared.get(key) ?? 0) + 1)
        if (left === right) matched.set(key, (matched.get(key) ?? 0) + 1)
      }
    }
  }

  let contrarian: Vibe['contrarian'] = null
  for (const id of participants) {
    const count = minority.get(id) ?? 0
    if (count > (contrarian?.count ?? 0)) {
      contrarian = { name: nameOf(id), count, total: picked.get(id) ?? 0 }
    }
  }

  let twin: Vibe['twin'] = null
  let bestRate = -1
  let bestShared = 0
  for (const [key, sharedCount] of shared) {
    if (!sharedCount) continue
    const rate = (matched.get(key) ?? 0) / sharedCount
    if (rate > bestRate || (rate === bestRate && sharedCount > bestShared)) {
      const [left, right] = key.split('|')
      bestRate = rate
      bestShared = sharedCount
      twin = {
        names: `${nameOf(left)} & ${nameOf(right)}`,
        percent: Math.round(rate * 100),
        shared: sharedCount,
      }
    }
  }

  return {
    unanimous,
    closest: closest ? { title: closest.title, note: closest.note } : null,
    contrarian,
    twin,
  }
}

function vibeBlock(vibe: Vibe, key: (typeof VIBE_LABELS)[number]['key']): { title: string; note: string } {
  switch (key) {
    case 'unanimous':
      return vibe.unanimous.length
        ? {
            title: `${vibe.unanimous.length} unanimous ${vibe.unanimous.length === 1 ? 'round' : 'rounds'}`,
            note: vibe.unanimous.slice(0, 2).join(' · '),
          }
        : { title: 'No perfect round', note: 'The room never fully agreed.' }
    case 'closest':
      return vibe.closest
        ? { title: vibe.closest.title, note: vibe.closest.note }
        : { title: 'No split yet', note: 'Not enough rounds with picks on both sides.' }
    case 'contrarian':
      return vibe.contrarian
        ? {
            title: vibe.contrarian.name,
            note: `In the minority ${vibe.contrarian.count} of ${vibe.contrarian.total} rounds.`,
          }
        : { title: 'No contrarian', note: 'Nobody went against the room.' }
    case 'twin':
      return vibe.twin
        ? {
            title: vibe.twin.names,
            note: `The same pick in ${vibe.twin.percent}% of ${vibe.twin.shared} shared rounds.`,
          }
        : { title: 'No twins', note: 'Nobody matched often enough.' }
  }
}

/** A shareable card, drawn with the same highlights as the screen. */
function drawVibeCard(state: PartyState, vibe: Vibe): HTMLCanvasElement | null {
  const split = state.split
  if (!split) return null
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1200
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const deck = SPLIT_DECKS[split.deckIndex] ?? SPLIT_DECKS[0]

  const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
  bg.addColorStop(0, '#fff1f2')
  bg.addColorStop(0.55, '#fff7ed')
  bg.addColorStop(1, '#eff6ff')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = ACCENT
  ctx.fillRect(0, 0, canvas.width, 16)

  ctx.fillStyle = '#0f172a'
  ctx.font = '900 62px "Trebuchet MS", system-ui, sans-serif'
  ctx.fillText('Team Vibe Card', 56, 118)
  ctx.fillStyle = '#64748b'
  ctx.font = '600 23px system-ui, sans-serif'
  ctx.fillText(`${deck.name} · ${split.rounds} rounds · room ${state.roomCode}`, 56, 160)

  const blocks = VIBE_LABELS.map((item) => ({ ...item, ...vibeBlock(vibe, item.key) }))
  let y = 214
  for (const block of blocks) {
    const height = 196
    ctx.fillStyle = 'rgba(255,255,255,.9)'
    ctx.strokeStyle = `${block.color}55`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.rect(56, y, 788, height)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = block.color
    ctx.font = '800 20px system-ui, sans-serif'
    ctx.fillText(block.label.toUpperCase(), 84, y + 44)

    ctx.fillStyle = '#0f172a'
    ctx.font = '900 38px "Trebuchet MS", system-ui, sans-serif'
    const title = block.title.length > 34 ? `${block.title.slice(0, 33)}…` : block.title
    ctx.fillText(title, 84, y + 98)

    ctx.fillStyle = '#475569'
    ctx.font = '600 21px system-ui, sans-serif'
    wrapCanvasText(ctx, block.note, 720)
      .slice(0, 2)
      .forEach((line, index) => {
        ctx.fillText(line, 84, y + 136 + index * 28)
      })
    y += height + 20
  }

  ctx.fillStyle = '#94a3b8'
  ctx.font = '700 18px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('Nobody won. That is the point. · BANTERBOX', canvas.width / 2, 1146)
  ctx.textAlign = 'left'
  return canvas
}

export function SplitDecision({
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
  const split = state.split
  const [customDraft, setCustomDraft] = useState('')
  const [customError, setCustomError] = useState<string | null>(null)
  const [customOpen, setCustomOpen] = useState(false)
  const vibe = useMemo(() => vibeFor(state), [state])
  const tally = splitTally(state)
  const callout = split?.callout ?? 'normal'
  const final = state.phase === 'SCOREBOARD'

  useEffect(() => {
    if (state.phase === 'REVEAL' && callout === 'unanimous') burstConfetti()
  }, [state.phase, state.round, callout])

  useEffect(() => {
    if (final) celebrate()
  }, [final])

  if (!split) return null

  // Anyone in the room can pick right away, even when the round already started.
  const present = state.players.map((player) => player.id)
  const amParticipant = present.includes(selfId)
  const mySide = split.picks[selfId] ?? null
  const myFlame = split.flames.includes(selfId)
  const myTokens = split.tokensLeft[selfId] ?? 0
  const deck = SPLIT_DECKS[split.deckIndex] ?? SPLIT_DECKS[0]
  const locked = present.filter((id) => Boolean(split.picks[id])).length
  const sideIds = (side: SplitSide) => present.filter((id) => split.picks[id] === side)
  const deckNameFor = (index: number) => SPLIT_DECKS[index]?.name ?? deck.name

  const submitCustom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = customDraft.trim()
    if (!text) return
    if (!parseSplitPrompt(text)) {
      setCustomError('Use two sides, like “Beach vs Mountain”.')
      return
    }
    setCustomError(null)
    setCustomDraft('')
    setCustomOpen(false)
    sfx.play('click')
    send({ type: 'splitCustom', text })
  }

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" /> The deck and the pace
              </p>
              <p className="mt-1 font-display text-2xl font-black text-slate-900">Pick a fight. Politely.</p>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-600">
                Every round drops one category and two choices. Pick a side in private, then watch the room divide.
              </p>
            </div>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Users className="h-3 w-3" /> {present.length} players
            </span>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {SPLIT_DECKS.map((item, index) => {
              const active = split.deckIndex === index
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => send({ type: 'splitDeck', deck: index })}
                  aria-pressed={active}
                  className={cn(
                    'rounded-2xl border p-3 text-left transition',
                    active
                      ? 'border-slate-900/25 bg-white shadow-sm'
                      : 'border-slate-900/10 bg-white/60 hover:bg-white',
                    !isHost && 'cursor-default',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-slate-900">
                      <span aria-hidden="true" className="mr-1.5">
                        {item.emoji}
                      </span>
                      {item.name}
                    </span>
                    {active ? <Check className="h-4 w-4 shrink-0" style={{ color: ACCENT }} /> : null}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{item.blurb}</p>
                  <p className="mt-1 text-[11px] font-bold text-slate-700">
                    {item.prompts[0].a} vs {item.prompts[0].b}
                  </p>
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-500">Rounds</span>
            <div className="flex gap-1.5">
              {SPLIT_ROUND_OPTIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  disabled={!isHost}
                  onClick={() => send({ type: 'splitRounds', rounds: value })}
                  aria-pressed={split.rounds === value}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-bold transition',
                    split.rounds === value
                      ? 'border-transparent bg-slate-900 text-white'
                      : 'border-slate-900/10 bg-white text-slate-600 hover:bg-slate-900/5',
                    !isHost && 'cursor-default',
                  )}
                >
                  {value} rounds
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-500">
              {isHost ? 'You set the pace for everyone.' : 'The host sets the deck and the pace.'}
            </span>
          </div>
        </GameCard>

        <div className="grid gap-3 lg:grid-cols-2">
          <GameCard accent={ACCENT}>
            <p className="eyebrow flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5" /> Hill I’ll die on
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Two flame tokens each. Mark a pick as non-negotiable and the room sees your flame at the reveal.
            </p>
            <div className="mt-3 flex gap-1.5">
              {Array.from({ length: SPLIT_FLAME_TOKENS }, (_, index) => (
                <span
                  key={index}
                  className="grid h-9 w-9 place-items-center rounded-full border border-rose-400/40 bg-rose-100 text-rose-600"
                >
                  <Flame className="h-4 w-4" />
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              The split bar is exact. The rebuttals are not.
            </p>
          </GameCard>

          <GameCard accent={ACCENT}>
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow">Room prompts</p>
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {split.customPrompts.length} in the deck
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              Add one pair of your own. Room prompts join the deck from round 3.
            </p>

            {customOpen ? (
              <form className="mt-2" onSubmit={submitCustom}>
                <label className="label" htmlFor="split-custom">
                  Your prompt
                </label>
                <div className="flex gap-2">
                  <input
                    id="split-custom"
                    className="input"
                    value={customDraft}
                    maxLength={70}
                    placeholder="Beach vs Mountain"
                    autoComplete="off"
                    onChange={(event) => {
                      setCustomDraft(event.target.value)
                      setCustomError(null)
                    }}
                  />
                  <button type="submit" className="btn-ghost shrink-0 px-3">
                    <Plus className="h-4 w-4" /> Add
                  </button>
                </div>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                  Add a category with a colon: “Sleep: Night Owl vs Early Bird”.
                </p>
                {customError ? (
                  <p className="mt-1 text-[11px] font-bold text-rose-600" role="alert">
                    {customError}
                  </p>
                ) : null}
              </form>
            ) : (
              <button
                type="button"
                className="btn-ghost mt-2 w-full py-2 text-xs"
                onClick={() => setCustomOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" /> {split.customPrompts.some((prompt) => prompt.by === selfId) ? 'Change your prompt' : 'Add a room prompt'}
              </button>
            )}

            {split.customPrompts.length ? (
              <ul className="mt-2 space-y-1">
                {split.customPrompts.map((prompt) => (
                  <li
                    key={prompt.by}
                    className="flex items-center gap-2 rounded-xl bg-slate-900/[0.03] px-2 py-1.5 text-[11px]"
                  >
                    <span className="min-w-0 flex-1 truncate font-bold text-slate-800">
                      {prompt.a} vs {prompt.b}
                    </span>
                    <span className="shrink-0 text-slate-500">
                      {prompt.by === selfId
                        ? 'you'
                        : state.players.find((player) => player.id === prompt.by)?.name ?? 'a player'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {state.players.some((player) => player.isBot) ? (
              <p className="mt-2 text-[10px] leading-relaxed text-sky-700">Demo bots pick sides but do not write prompts.</p>
            ) : null}
          </GameCard>
        </div>

        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    return (
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          {!amParticipant ? <SpectatorHint /> : null}

          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="chip px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em]">
                {split.current.category}
              </span>
              <span className="text-[11px] font-bold text-slate-500">
                {locked}/{present.length} locked in
              </span>
            </div>
            <p className="mt-2 text-center text-[11px] font-bold uppercase tracking-[0.22em] text-slate-400">
              This or that
            </p>

            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              <SideCard
                side="A"
                label={split.current.a}
                accent={ACCENT}
                active={mySide === 'A'}
                disabled={!amParticipant}
                activeHint="Your pick"
                idleHint={amParticipant ? 'Tap to pick this side' : 'Watching this round'}
                onPick={() => send({ type: 'splitChoice', side: 'A' })}
                flame={
                  mySide === 'A'
                    ? {
                        on: myFlame,
                        onToggle: () => send({ type: 'splitFlame' }),
                        disabled: !amParticipant || (myTokens <= 0 && !myFlame),
                        hint: myTokens > 0 ? `Flame · ${myTokens} left` : 'No flames left',
                      }
                    : undefined
                }
              />
              <SideCard
                side="B"
                label={split.current.b}
                accent={SIDE_B}
                active={mySide === 'B'}
                disabled={!amParticipant}
                activeHint="Your pick"
                idleHint={amParticipant ? 'Tap to pick this side' : 'Watching this round'}
                onPick={() => send({ type: 'splitChoice', side: 'B' })}
                flame={
                  mySide === 'B'
                    ? {
                        on: myFlame,
                        onToggle: () => send({ type: 'splitFlame' }),
                        disabled: !amParticipant || (myTokens <= 0 && !myFlame),
                        hint: myTokens > 0 ? `Flame · ${myTokens} left` : 'No flames left',
                      }
                    : undefined
                }
              />
            </div>

            <div className="mt-3 rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <span>Picks are secret</span>
                <span>{present.length ? Math.round((locked / present.length) * 100) : 0}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-900/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${present.length ? (locked / present.length) * 100 : 0}%`, background: ACCENT }}
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                The bar only counts who is in. Nobody sees which side until the reveal.
              </p>
            </div>
          </GameCard>
        </div>

        <div className="space-y-3">
          <GameCard accent={ACCENT}>
            <p className="eyebrow flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5" /> Your flames
            </p>
            <div className="mt-2 flex gap-1.5">
              {Array.from({ length: SPLIT_FLAME_TOKENS }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    'grid h-8 w-8 place-items-center rounded-full border',
                    index < myTokens
                      ? 'border-rose-400/50 bg-rose-100 text-rose-600'
                      : 'border-slate-900/10 bg-slate-900/5 text-slate-300',
                  )}
                >
                  <Flame className="h-4 w-4" />
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
              {myFlame
                ? 'Your flame is lit. You are on record as willing to defend this pick.'
                : myTokens > 0
                  ? 'Tap the flame on your pick to say you will defend it.'
                  : 'Out of flames. Stand by your word anyway.'}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Flames show next to your avatar at the reveal. Two per game.
            </p>
          </GameCard>

          <GameCard accent={ACCENT}>
            <p className="eyebrow">This round</p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-600">
              <li>Pick a side before the 15-second clock ends.</li>
              <li>The reveal shows the exact room percentages.</li>
              <li>Then you get 18 seconds to switch sides in real time.</li>
              <li>No scores. The finale is one Team Vibe Card.</li>
            </ul>
          </GameCard>
        </div>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const copy = CALLOUT_COPY[split.callout]
    const spotlight = split.spotlight
      .map((id) => state.players.find((player) => player.id === id)?.name)
      .filter((name): name is string => Boolean(name))
    const flames = present.filter((id) => split.flames.includes(id))
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="eyebrow flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> {split.fromRoom ? 'A room pick' : 'The split'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-black text-slate-900 sm:text-3xl">
                {split.current.category}
              </h2>
              <p className="text-sm text-slate-600">
                {split.current.a} <span className="text-slate-400">vs</span> {split.current.b}
              </p>
            </div>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Users className="h-3 w-3" /> {tally.total} picks
            </span>
          </div>

          <div className="mt-3">
            <SplitBar percentA={tally.percentA} percentB={tally.percentB} a={split.current.a} b={split.current.b} />
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Camp
              name={split.current.a}
              accent={ACCENT}
              ids={sideIds('A')}
              flames={split.flames}
              players={state.players}
            />
            <Camp
              name={split.current.b}
              accent={SIDE_B}
              ids={sideIds('B')}
              flames={split.flames}
              players={state.players}
            />
          </div>

          <div
            className="mt-3 rounded-2xl border p-3"
            style={{ borderColor: `${copy.color}40`, background: `${copy.color}10` }}
          >
            <p className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: copy.color }}>
              {copy.label}
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">{copy.blurb}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-700">
              {split.callout === 'deadlock' && spotlight.length === 2
                ? `${spotlight[0]} and ${spotlight[1]} get the floor. Ten seconds each.`
                : split.callout === 'lone' && spotlight.length
                  ? `${spotlight[0]} stands alone. Ten seconds to explain why everyone else is wrong.`
                  : split.callout === 'unanimous'
                    ? 'No rebuttal needed. Rare group harmony.'
                    : 'Ask one player from each side what tipped it.'}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="chip px-2 py-0.5 text-[10px]">
              {mySide
                ? `You picked ${mySide === 'A' ? split.current.a : split.current.b}`
                : 'You did not pick this round'}
            </span>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Flame className="h-3 w-3 text-rose-500" /> {flames.length} flame{flames.length === 1 ? '' : 's'}
            </span>
          </div>
        </GameCard>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <ArrowLeftRight className="h-3.5 w-3.5" /> Switch sides while the room talks
            </p>
            {amParticipant && mySide ? (
              <button
                type="button"
                onClick={() => send({ type: 'splitFlame' })}
                disabled={!myFlame && myTokens <= 0}
                aria-pressed={myFlame}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] font-bold transition',
                  myFlame
                    ? 'border-rose-500 bg-rose-500 text-white'
                    : myTokens > 0
                      ? 'border-slate-900/15 bg-white text-slate-600 hover:bg-slate-900/5'
                      : 'border-slate-900/10 bg-slate-900/5 text-slate-400',
                )}
              >
                <Flame className={cn('h-3.5 w-3.5', myFlame && 'fill-current')} />
                {myFlame ? 'Flame lit — tap to take it back' : `Plant your flame · ${myTokens} left`}
              </button>
            ) : null}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <SideCard
              side="A"
              label={split.current.a}
              accent={ACCENT}
              active={mySide === 'A'}
              disabled={!amParticipant}
              activeHint="You are here"
              idleHint={amParticipant ? 'Switch to this side' : 'Watching this round'}
              onPick={() => send({ type: 'splitChoice', side: 'A' })}
            />
            <SideCard
              side="B"
              label={split.current.b}
              accent={SIDE_B}
              active={mySide === 'B'}
              disabled={!amParticipant}
              activeHint="You are here"
              idleHint={amParticipant ? 'Switch to this side' : 'Watching this round'}
              onPick={() => send({ type: 'splitChoice', side: 'B' })}
            />
          </div>
        </div>
      </div>
    )
  }

  if (state.phase !== 'SCOREBOARD') return null

  return (
    <div className="mx-auto mt-3 w-full max-w-3xl space-y-3">
      <div className="card overflow-hidden">
        <div
          className="h-1.5 w-full"
          style={{ background: `linear-gradient(90deg, ${ACCENT}, ${SIDE_B})` }}
        />
        <div className="p-4 sm:p-6">
          <p className="eyebrow flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5" /> Zero-winner finale
          </p>
          <h2 className="mt-1 font-display text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
            Team Vibe Card
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {deckNameFor(split.deckIndex)} · {split.rounds} rounds · {split.history.length} played · room{' '}
            {state.roomCode}
          </p>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {VIBE_LABELS.map((item) => {
              const block = vibeBlock(vibe, item.key)
              return (
                <article
                  key={item.key}
                  className="rounded-2xl border p-3"
                  style={{ borderColor: `${item.color}40`, background: `${item.color}0d` }}
                >
                  <p className="text-[10px] font-black uppercase tracking-[0.18em]" style={{ color: item.color }}>
                    {item.label}
                  </p>
                  <p className="mt-1 font-display text-lg font-black leading-tight text-slate-900">{block.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{block.note}</p>
                </article>
              )
            })}
          </div>

          <p className="mt-3 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
            Nobody won. That is the point.
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="btn text-white"
              style={{ background: ACCENT }}
              onClick={() => {
                const canvas = drawVibeCard(state, vibe)
                if (!canvas) return
                downloadCanvas(canvas, `split-vibe-${state.roomCode}.png`)
                sfx.play('star')
              }}
            >
              <Download className="h-4 w-4" /> Save the card
            </button>
            {isHost ? (
              <button type="button" className="btn-ghost" onClick={() => send({ type: 'replay' })}>
                Play again
              </button>
            ) : null}
            <button type="button" className="btn-ghost" onClick={() => send({ type: 'lobby' })}>
              Back to the game list
            </button>
          </div>
        </div>
      </div>

      {split.history.length ? (
        <GameCard accent={ACCENT}>
          <p className="eyebrow">Every round</p>
          <ul className="mt-2 space-y-1">
            {split.history.map((entry, index) => {
              const result = picksOf(entry)
              const percentA = result.total ? Math.round((result.a / result.total) * 100) : 0
              return (
                <li
                  key={`${entry.category}-${index}`}
                  className="flex items-center gap-2 rounded-xl bg-slate-900/[0.03] px-2 py-1.5 text-[11px]"
                >
                  <span className="w-4 shrink-0 text-center font-black text-slate-400">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate font-bold text-slate-800">
                    {entry.category}: {entry.a} vs {entry.b}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-slate-600">
                    {result.total ? `${percentA}% / ${100 - percentA}%` : 'No picks'}
                  </span>
                </li>
              )
            })}
          </ul>
        </GameCard>
      ) : null}
    </div>
  )
}

function SplitBar({
  percentA,
  percentB,
  a,
  b,
}: {
  percentA: number
  percentB: number
  a: string
  b: string
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs font-black">
        <span className="flex items-center gap-1.5" style={{ color: ACCENT }}>
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: ACCENT }} />
          {a} {percentA}%
        </span>
        <span className="flex items-center gap-1.5" style={{ color: SIDE_B }}>
          {percentB}% {b}
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SIDE_B }} />
        </span>
      </div>
      <div className="relative mt-1.5 flex h-9 overflow-hidden rounded-full border border-slate-900/10 bg-slate-900/[0.06]">
        <div
          className="flex items-center justify-start pl-2 text-[10px] font-black text-white transition-all duration-700 ease-out"
          style={{ width: `${percentA}%`, background: ACCENT }}
        />
        <div
          className="flex flex-1 items-center justify-end pr-2 text-[10px] font-black text-white transition-all duration-700 ease-out"
          style={{ background: SIDE_B }}
        />
        <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/70" />
      </div>
    </div>
  )
}

function Camp({
  name,
  accent,
  ids,
  flames,
  players,
}: {
  name: string
  accent: string
  ids: string[]
  flames: string[]
  players: PartyState['players']
}) {
  return (
    <div className="rounded-2xl border p-2.5" style={{ borderColor: `${accent}40`, background: `${accent}0d` }}>
      <p className="text-[10px] font-black uppercase tracking-[0.18em]" style={{ color: accent }}>
        {name} · {ids.length}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {ids.length ? (
          ids.map((id) => {
            const player = players.find((item) => item.id === id)
            if (!player) return null
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full border border-slate-900/10 bg-white px-1.5 py-0.5"
              >
                <PlayerAvatar player={player} size="xs" />
                <span className="max-w-[6rem] truncate text-[11px] font-bold text-slate-700">{player.name}</span>
                {flames.includes(id) ? <Flame className="h-3 w-3 fill-rose-500 text-rose-500" /> : null}
              </span>
            )
          })
        ) : (
          <span className="text-[11px] text-slate-500">Nobody picked this side.</span>
        )}
      </div>
    </div>
  )
}

function SideCard({
  side,
  label,
  accent,
  active,
  disabled,
  activeHint,
  idleHint,
  onPick,
  flame,
}: {
  side: SplitSide
  label: string
  accent: string
  active: boolean
  disabled: boolean
  activeHint: string
  idleHint: string
  onPick: () => void
  flame?: { on: boolean; onToggle: () => void; disabled: boolean; hint: string }
}) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-3xl border-2 p-4 transition',
        active ? 'shadow-md' : 'border-slate-900/10 bg-white',
      )}
      style={active ? { borderColor: accent, background: `${accent}12` } : undefined}
    >
      <button type="button" onClick={onPick} disabled={disabled} className="block flex-1 text-left disabled:cursor-default">
        <span className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: accent }}>
          Option {side}
        </span>
        <span className="mt-1 block font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
          {label}
        </span>
        {active ? (
          <span className="mt-1.5 flex items-center gap-1 text-[11px] font-bold" style={{ color: accent }}>
            <Check className="h-3.5 w-3.5" /> {activeHint}
          </span>
        ) : (
          <span className="mt-1.5 block text-[11px] font-bold text-slate-500">{idleHint}</span>
        )}
      </button>

      {flame ? (
        <button
          type="button"
          onClick={flame.onToggle}
          disabled={flame.disabled}
          aria-pressed={flame.on}
          className={cn(
            'mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition',
            flame.on
              ? 'border-rose-500 bg-rose-500 text-white'
              : flame.disabled
                ? 'border-slate-900/10 bg-slate-900/5 text-slate-400'
                : 'border-slate-900/15 bg-white text-slate-600 hover:bg-slate-900/5',
          )}
        >
          <Flame className={cn('h-3.5 w-3.5', flame.on && 'fill-current')} />
          {flame.on ? 'Flame lit' : flame.hint}
        </button>
      ) : null}
    </div>
  )
}
