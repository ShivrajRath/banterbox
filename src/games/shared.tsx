import type { ReactNode } from 'react'
import { Check, Loader2, Play, Sparkles } from 'lucide-react'
import type { PartyAction, Player } from '../types'
import { cn } from '../lib/utils'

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

export function Waiting({ text, accent }: { text: string; accent: string }) {
  return (
    <div className="flex min-h-[9rem] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center">
      <div className="flex gap-1.5">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="h-2.5 w-2.5 animate-bounce rounded-full"
            style={{ background: accent, animationDelay: `${index * 130}ms` }}
          />
        ))}
      </div>
      <p className="max-w-sm text-sm leading-relaxed text-slate-400">{text}</p>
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
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink" style={{ background: accent }}>
        <Check className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-slate-200">{children}</div>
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
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${percent}%`, background: accent }} />
      </div>
    </div>
  )
}

export function IntroActions({
  isHost,
  send,
  accent,
}: {
  isHost: boolean
  send: (action: PartyAction) => void
  accent: string
}) {
  return (
    <div
      className="mt-5 flex flex-col items-center justify-center gap-2 rounded-2xl border bg-white/[0.03] p-4 text-center sm:flex-row sm:justify-between sm:text-left"
      style={{ borderColor: `${accent}30` }}
    >
      <p className="text-xs leading-relaxed text-slate-400">
        {isHost ? 'Everyone ready? Start when you like. The room also auto-starts in a few seconds.' : 'The host starts the round. The room also auto-starts in a few seconds.'}
      </p>
      {isHost ? (
        <button type="button" className="btn-amber shrink-0" onClick={() => send({ type: 'begin' })}>
          <Play className="h-4 w-4" /> Start round
        </button>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for host
        </span>
      )}
    </div>
  )
}

export function PlayerLine({
  player,
  children,
  accent,
  me = false,
}: {
  player: Player
  children: ReactNode
  accent: string
  me?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-xl px-2.5 py-2',
        me ? 'bg-white/[0.07]' : 'bg-white/[0.02]',
      )}
      style={me ? { boxShadow: `inset 2px 0 0 ${accent}` } : undefined}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: player.color }} />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-200">{player.name}</span>
      {children}
    </div>
  )
}

export function SpectatorHint() {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-xs text-sky-100">
      <Sparkles className="h-3.5 w-3.5 shrink-0" /> You’re watching this round. You’ll join the next one.
    </p>
  )
}
