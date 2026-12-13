import { THEMES, type Theme, type ThemeId } from '../lib/themes'
import { cn } from '../lib/utils'

export function ThemePicker({
  theme,
  isHost,
  onSetTheme,
}: {
  theme: Theme
  isHost: boolean
  onSetTheme: (theme: ThemeId) => void
}) {
  return (
    <div role="group" aria-labelledby="room-theme-label">
      <div className="flex items-center justify-between gap-2">
        <span id="room-theme-label" className="label mb-0">
          Theme
        </span>
        <span className="text-[11px] font-bold text-amber">
          {theme.emoji} {theme.name}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1 rounded-2xl border border-slate-900/10 bg-ink/50 p-1">
        {THEMES.map((item) => {
          const selected = item.id === theme.id
          return (
            <button
              key={item.id}
              type="button"
              disabled={!isHost}
              onClick={() => onSetTheme(item.id)}
              aria-pressed={selected}
              title={item.tagline}
              className={cn(
                'rounded-xl px-1 py-2 text-[10px] font-bold transition',
                selected ? 'bg-amber text-slate-900' : 'text-slate-600 hover:text-slate-900',
                !isHost && 'cursor-not-allowed opacity-60',
              )}
            >
              <span className="block text-base leading-none" aria-hidden="true">
                {item.emoji}
              </span>
              <span className="mt-1 block truncate">{item.label ?? item.name}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
        {isHost ? 'Seasonal by default. Pick any mood for the room.' : 'The host sets the room mood for everyone.'}
      </p>
    </div>
  )
}
