import type { ReactNode } from 'react'
import { Check, CheckCircle2, Loader2, Play, Sparkles, Trophy } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { cn } from '../lib/utils'
import { PlayerAvatar } from '../components/Avatar'
import { gameParticipants } from './engine'
import { HOW_TO_PLAY } from './index'

export function GameCard({
  accent,
  children,
  className,
}: {
  accent: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('card p-4 sm:p-5', className)} style={{ borderColor: `${accent}2e` }}>
      {children}
    </div>
  )
}

export function LockedPanel({
  children,
  accent,
}: {
  children: ReactNode
  accent: string
}) {
  return (
    <div
      className="flex items-start gap-3 rounded-2xl border p-4"
      style={{ borderColor: `${accent}40`, background: `${accent}12` }}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-900" style={{ background: accent }}>
        <Check className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-slate-800">{children}</div>
    </div>
  )
}

export function ProgressCount({
  done,
  total,
  noun = 'locked in',
  accent,
}: {
  done: number
  total: number
  noun?: string
  accent: string
}) {
  const percent = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {done}/{total} {noun}
      </span>
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-900/10">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percent}%`, background: accent }} />
      </div>
    </div>
  )
}

/**
 * The intro is a reading gate: the round only starts when every player says they are ready,
 * or when the host starts it, or when the intro timer runs out.
 */
export function IntroActions({
  state,
  selfId,
  isHost,
  send,
  accent,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
  accent: string
}) {
  const rules = state.gameId ? HOW_TO_PLAY[state.gameId] : []
  const ready = state.ready ?? []
  const participants = gameParticipants(state)
  const humans = participants.filter((id) => {
    const player = state.players.find((item) => item.id === id)
    return player && !player.isBot
  })
  const readyHumans = humans.filter((id) => ready.includes(id))
  const allReady = humans.length > 0 && readyHumans.length === humans.length
  const meReady = ready.includes(selfId)
  const amParticipant = participants.includes(selfId)

  return (
    <div className="space-y-3">
      {rules.length ? (
        <GameCard accent={accent}>
          <p className="eyebrow">How this works</p>
          <ol className="mt-3 space-y-2.5">
            {rules.map((rule, index) => (
              <li key={rule} className="flex gap-2.5 text-sm leading-relaxed text-slate-700">
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-slate-900"
                  style={{ background: accent }}
                >
                  {index + 1}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </GameCard>
      ) : null}

      <div className="rounded-2xl border bg-slate-900/[0.03] p-4" style={{ borderColor: `${accent}30` }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900">
              {meReady
                ? 'You are ready.'
                : amParticipant
                  ? 'Read the rules, then tap that you are ready.'
                  : 'You are watching this round.'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {allReady
                ? 'Everyone is ready. The round starts now.'
                : isHost
                  ? 'The round starts when everyone is ready. You can also start it yourself.'
                  : 'The round starts when everyone is ready. The host can also start it early.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {amParticipant ? (
              meReady ? (
                <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-900/10 bg-slate-900/5 px-3 py-2 text-xs font-bold text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 text-mint" /> Ready — waiting for the room
                </span>
              ) : (
                <button type="button" className="btn-mint shrink-0" onClick={() => send({ type: 'introReady' })}>
                  <Check className="h-4 w-4" /> I’m ready
                </button>
              )
            ) : (
              <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-900/10 bg-slate-900/5 px-3 py-2 text-xs font-bold text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Watching
              </span>
            )}
            {isHost ? (
              <button type="button" className="btn-amber shrink-0" onClick={() => send({ type: 'begin' })}>
                <Play className="h-4 w-4" /> {allReady ? 'Start round' : 'Start anyway'}
              </button>
            ) : null}
          </div>
        </div>
        {humans.length ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/5 pt-3">
            <ProgressCount done={readyHumans.length} total={humans.length} noun="ready" accent={accent} />
            <span className="text-[11px] text-slate-500">The round also starts when the timer ends.</span>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function LiveScores({
  state,
  selfId,
  accent,
  status,
}: {
  state: PartyState
  selfId: string
  accent: string
  status?: ReactNode
}) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
  const roundPoints =
    state.trivia?.roundPoints ?? state.draw?.roundPoints ?? state.emoji?.roundPoints ?? state.gift?.roundPoints ?? {}

  return (
    <GameCard accent={accent}>
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow flex items-center gap-1.5">
          <Trophy className="h-3.5 w-3.5" /> Live scores
        </p>
        {status ?? null}
      </div>
      <ul className="mt-3 space-y-1">
        {ranked.map((player, index) => {
          const me = player.id === selfId
          const won = roundPoints[player.id] ?? 0
          return (
            <li
              key={player.id}
              className={cn(
                'flex items-center gap-2 rounded-xl px-2 py-1.5',
                me ? 'bg-slate-900/[0.07]' : 'bg-slate-900/[0.02]',
              )}
            >
              <span className="w-3 shrink-0 text-center text-[10px] font-black text-slate-500">{index + 1}</span>
              <PlayerAvatar player={player} size="xs" />
              <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">
                {player.name}
                {me ? <span className="ml-1 text-[9px] uppercase tracking-wide text-amber">you</span> : null}
              </span>
              {won > 0 ? (
                <span className="rounded-full bg-mint/15 px-1.5 py-0.5 text-[9px] font-black text-mint">+{won}</span>
              ) : null}
              <span className="w-8 text-right font-display text-sm font-black tabular-nums text-slate-900">
                {player.score}
              </span>
            </li>
          )
        })}
      </ul>
    </GameCard>
  )
}

export function SpectatorHint() {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-xs text-sky-800">
      <Sparkles className="h-3.5 w-3.5 shrink-0" /> You’re watching this round. You’ll join the next one.
    </p>
  )
}
