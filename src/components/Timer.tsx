import { useEffect, useRef, useState } from 'react'
import { Clock } from 'lucide-react'
import { cn, formatClock } from '../lib/utils'
import { sfx } from '../lib/audio'

export function useNow(interval = 500): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), interval)
    return () => window.clearInterval(id)
  }, [interval])
  return now
}

export function useCountdown(deadline: number | null, phaseStartedAt: number) {
  const now = useNow(500)
  const total = deadline ? Math.max(1, deadline - phaseStartedAt) : null
  // Never show more time than the phase started with, even if the clock ticks before the render.
  const remaining = deadline ? Math.max(0, Math.min(deadline - now, deadline - phaseStartedAt)) : null
  const seconds = remaining === null ? null : Math.ceil(remaining / 1000)
  const progress = total && remaining !== null ? Math.max(0, Math.min(1, remaining / total)) : 0
  return { now, remaining, seconds, progress }
}

export function Timer({
  deadline,
  phaseStartedAt,
  final = false,
  className,
}: {
  deadline: number | null
  phaseStartedAt: number
  final?: boolean
  className?: string
}) {
  const { remaining, seconds, progress } = useCountdown(deadline, phaseStartedAt)
  const lastTick = useRef<number | null>(null)

  useEffect(() => {
    if (final || seconds === null) {
      lastTick.current = null
      return
    }
    if (seconds > 0 && seconds <= 5 && lastTick.current !== seconds) {
      lastTick.current = seconds
      sfx.play('tick')
    }
  }, [seconds, final])

  if (final || remaining === null || seconds === null) {
    return (
      <span className={cn('chip border-mint/30 bg-mint/10 text-mint-deep', className)}>
        <Clock className="h-3.5 w-3.5" /> Final
      </span>
    )
  }

  const urgent = seconds <= 10
  return (
    <div className={cn('flex flex-col items-end gap-1.5', className)}>
      <div
        className={cn(
          'flex items-baseline gap-1 rounded-xl border px-2 py-1.5 font-display text-lg font-black tabular-nums tracking-tight transition-colors sm:px-3 sm:text-xl',
          urgent ? 'border-coral/50 bg-coral/15 text-coral' : 'border-slate-900/10 bg-slate-900/5 text-slate-900',
        )}
        aria-live="off"
        aria-label={`${formatClock(remaining)} remaining`}
      >
        {formatClock(remaining)}
      </div>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-900/10 sm:w-32">
        <div
          className={cn('h-full rounded-full transition-[width] duration-300', urgent ? 'bg-coral' : 'bg-amber')}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
    </div>
  )
}
