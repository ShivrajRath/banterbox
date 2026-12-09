import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { BookOpen, Crown, DoorOpen, Eye, Sparkles } from 'lucide-react'
import type { GameId, PartyAction, PartyState } from '../types'
import { GAME_BY_ID } from '../games'
import { gameParticipants } from '../games/engine'
import { cn } from '../lib/utils'
import { GameIcon } from './GameIcon'
import { PhaseBar } from './PhaseBar'
import { Timer } from './Timer'
import { ConfirmDialog } from './ConfirmDialog'
import { PlayerAvatar } from './Avatar'

const STEPS: Record<GameId, string[]> = {
  spectrum: ['Intro', 'Clue', 'Lock in', 'Reveal', 'Scores'],
  pitch: ['Intro', 'Pitch', 'Badges', 'Reveal', 'Scores'],
  alibi: ['Intro', 'Alibi', 'Vote', 'Reveal', 'Scores'],
  telephone: ['Intro', 'Phrase', 'Emoji', 'Decode', 'Reveal', 'Scores'],
  auction: ['Intro', 'Bets', 'Reveal', 'Scores'],
}

const RULES: Record<GameId, string[]> = {
  spectrum: [
    'One clue giver sees a secret target on a 0–100 spectrum.',
    'They give a one-line clue. Everyone else slides to the target and locks in.',
    'Within ±5: 4 points. Within ±12: 2 points. Guesses within 3 of each other earn a +1 Twin Mind bonus.',
    'The clue giver earns +1 for every bullseye, up to +4.',
  ],
  pitch: [
    'Each player gets two random product-and-constraint briefs.',
    'Pick one and write a one-sentence startup pitch before the timer ends.',
    'Pitches are anonymous. Award Most Fundable, Most Unhinged, and Secretly Useful to three different pitches.',
    'Every badge is worth 2 points. The authors are revealed with the tally.',
  ],
  alibi: [
    'Survivors see a secret three-word passphrase. The impostor does not.',
    'Write a one-sentence alibi. Survivors should weave the passphrase into theirs.',
    'Read your alibi aloud, discuss, then vote for a suspect. Do not vote for yourself.',
    'A caught impostor gives each correct voter +3. An impostor who evades scores +6, and correct voters still get +1.',
  ],
  telephone: [
    'Step 1: write a funny, specific phrase.',
    'Step 2: translate someone else’s phrase into 4–6 emojis only.',
    'Step 3: decode a third player’s emoji string into an English guess.',
    'The reveal shows every chain. Star your favourite. Every star gives each member of that chain +1.',
  ],
  auction: [
    'Everyone starts with 100 tokens.',
    'Each round, secretly choose AGREE or DISAGREE on the hot take.',
    'Predict what percentage of the room will agree, then bet 10, 25, or 50 tokens.',
    'Within ±5% of the real number doubles your bet. An exact hit triples it. A miss loses the stake.',
    'Under 10 tokens at the start of a round? The house tops you back up to 10.',
  ],
}

function activeStep(state: PartyState): number {
  const phase = state.phase
  if (phase === 'INTRO') return 0
  if (state.gameId === 'telephone') {
    if (phase === 'INPUT') return state.telephone?.step === 2 ? 2 : 1
    if (phase === 'GUESS') return 3
    if (phase === 'REVEAL') return 4
    return 5
  }
  if (state.gameId === 'auction') {
    if (phase === 'INPUT') return 1
    if (phase === 'REVEAL') return 2
    return 3
  }
  if (phase === 'INPUT') return 1
  if (phase === 'VOTE') return 2
  if (phase === 'REVEAL') return 3
  return 4
}

function phaseCopy(state: PartyState, amParticipant: boolean): string {
  const game = state.gameId
  if (state.phase === 'SCOREBOARD') return 'Scores are in. The host starts the next round.'
  if (state.phase === 'INTRO') {
    if (game === 'alibi') return 'Read your private role. The host starts when everyone is ready.'
    if (game === 'telephone') return 'Three steps. One whisper chain. Absolutely no quality control.'
    return 'Read the brief. The host starts the round, or the timer starts it automatically.'
  }
  if (state.phase === 'REVEAL') return 'The truth comes out. Take a look before the next round.'
  if (!amParticipant) return 'You joined mid-round. Watch this one, then jump in next round.'
  if (game === 'spectrum') {
    if (state.phase === 'INPUT') return 'Clue giver: land the room on your secret spot. Everyone else: stand by.'
    return 'Slide to your best guess, then lock it in.'
  }
  if (game === 'pitch') {
    if (state.phase === 'INPUT') return 'Pick a brief, write one sentence, and make it sound expensive.'
    return 'Award all three badges to different pitches. No author names yet.'
  }
  if (game === 'alibi') {
    if (state.phase === 'INPUT') return 'Write a one-sentence alibi. Survivors: hide the passphrase in plain sight.'
    return 'Talk it out. When you are ready, vote for one suspect.'
  }
  if (game === 'telephone') {
    if (state.telephone?.step === 1) return 'Write a phrase that is specific enough to survive three translations.'
    if (state.telephone?.step === 2) return 'Translate the phrase into 4–6 emojis. Strip every word.'
    return 'Decode the emojis into your best English guess.'
  }
  if (game === 'auction') return 'Pick a side, predict the room, and place a secret bet.'
  return ''
}

export function GameShell({
  state,
  selfId,
  isHost,
  send,
  children,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
  children: ReactNode
}) {
  const [rulesOpen, setRulesOpen] = useState(false)
  const [endOpen, setEndOpen] = useState(false)
  const game = state.gameId ? GAME_BY_ID[state.gameId] : null
  const steps = state.gameId ? STEPS[state.gameId] : ['Intro', 'Play', 'Reveal', 'Scores']
  const active = activeStep(state)
  const amParticipant = useMemo(
    () => gameParticipants(state).includes(selfId),
    [state, selfId],
  )
  const final = state.phase === 'SCOREBOARD' && state.round >= state.rounds
  const sortedPlayers = useMemo(
    () => [...state.players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt),
    [state.players],
  )

  // A new phase starts a new task. Bring the game header back into view on small screens.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [state.phase, state.round])

  if (!game) return null

  return (
    <section className="mt-4">
      <div className="card overflow-hidden">
        <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${game.accent}, ${game.accent}22)` }} />
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <GameIcon game={game} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-[9px] font-black uppercase tracking-[0.08em] text-slate-500 sm:text-[10px] sm:tracking-[0.18em]">
                  {game.name}
                </p>
                <h1 className="font-display text-lg font-black leading-tight tracking-tight text-white sm:text-3xl">
                  Round {Math.max(1, state.round)}{' '}
                  <span className="text-xs font-bold text-slate-500 sm:text-lg">of {state.rounds}</span>
                </h1>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Timer deadline={state.deadline} phaseStartedAt={state.phaseStartedAt} final={final || state.phase === 'SCOREBOARD' && state.deadline === null} />
              <button
                type="button"
                className="btn-icon h-8 w-8 sm:h-9 sm:w-9"
                onClick={() => setRulesOpen(true)}
                aria-label="How to play"
              >
                <BookOpen className="h-4 w-4" />
              </button>
              {isHost ? (
                <button
                  type="button"
                  className="btn-icon h-8 w-8 text-coral sm:h-9 sm:w-9"
                  onClick={() => setEndOpen(true)}
                  aria-label="End game"
                >
                  <DoorOpen className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4">
            <PhaseBar steps={steps} active={active} accent={game.accent} />
          </div>
          <p className="mt-3 min-h-[2.5rem] text-sm leading-relaxed text-slate-400">{phaseCopy(state, amParticipant)}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {sortedPlayers.map((player) => {
          const me = player.id === selfId
          return (
            <div
              key={player.id}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-2xl border px-2.5 py-1.5',
                me ? 'border-white/30 bg-white/10' : 'border-white/10 bg-white/[0.04]',
              )}
              title={`${player.name}${player.isBot ? ' (demo bot)' : ''}`}
            >
              <PlayerAvatar player={player} size="xs" />
              <span className="max-w-[7rem] truncate text-xs font-bold text-slate-200">
                {player.name}
                {me ? <span className="ml-1 text-[9px] uppercase tracking-wide text-amber">you</span> : null}
              </span>
              {player.id === state.hostId ? <Crown className="h-3.5 w-3.5 shrink-0 text-amber" /> : null}
              <span className="font-display text-sm font-black tabular-nums text-white">{player.score}</span>
            </div>
          )
        })}
        {isHost && !final ? (
          <button
            type="button"
            className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-dashed border-white/15 px-3 py-2 text-xs font-semibold text-slate-500 transition hover:border-white/25 hover:text-slate-300"
            onClick={() => send({ type: 'skip' })}
          >
            <Sparkles className="h-3.5 w-3.5" /> Skip phase
          </button>
        ) : null}
      </div>

      {!amParticipant && state.phase !== 'SCOREBOARD' ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-sky-400/25 bg-sky-400/10 px-4 py-3 text-sm text-sky-100">
          <Eye className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            You’re watching this round. The host added you after the round began, so you’ll join the next one
            automatically.
          </p>
        </div>
      ) : null}

      <div className="mt-3">{children}</div>

      {rulesOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/80 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setRulesOpen(false)}
        >
          <div className="card max-h-[85vh] w-full max-w-lg overflow-y-auto p-5 rise sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center gap-3">
              <GameIcon game={game} />
              <div>
                <p className="eyebrow">How to play</p>
                <h2 className="font-display text-2xl font-black text-white">{game.name}</h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">{game.tagline}</p>
            <ul className="mt-4 space-y-3">
              {RULES[game.id].map((rule, index) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-ink"
                    style={{ background: game.accent }}
                  >
                    {index + 1}
                  </span>
                  {rule}
                </li>
              ))}
            </ul>
            <button type="button" className="btn-ghost mt-6 w-full" onClick={() => setRulesOpen(false)}>
              Got it
            </button>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={endOpen}
        title="End this game?"
        body="The round stops for everyone and the room returns to the lobby. Scores for this game are cleared."
        confirmLabel="End game"
        onCancel={() => setEndOpen(false)}
        onConfirm={() => {
          setEndOpen(false)
          send({ type: 'lobby' })
        }}
      />
    </section>
  )
}
