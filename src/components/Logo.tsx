import { cn } from '../lib/utils'

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-2xl bg-panel2 ring-1 ring-slate-900/10">
        <span className="absolute left-1.5 top-1.5 h-4 w-4 rounded-full bg-coral" />
        <span className="absolute right-1.5 top-2.5 h-3 w-3 rounded-full bg-amber" />
        <span className="absolute inset-x-1.5 bottom-1.5 h-2 rounded-full bg-mint" />
      </span>
      {!compact ? (
        <span className="font-display text-lg font-black tracking-tight text-slate-900 sm:text-xl">
          Banter<span className="text-coral">box</span>
        </span>
      ) : null}
    </span>
  )
}
