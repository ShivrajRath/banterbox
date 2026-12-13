import { useEffect, useMemo } from 'react'
import { ArrowRight, Crown, DoorOpen, Medal, Trophy } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { cn } from '../lib/utils'
import { celebrate } from '../lib/confetti'
import { GAME_BY_ID } from '../games'
import { DRAW_WORDS, EMOJI_RIDDLES } from '../games/decks'
import { GIFTS } from '../games/giftDecks'
import { totalRounds } from '../games/engine'
import { PlayerAvatar } from './Avatar'

const PODIUM_HEIGHTS = ['h-28 sm:h-36', 'h-20 sm:h-[6.5rem]', 'h-16 sm:h-20']
const PODIUM_COLORS = ['#FBBF24', '#CBD5E1', '#FB923C']

export function Scoreboard({
  state,
  isHost,
  send,
  onLeaveRoom,
}: {
  state: PartyState
  isHost: boolean
  send: (action: PartyAction) => void
  onLeaveRoom: () => void
}) {
  const total = totalRounds(state)
  const final = state.round >= total
  const game = state.gameId ? GAME_BY_ID[state.gameId] : null
  const ranked = useMemo(() => {
    return [...state.players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt)
  }, [state.players])
  const podium = ranked.slice(0, 3)
  const rest = ranked.slice(3)
  const winner = ranked[0]
  const giftAnswer =
    state.gift && state.gift.choice !== null ? GIFTS[state.gift.optionIds[state.gift.choice]] : undefined
  const roundAnswer = state.trivia
    ? { label: 'The answer was', value: state.trivia.choices[state.trivia.answer] }
    : state.draw
      ? { label: 'The word was', value: DRAW_WORDS[state.draw.wordIndex]?.word }
      : state.emoji
        ? { label: 'The answer was', value: EMOJI_RIDDLES[state.emoji.riddleIndex]?.answer }
        : giftAnswer
          ? { label: 'The gift was', value: `${giftAnswer.emoji} ${giftAnswer.name}` }
          : null

  useEffect(() => {
    if (final) celebrate()
  }, [final])

  return (
    <div className="mx-auto mt-4 w-full max-w-4xl pb-8">
      <div className="text-center">
        <p className="eyebrow">{final ? 'Game over' : `Round ${state.round} of ${total}`}</p>
        <h2 className="mt-1 font-display text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">
          {final ? 'Final standings' : 'Scoreboard'}
        </h2>
        {game ? <p className="mt-1 text-sm text-slate-600">{game.name}</p> : null}
        {roundAnswer?.value ? (
          <p className="mt-2 text-sm text-slate-700">
            {roundAnswer.label} <strong className="font-bold text-slate-900">{roundAnswer.value}</strong>.
          </p>
        ) : null}
      </div>

      {podium.length ? (
        <div className="mt-7 flex items-end justify-center gap-2 px-1 sm:gap-4">
          {[podium[1], podium[0], podium[2]].map((player, column) => {
            if (!player) return <div key={`empty-${column}`} className="w-1/3" />
            const place = column === 0 ? 2 : column === 1 ? 1 : 3
            const first = place === 1
            return (
              <div key={player.id} className="flex w-1/3 max-w-[11rem] flex-col items-center">
                <div className="relative mb-2">
                  <PlayerAvatar player={player} size={first ? 'lg' : 'md'} ring={first} />
                  {first ? (
                    <Crown className="absolute -top-6 left-1/2 h-6 w-6 -translate-x-1/2 fill-amber text-amber" />
                  ) : null}
                </div>
                <p className="max-w-full truncate text-center text-xs font-bold text-slate-900 sm:text-sm">{player.name}</p>
                <p className={cn('font-display text-2xl font-black', first ? 'text-amber' : 'text-slate-800')}>
                  {player.score}
                  <span className="ml-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    points
                  </span>
                </p>
                <div
                  className={cn(
                    'mt-2 flex w-full items-start justify-center rounded-t-2xl border border-b-0 pt-2 text-xs font-black',
                    PODIUM_HEIGHTS[place - 1],
                  )}
                  style={{
                    borderColor: `${PODIUM_COLORS[place - 1]}55`,
                    background: `linear-gradient(180deg, ${PODIUM_COLORS[place - 1]}26, rgba(255,255,255,0))`,
                  }}
                >
                  <span style={{ color: PODIUM_COLORS[place - 1] }}>#{place}</span>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}

      {rest.length ? (
        <div className="card mt-4 divide-y divide-slate-900/5 overflow-hidden">
          {rest.map((player, index) => (
            <div key={player.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-5 text-center text-xs font-black text-slate-500">{index + 4}</span>
              <PlayerAvatar player={player} size="xs" />
              <span className="flex-1 truncate text-sm font-semibold text-slate-800">{player.name}</span>
              <span className="font-display text-lg font-black text-slate-900">{player.score}</span>
            </div>
          ))}
        </div>
      ) : null}

      {winner ? (
        <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm text-slate-600">
          {final ? <Trophy className="h-4 w-4 text-amber" /> : <Medal className="h-4 w-4 text-amber" />}
          <span>
            <strong className="text-slate-900">{winner.name}</strong> leads with {winner.score} points.
          </span>
        </p>
      ) : null}

      <div className="mt-7 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
        {isHost ? (
          <>
            {!final ? (
              <button type="button" className="btn-amber w-full sm:w-auto" onClick={() => send({ type: 'nextRound' })}>
                <ArrowRight className="h-4 w-4" /> Start next round now
              </button>
            ) : null}
            <button type="button" className="btn-ghost w-full sm:w-auto" onClick={() => send({ type: 'lobby' })}>
              <DoorOpen className="h-4 w-4" /> Back to lobby
            </button>
          </>
        ) : (
          <p className="text-sm text-slate-600">
            {final ? 'Anyone can start a new game from the lobby.' : 'The next round starts automatically.'}
          </p>
        )}
        {!isHost ? (
          <button type="button" className="btn-ghost w-full sm:w-auto" onClick={onLeaveRoom}>
            Leave room
          </button>
        ) : null}
      </div>

    </div>
  )
}
