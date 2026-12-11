import { useMemo, useState } from 'react'
import type { GameId, PartyState, Profile } from '../types'
import { GAMES, type GameMeta } from '../games'
import { THEMES, seasonalThemeFor, themeById, type ThemeId } from '../lib/themes'
import { cn } from '../lib/utils'
import { AvatarPicker, PlayerAvatar } from './Avatar'
import { ConfirmDialog } from './ConfirmDialog'
import { GameIcon } from './GameIcon'
import { useToast } from './Toast'
import {
  Activity,
  Bot,
  Clock,
  Copy,
  Crown,
  Pencil,
  Play,
  QrCode,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'

export function Lobby({
  state,
  selfId,
  isHost,
  peerCount,
  profile,
  onCopyInvite,
  onShowQR,
  onStartGame,
  onAddBots,
  onRemoveBots,
  onConfig,
  onUpdateProfile,
  onConnectionCheck,
  onSetTheme,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  peerCount: number
  profile: Profile
  onCopyInvite: () => void
  onShowQR: () => void
  onStartGame: (gameId: GameId) => void
  onAddBots: () => void
  onRemoveBots: () => void
  onConfig: (timerSeconds: number, rounds: number) => void
  onUpdateProfile: (profile: Profile) => void
  onConnectionCheck: () => void
  onSetTheme: (theme: ThemeId) => void
}) {
  const { notify } = useToast()
  const [pending, setPending] = useState<GameMeta | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [draft, setDraft] = useState<Profile>(profile)

  const players = useMemo(() => {
    return [...state.players].sort((a, b) => {
      if (a.id === state.hostId) return -1
      if (b.id === state.hostId) return 1
      return a.joinedAt - b.joinedAt
    })
  }, [state.players, state.hostId])
  const bots = state.players.filter((p) => p.isBot)
  const humans = state.players.length - bots.length
  const count = state.players.length
  const theme = themeById(state.theme ?? seasonalThemeFor(new Date()))

  const selectGame = (game: GameMeta) => {
    if (!isHost) {
      notify('Only the host can start a game.', 'info')
      return
    }
    if (count < game.minPlayers) {
      notify(`${game.name} needs at least ${game.minPlayers} players. Add the AI demo bots and try again.`, 'error')
      return
    }
    setPending(game)
  }

  const openEdit = () => {
    setDraft(profile)
    setEditOpen(true)
  }

  return (
    <div className="mt-4 space-y-4 pb-10">
      <section className="card relative overflow-hidden p-4 sm:p-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              'radial-gradient(30rem 18rem at 0% 0%, rgba(251,191,36,.13), transparent 60%), radial-gradient(22rem 18rem at 100% 100%, rgba(251,113,133,.12), transparent 60%)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -top-8 select-none text-[7rem] leading-none opacity-[0.07]"
        >
          {theme.emoji}
        </span>
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="eyebrow flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" /> Party room is open
            </p>
            <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
              <p className="font-display text-5xl font-black leading-none tracking-[0.16em] text-amber sm:text-6xl">
                {state.roomCode}
              </p>
              <span className="mb-1 text-sm font-semibold text-slate-400">share this code</span>
            </div>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-400">
              {humans === 1 ? 'You’re the first one here. ' : `${humans} humans and ${bots.length} bots are in. `}
              Send the link, or let people type the code on the landing screen.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-amber" onClick={onCopyInvite}>
                <Copy className="h-4 w-4" /> Copy invite link
              </button>
              <button type="button" className="btn-ghost" onClick={onShowQR}>
                <QrCode className="h-4 w-4" /> Show QR
              </button>
              <button type="button" className="btn-ghost" onClick={onConnectionCheck}>
                <Activity className="h-4 w-4" /> Connection check
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="chip px-2.5 py-1 text-[11px]">
                <span aria-hidden="true">{theme.emoji}</span> {theme.name} mood
              </span>
              <span className="text-[11px] text-slate-400">{theme.tagline}</span>
            </div>
            {isHost ? (
              <p className="mt-2 max-w-lg text-[11px] leading-relaxed text-slate-500">
                Players cannot join a game? Run the connection check. A TURN relay helps on strict office networks.
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-ink/40 px-4 py-3 lg:min-w-[16rem]">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">In the room</p>
              <p className="font-display text-2xl font-black text-white">{count}</p>
              <p className="text-[11px] text-slate-500">
                {peerCount} connected · max 12
              </p>
            </div>
            <div className="flex -space-x-3">
              {players.slice(0, 4).map((player) => (
                <span key={player.id} className="rounded-xl ring-2 ring-panel">
                  <PlayerAvatar player={player} size="sm" />
                </span>
              ))}
              {players.length > 4 ? (
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-panel2 text-xs font-black text-slate-300 ring-2 ring-panel">
                  +{players.length - 4}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <section>
            <div className="mb-3 flex flex-col items-start gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
              <div>
                <p className="eyebrow">The line-up</p>
                <h2 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">Pick a game</h2>
              </div>
              <p className="max-w-[15rem] text-left text-[11px] leading-relaxed text-slate-500 sm:text-right">
                {isHost ? 'You’re the host. Tap a game to start it for everyone.' : 'The host starts the game for the room.'}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {GAMES.map((game, index) => {
                const short = count < game.minPlayers
                const last = index === GAMES.length - 1
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => selectGame(game)}
                    className={cn(
                      'group relative flex min-h-[10.5rem] flex-col rounded-3xl border p-4 text-left transition duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 sm:p-5',
                      last && 'sm:col-span-2',
                    )}
                    style={{
                      borderColor: `${game.accent}33`,
                      background: `linear-gradient(135deg, ${game.accent}14, rgba(30,41,59,.7) 45%, rgba(15,23,42,.5))`,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <GameIcon game={game} size="lg" />
                      <span className="flex items-center gap-1 rounded-full border border-white/10 bg-ink/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-300 transition group-hover:border-white/25">
                        {isHost ? (
                          <>
                            <Play className="h-3 w-3" style={{ color: game.accent }} /> Start
                          </>
                        ) : (
                          'Host starts'
                        )}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-xl font-black tracking-tight text-white">{game.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">{game.rules}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                      <span className="chip px-2 py-0.5 text-[10px]">
                        <Users className="h-3 w-3" /> {game.players}
                      </span>
                      <span className="chip px-2 py-0.5 text-[10px]">
                        <Clock className="h-3 w-3" /> {state.rounds} rounds · {game.minutes}
                      </span>
                      <span
                        className={cn(
                          'ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold',
                          short ? 'bg-coral/15 text-coral' : 'bg-mint/10 text-mint',
                        )}
                      >
                        {short ? `Needs ${game.minPlayers}+` : 'Ready'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              {
                icon: Share2,
                title: 'Share the code',
                body: 'A link or a four-letter code. That is the whole onboarding.',
                color: '#FB7185',
              },
              {
                icon: Play,
                title: 'Pick a game',
                body: 'Hosts start the round. The serverless P2P room keeps everyone in sync.',
                color: '#FBBF24',
              },
              {
                icon: Sparkles,
                title: 'Add demo bots',
                body: 'No teammates around? Three AI players will fill the room instantly.',
                color: '#34D399',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                <item.icon className="h-4 w-4" style={{ color: item.color }} />
                <p className="mt-2 text-xs font-bold text-slate-200">{item.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.body}</p>
              </div>
            ))}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-black text-white">In the room</h2>
              <span className="chip px-2 py-0.5 text-[10px]">{count}/12</span>
            </div>
            <ul className="mt-3 space-y-1">
              {players.map((player) => {
                const me = player.id === selfId
                return (
                  <li
                    key={player.id}
                    className={cn(
                      'flex items-center gap-2.5 rounded-2xl px-2 py-2',
                      me ? 'bg-white/[0.06]' : '',
                    )}
                  >
                    <PlayerAvatar player={player} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-100">{player.name}</p>
                      <div className="flex flex-wrap items-center gap-1 text-[9px] font-black uppercase tracking-wide">
                        {player.id === state.hostId ? (
                          <span className="inline-flex items-center gap-0.5 text-amber">
                            <Crown className="h-3 w-3" /> host
                          </span>
                        ) : null}
                        {player.isBot ? <span className="text-sky-300">demo bot</span> : null}
                        {me ? <span className="text-slate-400">you</span> : null}
                      </div>
                    </div>
                    {me ? (
                      <button
                        type="button"
                        onClick={openEdit}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-white"
                        aria-label="Edit your name and avatar"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>

            <div className="mt-3 border-t border-white/5 pt-3">
              {isHost ? (
                bots.length ? (
                  <button type="button" className="btn-ghost w-full py-2 text-xs" onClick={onRemoveBots}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove demo bots
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-mint w-full py-2 text-xs"
                    onClick={onAddBots}
                    disabled={count > 9}
                  >
                    <Bot className="h-4 w-4" /> Fill with 3 AI demo bots
                  </button>
                )
              ) : (
                <p className="text-center text-[11px] leading-relaxed text-slate-500">
                  The host can add demo bots if the room needs a crowd.
                </p>
              )}
              {isHost && bots.length ? (
                <p className="mt-2 text-center text-[10px] text-slate-500">
                  Bots submit answers and vote automatically.
                </p>
              ) : null}
            </div>
          </section>

          <section className="card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-black text-white">Room settings</h2>
              <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            </div>
            <div className="mt-3 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="label mb-0">Theme</span>
                  <span className="text-[11px] font-bold text-amber">
                    {theme.emoji} {theme.name}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1 rounded-2xl border border-white/10 bg-ink/50 p-1">
                  {THEMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onSetTheme(item.id)}
                      aria-pressed={item.id === theme.id}
                      title={item.tagline}
                      className={cn(
                        'rounded-xl px-1 py-2 text-[10px] font-bold transition',
                        item.id === theme.id ? 'bg-amber text-ink' : 'text-slate-400 hover:text-white',
                        !isHost && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      <span className="block text-base leading-none" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <span className="mt-1 block truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                  {isHost
                    ? 'Seasonal by default. Pick any mood for the room.'
                    : 'The host sets the room mood for everyone.'}
                </p>
              </div>
              <div>
                <span className="label">Phase timer</span>
                <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-ink/50 p-1">
                  {[45, 60, 90].map((value) => (
                    <button
                      key={value}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onConfig(value, state.rounds)}
                      className={cn(
                        'rounded-xl py-2 text-xs font-bold transition',
                        state.timerSeconds === value ? 'bg-amber text-ink' : 'text-slate-400 hover:text-white',
                        !isHost && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      {value}s
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="label">Rounds</span>
                <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-ink/50 p-1">
                  {[3, 5, 7].map((value) => (
                    <button
                      key={value}
                      type="button"
                      disabled={!isHost}
                      onClick={() => onConfig(state.timerSeconds, value)}
                      className={cn(
                        'rounded-xl py-2 text-xs font-bold transition',
                        state.rounds === value ? 'bg-amber text-ink' : 'text-slate-400 hover:text-white',
                        !isHost && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                {isHost
                  ? 'Timers apply to answer and vote phases. Intro and reveal use short fixed timers.'
                  : 'The host sets the pace. Ask them to change the timer or round count.'}
              </p>
            </div>
          </section>

          <section className="card p-4">
            <h2 className="font-display text-lg font-black text-white">Room feed</h2>
            <ul className="mt-3 space-y-2">
              {state.log.slice(0, 4).map((entry) => (
                <li key={entry.id} className="flex gap-2 text-[11px] leading-relaxed text-slate-400">
                  <span
                    className={cn(
                      'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                      entry.tone === 'good' && 'bg-mint',
                      entry.tone === 'note' && 'bg-amber',
                      entry.tone === 'info' && 'bg-slate-500',
                    )}
                  />
                  {entry.text}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        tone="primary"
        title={pending ? `Start ${pending.name}?` : 'Start game?'}
        confirmLabel="Start the game"
        cancelLabel="Not yet"
        body={
          pending ? (
            <div>
              <p className="leading-relaxed text-slate-300">{pending.tagline}</p>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Players</p>
                  <p className="mt-0.5 font-bold text-white">{count}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Length</p>
                  <p className="mt-0.5 font-bold text-white">
                    {state.rounds} rounds · {state.timerSeconds}s
                  </p>
                </div>
              </div>
              {bots.length ? (
                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-sky-300">
                  <Bot className="h-3.5 w-3.5" /> {bots.length} demo bots will play along.
                </p>
              ) : null}
            </div>
          ) : null
        }
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return
          const game = pending
          setPending(null)
          onStartGame(game.id)
        }}
      />

      {editOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/80 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditOpen(false)}
        >
          <div className="card max-h-[90vh] w-full max-w-md overflow-y-auto p-5 rise" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <p className="eyebrow">Your player card</p>
                <h2 className="font-display text-2xl font-black text-white">Change your look</h2>
              </div>
              <button type="button" className="text-sm font-bold text-slate-400 hover:text-white" onClick={() => setEditOpen(false)}>
                Close
              </button>
            </div>
            <div className="mt-4">
              <AvatarPicker
                avatar={draft.avatar}
                color={draft.color}
                name={draft.name}
                onAvatar={(avatar) => setDraft({ ...draft, avatar })}
                onColor={(color) => setDraft({ ...draft, color })}
                onName={(name) => setDraft({ ...draft, name })}
              />
            </div>
            <button
              type="button"
              className="btn-primary mt-5 w-full"
              disabled={draft.name.trim().length < 2}
              onClick={() => {
                onUpdateProfile({ ...draft, name: draft.name.trim() })
                setEditOpen(false)
                notify('Player card updated.', 'success')
              }}
            >
              Save changes
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
