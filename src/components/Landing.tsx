import { useEffect, useMemo, useState } from 'react'
import { Activity, ArrowRight, Bot, Hash, Sparkles, Users, WifiOff, Zap } from 'lucide-react'
import type { Profile } from '../types'
import { GAMES } from '../games'
import type { Theme } from '../lib/themes'
import { cn, isCodeValid, normalizeCode } from '../lib/utils'
import { AvatarPicker } from './Avatar'
import { GameIcon } from './GameIcon'
import { Logo } from './Logo'
import { SoundToggle } from './SoundToggle'

export function Landing({
  profile,
  onChangeProfile,
  onCreate,
  onJoin,
  invite,
  error,
  muted,
  onToggleMute,
  onConnectionCheck,
  theme,
}: {
  profile: Profile
  onChangeProfile: (profile: Profile) => void
  onCreate: () => Promise<void>
  onJoin: (code: string, secret: string) => Promise<void>
  invite: { code: string; secret: string }
  error: string | null
  muted: boolean
  onToggleMute: () => void
  onConnectionCheck: () => void
  theme: Theme
}) {
  const [mode, setMode] = useState<'create' | 'join'>(invite.code ? 'join' : 'create')
  const [code, setCode] = useState(invite.code)
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const nameOk = profile.name.trim().length >= 2
  const canWebRTC = useMemo(() => typeof window !== 'undefined' && typeof RTCPeerConnection !== 'undefined', [])
  const codeOk = isCodeValid(code)

  useEffect(() => {
    if (invite.code) {
      setCode(invite.code)
      setMode('join')
    }
  }, [invite.code])

  const submit = async () => {
    setLocalError(null)
    if (!nameOk) {
      setLocalError('Add a display name with at least 2 characters.')
      return
    }
    if (mode === 'join' && !codeOk) {
      setLocalError('Enter the 4-character room code.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'create') await onCreate()
      else await onJoin(code, invite.code === code ? invite.secret : '')
    } catch {
      setLocalError('Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="pointer-events-none absolute -left-32 top-10 h-72 w-72 rounded-full bg-indigo-300/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 top-40 h-64 w-64 rounded-full bg-coral/20 blur-3xl" />

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-mint/25 bg-mint/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-mint sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" /> No servers
          </span>
          <SoundToggle muted={muted} onToggle={onToggleMute} />
        </div>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-4 pb-12 sm:px-6 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:pb-20">
        <section className="relative max-w-2xl">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -top-10 hidden select-none text-8xl opacity-[0.07] lg:block"
          >
            {theme.emoji}
          </span>
          <p className="eyebrow flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5" /> Remote-team party games
          </p>
          <h1 className="mt-3 font-display text-[2.65rem] font-black leading-[0.95] tracking-tight text-slate-900 sm:text-6xl lg:text-7xl">
            Your team,
            <br />
            but{' '}
            <span className="relative whitespace-nowrap text-amber">
              funnier.
              <svg
                className="absolute -bottom-2 left-0 h-3 w-full text-coral"
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M2 9c40-7 90-8 196-3" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" />
              </svg>
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-balance text-base leading-relaxed text-slate-700 sm:text-lg">
            Eight quick team games. Four with a scoreboard, three where the room makes one thing together, and one
            where the room picks sides. One room code, no accounts, no downloads, no backend.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <span className="chip">
              <Zap className="h-3.5 w-3.5 text-amber" /> Instant rooms
            </span>
            <span className="chip">
              <Users className="h-3.5 w-3.5 text-mint" /> 2–12 players
            </span>
            <span className="chip">
              <Bot className="h-3.5 w-3.5 text-sky-600" /> AI demo bots
            </span>
            <span className="chip">
              <Hash className="h-3.5 w-3.5 text-coral" /> 4-letter codes
            </span>
            <span className="chip">
              <span aria-hidden="true">{theme.emoji}</span> {theme.name} mood
            </span>
          </div>

          {!canWebRTC ? (
            <div className="mt-5 flex items-start gap-2 rounded-2xl border border-coral/30 bg-coral/10 p-3 text-sm text-rose-700">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-coral" />
              This browser does not support WebRTC. Try the latest Chrome, Edge, Firefox or Safari.
            </div>
          ) : null}

          <div className="mt-7 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {GAMES.map((game) => (
              <div
                key={game.id}
                className="flex items-center gap-3 rounded-2xl border bg-slate-900/[0.035] p-2.5 transition hover:bg-slate-900/[0.06]"
                style={{ borderColor: `${game.accent}40` }}
              >
                <GameIcon game={game} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold leading-tight text-slate-800">{game.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600">{game.tagline}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 hidden items-center gap-3 text-sm text-slate-600 lg:flex">
            <div className="flex -space-x-2">
              <span className="h-8 w-8 rounded-xl bg-coral/80" />
              <span className="h-8 w-8 rounded-xl bg-amber/80" />
              <span className="h-8 w-8 rounded-xl bg-mint/80" />
              <span className="h-8 w-8 rounded-xl bg-sky-400/80" />
            </div>
            <p>
              Solo? Create a room and press <strong className="text-slate-800">Fill with AI demo bots</strong>.
            </p>
          </div>
        </section>

        <section className="relative">
          <div className="card relative overflow-hidden p-5 sm:p-7">
            <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-coral/10 blur-2xl" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">{mode === 'create' ? 'Start a party' : 'Join a party'}</p>
                  <h2 className="mt-0.5 font-display text-2xl font-black text-slate-900">
                    {mode === 'create' ? 'Grab a room' : 'Enter the room'}
                  </h2>
                </div>
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-900/5 text-amber">
                  {mode === 'create' ? <Sparkles className="h-5 w-5" /> : <ArrowRight className="h-5 w-5" />}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-slate-900/10 bg-ink/50 p-1">
                <button
                  type="button"
                  onClick={() => setMode('create')}
                  className={cn(
                    'rounded-xl px-3 py-2 text-sm font-bold transition',
                    mode === 'create' ? 'bg-coral text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setMode('join')}
                  className={cn(
                    'rounded-xl px-3 py-2 text-sm font-bold transition',
                    mode === 'join' ? 'bg-coral text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  Join with code
                </button>
              </div>

              {invite.code ? (
                <div className="mt-4 flex items-center gap-2 rounded-2xl border border-amber/30 bg-amber/10 px-3 py-2.5 text-sm text-amber">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>
                    Invite detected. Room <strong className="font-black tracking-widest">{invite.code}</strong> is
                    ready for you.
                  </span>
                </div>
              ) : null}

              <div className="mt-4">
                <AvatarPicker
                  avatar={profile.avatar}
                  color={profile.color}
                  name={profile.name}
                  onAvatar={(avatar) => onChangeProfile({ ...profile, avatar })}
                  onColor={(color) => onChangeProfile({ ...profile, color })}
                  onName={(name) => onChangeProfile({ ...profile, name })}
                />
              </div>

              {mode === 'join' ? (
                <div className="mt-5">
                  <label className="label" htmlFor="room-code">
                    Room code
                  </label>
                  <input
                    id="room-code"
                    className="input text-center font-display text-3xl font-black uppercase tracking-[0.45em] placeholder:text-slate-500"
                    value={code}
                    onChange={(event) => setCode(normalizeCode(event.target.value))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void submit()
                    }}
                    placeholder="ABCD"
                    maxLength={4}
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="text"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Got an invite link? It fills this in for you. The link also carries the room key.
                  </p>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3">
                  <p className="text-xs leading-relaxed text-slate-600">
                    You’ll get a 4-letter code and a QR code. Share the link and everyone lands straight in the room.
                    No sign-ups, ever.
                  </p>
                </div>
              )}

              {localError || error ? (
                <p className="mt-4 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-rose-700" role="alert">
                  {localError || error}
                </p>
              ) : null}

              <button
                type="button"
                className={cn('mt-5 w-full', mode === 'create' ? 'btn-primary' : 'btn-amber')}
                onClick={() => void submit()}
                disabled={busy || !canWebRTC || !nameOk || (mode === 'join' && !codeOk)}
              >
                {busy ? 'Opening the room…' : mode === 'create' ? 'Create Party Room' : 'Join Room'}
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">
                Direct browser-to-browser play. Your name is saved on this device only.
              </p>
              <button
                type="button"
                onClick={onConnectionCheck}
                className="mt-2 flex w-full items-center justify-center gap-1.5 text-[11px] font-bold text-amber underline-offset-2 hover:underline"
              >
                <Activity className="h-3.5 w-3.5" />
                Connection check and TURN relay
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-900/5 px-4 py-4 text-center text-[11px] text-slate-500">
        Banterbox runs entirely in your browser. Nothing to install, nothing to sign up for.
      </footer>
    </div>
  )
}
