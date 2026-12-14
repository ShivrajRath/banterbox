import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { BookOpen, Crown, Eye, Sparkles } from 'lucide-react'
import type { GameId, PartyAction, PartyState } from '../types'
import { GAME_BY_ID, HOW_TO_PLAY } from '../games'
import { gameParticipants, isCoopGame, totalRounds } from '../games/engine'
import { cn } from '../lib/utils'
import { GameIcon } from './GameIcon'
import { PhaseBar } from './PhaseBar'
import { Timer } from './Timer'
import { PlayerAvatar } from './Avatar'

const STEPS: Record<GameId, string[]> = {
  trivia: ['Intro', 'Question', 'Scores'],
  draw: ['Intro', 'Draw', 'Scores'],
  emoji: ['Intro', 'Riddle', 'Scores'],
  gift: ['Intro', 'Gift', 'Guess', 'Reveal', 'Scores'],
  split: ['Setup', 'Pick', 'Reveal'],
  folded: ['Setup', 'Relay', 'Story'],
  mural: ['Setup', 'Pieces', 'Creature'],
  dossier: ['Intro', 'Facts', 'Match', 'Reveal'],
}

function activeStep(state: PartyState): number {
  if (state.phase === 'INTRO') return 0
  if (state.gameId === 'gift') {
    if (state.phase === 'INPUT') return state.gift?.choice === null ? 1 : 2
    return state.phase === 'REVEAL' ? 3 : 4
  }
  if (state.gameId === 'dossier') {
    if (state.phase === 'INPUT') return state.dossier?.stage === 'WRITE' ? 1 : 2
    return 3
  }
  if (state.phase === 'INPUT') return 1
  if (state.phase === 'REVEAL') return isCoopGame(state.gameId) || state.gameId === 'split' ? 2 : 1
  return 2
}

function phaseCopy(state: PartyState, amParticipant: boolean, selfId: string): string {
  const game = state.gameId
  if (state.phase === 'SCOREBOARD') {
    return state.round >= totalRounds(state)
      ? 'The game is over. Anyone can start a new game from the lobby.'
      : 'Scores are in. The next round starts automatically.'
  }
  if (game === 'dossier') {
    if (state.phase === 'INTRO') {
      return 'Read the rules below, then press Start the game. In a small room the host can add one ghost fact.'
    }
    if (state.phase === 'INPUT') {
      return state.dossier?.stage === 'WRITE'
        ? 'Write one true fact the room would not guess. It goes out with no name on it.'
        : 'Tap the teammate under each fact. Your own fact stays off your board.'
    }
    if (state.phase === 'REVEAL') {
      return 'One fact at a time: the room links first, then the truth drops.'
    }
  }
  if (game === 'split') {
    if (state.phase === 'INTRO') {
      return 'Pick a deck and a length, and add one room prompt if you like. Press Start the game when you are ready.'
    }
    if (state.phase === 'INPUT') {
      return amParticipant
        ? 'Pick one side. The room only sees how many players are in, not which side.'
        : 'You joined mid-round. Watch this one, then pick in the next round.'
    }
    return 'The split is out. Tap the other card to switch sides while the room talks.'
  }
  if (state.phase === 'INTRO') {
    if (game === 'folded') return 'Vote for a genre, then press Start the game. There is no clock here.'
    if (game === 'mural') return 'Vote for a creature, then press Start the game. Each player gets one piece of the picture.'
    return 'Read the rules below, then press Start the game. There is no clock here.'
  }
  if (state.phase === 'REVEAL') {
    if (game === 'trivia') return 'The right answer is out. Here is how the room voted.'
    if (game === 'draw') return 'The word is out. Take a look at the finished drawing.'
    if (game === 'emoji') return 'The answer is out. Here is what the room guessed.'
    if (game === 'folded') return 'The curtain is up. Read the whole tale, then give hearts to your favorite lines.'
    if (game === 'gift') return 'The gift is out. See who read the picker best.'
    if (game === 'mural') return 'Every piece is in place. Take a look at the creature the room built, then download it.'
    return 'The truth comes out. Take a look before the next round.'
  }
  if (game === 'folded') return 'One writer in each tale. They see only the line before theirs, and the clock sends the line for them.'
  if (game === 'mural') return 'Each player draws one piece of the picture. The whole picture sits next to a blank canvas, and the pieces join at the end.'
  if (game === 'gift' && state.gift) {
    if (!amParticipant) return 'You joined mid-round. Watch this one, then take a turn next round.'
    if (selfId === state.gift.giverId) {
      return state.gift.choice === null
        ? 'You pick a gift to keep. Choose in secret, and the room will try to read your choice.'
        : 'Your gift is locked. The room is guessing now. It stays secret until the reveal.'
    }
    return state.gift.choice === null
      ? `${state.players.find((player) => player.id === state.gift?.giverId)?.name ?? 'The picker'} is choosing a gift in secret. The six gifts are already on the table.`
      : `Pick the gift you think ${state.players.find((player) => player.id === state.gift?.giverId)?.name ?? 'the picker'} would keep. One guess only.`
  }
  if (!amParticipant) return 'You joined mid-round. Watch this one, then jump in next round.'
  if (game === 'trivia') return 'Pick one answer. Correct scores 10 points. The fastest correct answer scores 5 more.'
  if (game === 'draw' && state.draw) {
    const drawer = state.players.find((player) => player.id === state.draw?.drawerId)?.name ?? 'Someone'
    return selfId === state.draw.drawerId
      ? 'You are the drawer. Draw the word. The room types what they see.'
      : `${drawer} is drawing. Type what you see as fast as you can.`
  }
  if (game === 'emoji') return 'Read the emojis and type the answer. Correct scores 10 points, and the fastest gets 5 more.'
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
  const game = state.gameId ? GAME_BY_ID[state.gameId] : null
  const steps = state.gameId ? STEPS[state.gameId] : ['Intro', 'Play', 'Reveal', 'Scores']
  const active = activeStep(state)
  const amParticipant = useMemo(
    () => gameParticipants(state).includes(selfId),
    [state, selfId],
  )
  const total = totalRounds(state)
  const final = state.phase === 'SCOREBOARD' && state.round >= total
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
        <div className="p-3 sm:p-4">
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <GameIcon game={game} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-[9px] font-black uppercase tracking-[0.08em] text-slate-500 sm:text-[10px] sm:tracking-[0.18em]">
                  {game.name}
                </p>
                <h1 className="font-display text-lg font-black leading-tight tracking-tight text-slate-900 sm:text-3xl">
                  {game.coop ? (
                    'One shared session'
                  ) : (
                    <>
                      Round {Math.max(1, state.round)}{' '}
                      <span className="text-xs font-bold text-slate-500 sm:text-lg">of {total}</span>
                    </>
                  )}
                </h1>
                {game.coop ? (
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500 sm:text-[10px]">
                    No scores · the room makes one thing together
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {state.deadline !== null || state.phase !== 'INTRO' ? (
                <Timer
                  deadline={state.deadline}
                  phaseStartedAt={state.phaseStartedAt}
                  final={final || (state.deadline === null && state.phase !== 'INTRO')}
                />
              ) : null}
              <button
                type="button"
                className="btn-icon h-8 w-8 sm:h-9 sm:w-9"
                onClick={() => setRulesOpen(true)}
                aria-label="How to play"
              >
                <BookOpen className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3">
            <PhaseBar steps={steps} active={active} accent={game.accent} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">{phaseCopy(state, amParticipant, selfId)}</p>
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
                me ? 'border-slate-900/30 bg-slate-900/10' : 'border-slate-900/10 bg-slate-900/[0.04]',
              )}
              title={`${player.name}${player.isBot ? ' (demo bot)' : ''}`}
            >
              <PlayerAvatar player={player} size="xs" />
              <span className="max-w-[7rem] truncate text-xs font-bold text-slate-800">
                {player.name}
                {me ? <span className="ml-1 text-[9px] uppercase tracking-wide text-amber">you</span> : null}
              </span>
              {player.id === state.hostId ? <Crown className="h-3.5 w-3.5 shrink-0 text-amber" /> : null}
              {game.coop || game.noScores ? null : (
                <span className="font-display text-sm font-black tabular-nums text-slate-900">{player.score}</span>
              )}
            </div>
          )
        })}
        {isHost && state.phase !== 'INTRO' && !final && !(game.coop && state.phase === 'REVEAL') ? (
          <button
            type="button"
            className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-dashed border-slate-900/15 px-3 py-2 text-xs font-semibold text-slate-500 transition hover:border-slate-900/25 hover:text-slate-700"
            onClick={() => send({ type: 'skip' })}
          >
            <Sparkles className="h-3.5 w-3.5" /> Skip phase
          </button>
        ) : null}
      </div>

      {!amParticipant && state.phase !== 'SCOREBOARD' ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-sky-400/25 bg-sky-400/10 px-4 py-3 text-sm text-sky-800">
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
          className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setRulesOpen(false)}
        >
          <div className="card max-h-[85vh] w-full max-w-lg overflow-y-auto p-5 rise sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center gap-3">
              <GameIcon game={game} />
              <div>
                <p className="eyebrow">How to play</p>
                <h2 className="font-display text-2xl font-black text-slate-900">{game.name}</h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-700">{game.tagline}</p>
            <ul className="mt-4 space-y-3">
              {HOW_TO_PLAY[game.id].map((rule, index) => (
                <li key={rule} className="flex gap-3 text-sm leading-relaxed text-slate-700">
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-slate-900"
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

    </section>
  )
}
