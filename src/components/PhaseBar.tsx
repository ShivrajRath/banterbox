import { Check } from 'lucide-react'
import { cn } from '../lib/utils'

export function PhaseBar({
  steps,
  active,
  accent,
}: {
  steps: string[]
  active: number
  accent: string
}) {
  return (
    <ol className="flex w-full items-center gap-0.5 sm:gap-1.5" aria-label="Round progress">
      {steps.map((step, index) => {
        const done = index < active
        const current = index === active
        return (
          <li key={`${step}-${index}`} className="flex min-w-0 flex-1 items-center gap-0.5 sm:gap-1.5">
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <div
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-black transition-all sm:h-7 sm:w-7',
                  done && 'border-transparent text-slate-900',
                  current && 'scale-110 border-transparent text-slate-900 shadow-lg',
                  !done && !current && 'border-slate-900/15 bg-slate-900/5 text-slate-500',
                )}
                style={{
                  background: done ? `${accent}aa` : current ? accent : undefined,
                  boxShadow: current ? `0 0 0 4px ${accent}22` : undefined,
                }}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </div>
              <span
                className={cn(
                  'w-full truncate text-center text-[9px] font-bold uppercase tracking-normal sm:text-[10px] sm:tracking-wide',
                  current ? 'text-slate-900' : done ? 'text-slate-600' : 'text-slate-500',
                )}
              >
                {step}
              </span>
            </div>
            {index < steps.length - 1 ? (
              <span
                className="mb-4 hidden h-px w-full max-w-6 shrink rounded-full sm:block sm:max-w-10"
                style={{ background: done ? `${accent}99` : 'rgba(15,23,42,.12)' }}
              />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
