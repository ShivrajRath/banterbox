import type { AvatarId, Player } from '../types'
import { AVATARS, AVATAR_LABELS, COLORS, cn } from '../lib/utils'

const SIZES = {
  xs: 'h-8 w-8 rounded-xl',
  sm: 'h-10 w-10 rounded-xl',
  md: 'h-14 w-14 rounded-2xl',
  lg: 'h-20 w-20 rounded-3xl',
  xl: 'h-28 w-28 rounded-[2rem]',
} as const

function Art({ id }: { id: AvatarId }) {
  switch (id) {
    case 'fox':
      return (
        <>
          <path d="M11 21 9 6l16 10Z" fill="#EA580C" />
          <path d="M53 21 55 6 39 16Z" fill="#EA580C" />
          <path d="M32 13c12.7 0 21 9.5 21 21 0 10-8.4 17-21 17s-21-7-21-17c0-11.5 8.3-21 21-21Z" fill="#FB923C" />
          <path d="M17 29c2.3-8.2 7.4-11.2 15-11.2S44.7 20.8 47 29c-2 6-7.7 9.5-15 9.5S19 35 17 29Z" fill="#FFF7ED" />
          <circle cx="25" cy="30" r="2.7" fill="#0F172A" />
          <circle cx="39" cy="30" r="2.7" fill="#0F172A" />
          <path d="M29 38h6l-3 3.4Z" fill="#0F172A" />
          <path d="M32 43c2.2 2.8 5 2.8 7 .8" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )
    case 'cat':
      return (
        <>
          <path d="M12 24 10 7l17 10ZM52 24 54 7 37 17Z" fill="#F9A8D4" />
          <path d="M32 16c13 0 21 9 21 20 0 11-8.5 17-21 17s-21-6-21-17c0-11 8-20 21-20Z" fill="#FBCFE8" />
          <circle cx="24" cy="32" r="2.8" fill="#0F172A" />
          <circle cx="40" cy="32" r="2.8" fill="#0F172A" />
          <path d="M29.5 39h5l-2.5 3Z" fill="#BE185D" />
          <path d="M32 42v3" stroke="#9D174D" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M32 45c-2 2.4-5 1.6-6-.8M32 45c2 2.4 5 1.6 6-.8" stroke="#9D174D" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M13 36h8M13 41l8-1M51 36h-8M51 41l-8-1" stroke="#9D174D" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
    case 'robot':
      return (
        <>
          <path d="M32 8v7" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="7" r="4" fill="#34D399" />
          <rect x="12" y="15" width="40" height="36" rx="10" fill="#38BDF8" />
          <rect x="17" y="22" width="30" height="16" rx="6" fill="#0F172A" />
          <circle cx="25" cy="30" r="3" fill="#FBBF24" />
          <circle cx="39" cy="30" r="3" fill="#FBBF24" />
          <rect x="23" y="42" width="18" height="4" rx="2" fill="#0F172A" />
          <rect x="7" y="25" width="5" height="12" rx="2.5" fill="#94A3B8" />
          <rect x="52" y="25" width="5" height="12" rx="2.5" fill="#94A3B8" />
        </>
      )
    case 'alien':
      return (
        <>
          <path d="M18 16 12 7M46 16l6-9" stroke="#86EFAC" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="12" cy="6" r="2.5" fill="#A3E635" />
          <circle cx="52" cy="6" r="2.5" fill="#A3E635" />
          <path d="M32 12c12 0 20 9 20 23 0 12-9 18-20 18s-20-6-20-18c0-14 8-23 20-23Z" fill="#A3E635" />
          <ellipse cx="23" cy="32" rx="7" ry="9" fill="#0F172A" transform="rotate(-14 23 32)" />
          <ellipse cx="41" cy="32" rx="7" ry="9" fill="#0F172A" transform="rotate(14 41 32)" />
          <circle cx="25" cy="29" r="2" fill="#ECFCCB" />
          <circle cx="39" cy="29" r="2" fill="#ECFCCB" />
          <path d="M28 45c2.6 2 5.4 2 8 0" stroke="#365314" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )
    case 'ghost':
      return (
        <>
          <path
            d="M32 9c11 0 18 8 18 20v23l-6-5-6 5-6-5-6 5-6-5-6 5V29c0-12 7-20 18-20Z"
            fill="#F8FAFC"
          />
          <ellipse cx="24" cy="30" rx="3.2" ry="4.6" fill="#0F172A" />
          <ellipse cx="40" cy="30" rx="3.2" ry="4.6" fill="#0F172A" />
          <ellipse cx="21" cy="39" rx="3.4" ry="2" fill="#FDA4AF" />
          <ellipse cx="43" cy="39" rx="3.4" ry="2" fill="#FDA4AF" />
          <path d="M28 41c1.6 2.4 6.4 2.4 8 0" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )
    case 'panda':
      return (
        <>
          <circle cx="17" cy="18" r="9" fill="#0F172A" />
          <circle cx="47" cy="18" r="9" fill="#0F172A" />
          <circle cx="32" cy="34" r="21" fill="#F8FAFC" />
          <ellipse cx="23" cy="31" rx="7" ry="8.5" fill="#0F172A" transform="rotate(-18 23 31)" />
          <ellipse cx="41" cy="31" rx="7" ry="8.5" fill="#0F172A" transform="rotate(18 41 31)" />
          <circle cx="24" cy="30" r="2.2" fill="#FFF" />
          <circle cx="40" cy="30" r="2.2" fill="#FFF" />
          <ellipse cx="32" cy="40" rx="4" ry="3" fill="#0F172A" />
          <path d="M32 43v2.5M32 45.5c-2 2.4-5 1.8-6-.6M32 45.5c2 2.4 5 1.8 6-.6" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      )
    case 'frog':
      return (
        <>
          <circle cx="20" cy="22" r="9" fill="#22C55E" />
          <circle cx="44" cy="22" r="9" fill="#22C55E" />
          <circle cx="20" cy="22" r="5.5" fill="#F8FAFC" />
          <circle cx="44" cy="22" r="5.5" fill="#F8FAFC" />
          <circle cx="21" cy="23" r="2.6" fill="#0F172A" />
          <circle cx="43" cy="23" r="2.6" fill="#0F172A" />
          <path d="M17 33c0-8 6.7-13 15-13s15 5 15 13c0 10-7 16-15 16s-15-6-15-16Z" fill="#4ADE80" />
          <path d="M23 43c3 4 6 5.5 9 5.5s6-1.5 9-5.5" stroke="#14532D" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <circle cx="22" cy="38" r="2" fill="#FCA5A5" opacity=".8" />
          <circle cx="42" cy="38" r="2" fill="#FCA5A5" opacity=".8" />
        </>
      )
    case 'penguin':
      return (
        <>
          <ellipse cx="32" cy="34" rx="21" ry="23" fill="#1E293B" />
          <ellipse cx="32" cy="36" rx="15" ry="18" fill="#F8FAFC" />
          <circle cx="32" cy="23" r="13" fill="#1E293B" />
          <circle cx="26" cy="27" r="2.6" fill="#F8FAFC" />
          <circle cx="38" cy="27" r="2.6" fill="#F8FAFC" />
          <path d="M27 34h10l-5 7Z" fill="#FB923C" />
          <path d="M18 50c2-5 4-6 7-4M46 50c-2-5-4-6-7-4" stroke="#0EA5E9" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      )
    case 'ninja':
      return (
        <>
          <path d="M32 8c12 0 20 9 20 23v19c0 4-4 6-8 4l-6-4-6 4-6-4-6 4c-4 2-8 0-8-4V31c0-14 8-23 20-23Z" fill="#1E293B" />
          <path d="M12 29c4-3 9-4 14-4h12c5 0 10 1 14 4v12c-4-3-9-4-14-4H26c-5 0-10 1-14 4Z" fill="#F1F5F9" />
          <circle cx="25" cy="35" r="2.7" fill="#0F172A" />
          <circle cx="39" cy="35" r="2.7" fill="#0F172A" />
          <path d="M12 25c12-4 28-4 40 0" stroke="#F43F5E" strokeWidth="4" strokeLinecap="round" />
          <path d="M52 25l8-3-4 8Z" fill="#F43F5E" />
        </>
      )
    case 'octopus':
      return (
        <>
          <path d="M32 14c12 0 20 8 20 19 0 8-2 13-2 17 0 2-3 3-4 0l-2-6-2 8c0 2-3 2-4 0l-2-8-2 8c0 2-3 2-4 0l-2-8-2 6c-1 3-4 2-4 0 0-4-2-9-2-17 0-11 8-19 20-19Z" fill="#A78BFA" />
          <circle cx="25" cy="31" r="4.6" fill="#F8FAFC" />
          <circle cx="39" cy="31" r="4.6" fill="#F8FAFC" />
          <circle cx="26" cy="32" r="2.4" fill="#0F172A" />
          <circle cx="38" cy="32" r="2.4" fill="#0F172A" />
          <path d="M27 43c2 2.4 8 2.4 10 0" stroke="#4C1D95" strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="19" cy="39" r="2" fill="#DDD6FE" opacity=".7" />
          <circle cx="45" cy="39" r="2" fill="#DDD6FE" opacity=".7" />
        </>
      )
    case 'bee':
      return (
        <>
          <ellipse cx="18" cy="24" rx="8" ry="12" fill="#E0F2FE" opacity=".9" transform="rotate(-25 18 24)" />
          <ellipse cx="46" cy="24" rx="8" ry="12" fill="#E0F2FE" opacity=".9" transform="rotate(25 46 24)" />
          <path d="M25 15 21 7M39 15l4-8" stroke="#0F172A" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="20" cy="6" r="2.5" fill="#FBBF24" />
          <circle cx="44" cy="6" r="2.5" fill="#FBBF24" />
          <ellipse cx="32" cy="35" rx="20" ry="21" fill="#FBBF24" />
          <path d="M14 28h36M14 38h36M20 47h24" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
          <circle cx="26" cy="28" r="2.6" fill="#0F172A" />
          <circle cx="38" cy="28" r="2.6" fill="#0F172A" />
          <path d="M28 47c2 1.8 6 1.8 8 0" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      )
    case 'dino':
      return (
        <>
          <path d="M18 24 14 12l8 5 2-10 5 9 4-10 4 10 6-8 1 11Z" fill="#16A34A" />
          <path d="M32 18c12 0 20 8 20 20 0 12-8 18-20 18s-20-6-20-18c0-12 8-20 20-20Z" fill="#4ADE80" />
          <path d="M32 27c8 0 14 4 14 10 0 4-3 7-7 8H25c-4-1-7-4-7-8 0-6 6-10 14-10Z" fill="#DCFCE7" />
          <circle cx="25" cy="34" r="2.8" fill="#0F172A" />
          <circle cx="39" cy="34" r="2.8" fill="#0F172A" />
          <path d="M28 44h8l-4 3Z" fill="#166534" />
        </>
      )
  }
}

export function Avatar({
  id,
  color,
  size = 'md',
  className,
}: {
  id: AvatarId
  color: string
  size?: keyof typeof SIZES
  className?: string
}) {
  return (
    <div
      className={cn('relative shrink-0 overflow-hidden', SIZES[size], className)}
      style={{
        background: `radial-gradient(115% 115% at 28% 12%, ${color}66, ${color}22 52%, #F8FAFC 100%)`,
        boxShadow: `inset 0 0 0 2px ${color}99`,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="h-full w-full">
        <Art id={id} />
      </svg>
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/15 to-transparent" />
    </div>
  )
}

export function AvatarPicker({
  avatar,
  color,
  name,
  onAvatar,
  onColor,
  onName,
  compact = false,
}: {
  avatar: AvatarId
  color: string
  name: string
  onAvatar: (id: AvatarId) => void
  onColor: (hex: string) => void
  onName: (name: string) => void
  compact?: boolean
}) {
  return (
    <div>
      <label className="label" htmlFor="display-name">
        Display name
      </label>
      <input
        id="display-name"
        className="input"
        value={name}
        onChange={(event) => onName(event.target.value)}
        placeholder="What should we call you?"
        maxLength={18}
        autoComplete="nickname"
        spellCheck={false}
      />

      <div className="mt-4 flex items-center justify-between">
        <span className="label mb-0">Pick your face</span>
        <span className="text-[11px] font-semibold text-slate-500">{AVATAR_LABELS[avatar]}</span>
      </div>
      <div className={cn('mt-2 grid gap-2', compact ? 'grid-cols-6' : 'grid-cols-4 sm:grid-cols-6')}>
        {AVATARS.map((id) => {
          const active = id === avatar
          return (
            <button
              key={id}
              type="button"
              onClick={() => onAvatar(id)}
              aria-label={AVATAR_LABELS[id]}
              aria-pressed={active}
              className={cn(
                'group relative flex items-center justify-center rounded-2xl p-1 transition',
                active ? 'ring-2 ring-offset-2 ring-offset-ink' : 'opacity-80 hover:opacity-100',
              )}
              style={active ? { boxShadow: `0 0 0 2px ${color}` } : undefined}
            >
              <Avatar id={id} color={color} size="sm" className="w-full" />
            </button>
          )
        })}
      </div>

      <div className="mt-4">
        <span className="label">Your colour</span>
        <div className="flex flex-wrap gap-2.5">
          {COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onColor(hex)}
              aria-label={`Colour ${hex}`}
              aria-pressed={hex === color}
              className={cn(
                'h-9 w-9 rounded-full transition',
                hex === color ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 ring-offset-ink' : 'hover:scale-105',
              )}
              style={{ background: hex }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export function PlayerAvatar({
  player,
  size = 'sm',
  ring = false,
}: {
  player: Player
  size?: keyof typeof SIZES
  ring?: boolean
}) {
  return (
    <span className={cn('relative inline-flex shrink-0 rounded-[30%]', ring && 'ring-2 ring-slate-900/70 ring-offset-2 ring-offset-ink')}>
      <Avatar id={player.avatar} color={player.color} size={size} />
      {player.isBot ? (
        <span className="absolute -bottom-1 -right-1 rounded-full border border-white bg-sky-400 px-1 text-[8px] font-black uppercase tracking-wide text-slate-900">
          AI
        </span>
      ) : null}
    </span>
  )
}
