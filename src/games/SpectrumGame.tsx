import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Crosshair, Lock, Quote, Send, Sparkles, Target, Users } from 'lucide-react'
import type { PartyAction, PartyState, Player, SpectrumPair } from '../types'
import { SPECTRUM_PAIRS } from './decks'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { GameCard, IntroActions, LockedPanel, PlayerLine, ProgressCount, SpectatorHint, Waiting } from './shared'

function pairFor(state: PartyState): SpectrumPair {
  return SPECTRUM_PAIRS[state.spectrum?.pairIndex ?? 0]
}

function playerOf(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function TargetTrack({ target, large = false }: { target: number; large?: boolean }) {
  return (
    <div className={cn('relative w-full overflow-hidden rounded-2xl border border-white/10 bg-ink/70', large ? 'h-14' : 'h-10')}>
      <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-indigo-500/20 to-transparent" />
      <div
        className="absolute inset-y-1 rounded-xl bg-amber/20 ring-1 ring-inset ring-amber/30 transition-all duration-700"
        style={{ left: `${Math.max(0, target - 5)}%`, width: '10%' }}
      />
      <div className="absolute inset-y-0 w-0.5 bg-coral" style={{ left: `${target}%` }}>
        <span className="absolute left-1/2 top-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-coral px-1.5 py-0.5 text-[9px] font-black text-ink">
          {target}
        </span>
      </div>
      <span className="absolute bottom-1 left-2 text-[9px] font-bold uppercase tracking-wide text-slate-600">0</span>
      <span className="absolute bottom-1 right-2 text-[9px] font-bold uppercase tracking-wide text-slate-600">100</span>
    </div>
  )
}

function ResultTrack({
  target,
  guesses,
  players,
}: {
  target: number
  guesses: Array<{ playerId: string; guess: number }>
  players: Player[]
}) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), 120)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="relative h-24 w-full rounded-2xl border border-white/10 bg-ink/80">
      <div className="absolute inset-y-3 left-0 w-1/2 rounded-l-xl bg-gradient-to-r from-indigo-500/20 to-transparent" />
      <div
        className={cn(
          'absolute inset-y-3 rounded-xl bg-amber/10 ring-1 ring-inset ring-amber/20 transition-all duration-1000',
          shown ? 'opacity-100' : 'scale-x-0 opacity-0',
        )}
        style={{ left: `${Math.max(0, target - 12)}%`, width: '24%' }}
      />
      <div
        className={cn(
          'absolute inset-y-3 rounded-xl bg-mint/20 ring-1 ring-inset ring-mint/40 transition-all delay-150 duration-700',
          shown ? 'opacity-100' : 'scale-x-0 opacity-0',
        )}
        style={{ left: `${Math.max(0, target - 5)}%`, width: '10%' }}
      />
      <div className="absolute inset-y-0 w-0.5 bg-coral" style={{ left: `${target}%` }}>
        <span className="absolute left-1/2 top-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-coral px-2 py-0.5 text-[10px] font-black text-ink">
          {target}
        </span>
      </div>
      {shown
        ? guesses.map((guess, index) => {
            const player = players.find((p) => p.id === guess.playerId)
            if (!player) return null
            return (
              <span
                key={guess.playerId}
                title={`${player.name}: ${guess.guess}`}
                className="absolute top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink text-[9px] font-black text-ink shadow-lg rise"
                style={{
                  left: `${guess.guess}%`,
                  background: player.color,
                  animationDelay: `${index * 90}ms`,
                  zIndex: 10 + index,
                }}
              >
                {player.name.slice(0, 2).toUpperCase()}
              </span>
            )
          })
        : null}
      <span className="absolute bottom-1 left-2 text-[9px] font-bold uppercase tracking-wide text-slate-600">Left pole</span>
      <span className="absolute bottom-1 right-2 text-[9px] font-bold uppercase tracking-wide text-slate-600">Right pole</span>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/10" />
    </div>
  )
}

export function SpectrumGame({
  state,
  selfId,
  isHost,
  send,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
}) {
  const st = state.spectrum
  const [clue, setClue] = useState('')
  const [value, setValue] = useState(50)

  useEffect(() => {
    setClue('')
    setValue(50)
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL' && st?.results) {
      if (st.results.some((result) => result.base === 4)) burstConfetti()
    }
    // Only fire once when the reveal starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  const pair = useMemo(() => pairFor(state), [state])
  if (!st) return null

  const clueGiver = playerOf(state, st.clueGiverId)
  const amClueGiver = st.clueGiverId === selfId
  const amParticipant = st.participants.includes(selfId)
  const myGuess = st.guesses[selfId]
  const guessers = st.participants.filter((id) => id !== st.clueGiverId)
  const lockedCount = Object.keys(st.guesses).length
  const results = st.results ?? []
  const clueBonus = st.bonus[st.clueGiverId] ?? 0
  const clueHasDigit = /\d/.test(clue)

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent="#FBBF24">
          <div className="flex items-center justify-between gap-2">
            <span className="eyebrow flex items-center gap-1.5">
              <Crosshair className="h-3.5 w-3.5" /> The spectrum
            </span>
            <span className="chip px-2.5 py-1 text-[10px]">
              <Users className="h-3 w-3" /> {clueGiver?.name ?? 'Someone'} gives the clue
            </span>
          </div>
          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <p className="text-right font-display text-lg font-black leading-tight text-white sm:text-2xl">{pair.left}</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-amber/30 bg-amber/10">
              <Crosshair className="h-4 w-4 text-amber" />
            </span>
            <p className="font-display text-lg font-black leading-tight text-white sm:text-2xl">{pair.right}</p>
          </div>
        </GameCard>

        <GameCard accent="#FBBF24">
          {amClueGiver ? (
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5" /> Your secret target
              </p>
              <div className="mt-2 flex items-end justify-between gap-4">
                <p className="font-display text-6xl font-black text-amber">{st.target}</p>
                <p className="max-w-[15rem] pb-2 text-right text-xs leading-relaxed text-slate-400">
                  Give a clue that puts the room near this number. Do not say the number.
                </p>
              </div>
              <div className="mt-4">
                <TargetTrack target={st.target} large />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/10 text-amber">
                <Target className="h-6 w-6" />
              </span>
              <p className="font-display text-xl font-black text-white">{clueGiver?.name ?? 'The clue giver'} can see the target.</p>
              <p className="max-w-sm text-sm leading-relaxed text-slate-400">
                You will get their clue, then slide your guess between the two poles. Bullseye is ±5.
              </p>
            </div>
          )}
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent="#FBBF24" />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent="#FBBF24">
            <p className="text-sm text-slate-300">The clue is being written. Watch the reveal.</p>
          </GameCard>
        </div>
      )
    }
    if (!amClueGiver) {
      return (
        <div className="space-y-3">
          <GameCard accent="#FBBF24">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow">{pair.left} ↔ {pair.right}</p>
              <ProgressCount done={lockedCount} total={guessers.length} noun="guesses in" accent="#FBBF24" />
            </div>
            <Waiting
              accent="#FBBF24"
              text={`${clueGiver?.name ?? 'The clue giver'} is squinting at a secret number and crafting a clue. Lock in as soon as it lands.`}
            />
          </GameCard>
        </div>
      )
    }
    return (
      <div className="space-y-3">
        <GameCard accent="#FBBF24">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">You are the clue giver</p>
              <p className="mt-1 font-display text-2xl font-black text-white">Land them on {st.target}.</p>
            </div>
            <span className="rounded-2xl border border-amber/30 bg-amber/10 px-3 py-2 text-center">
              <span className="block text-[9px] font-black uppercase tracking-wide text-amber/80">Target</span>
              <span className="font-display text-3xl font-black text-amber">{st.target}</span>
            </span>
          </div>
          <div className="mt-4">
            <TargetTrack target={st.target} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[11px] font-bold text-slate-500">
            <span className="truncate">{pair.left}</span>
            <span className="truncate">{pair.right}</span>
          </div>
          <label className="label mt-5" htmlFor="clue-input">
            Your clue — one line, no numbers
          </label>
          <textarea
            id="clue-input"
            className="input min-h-[5.5rem] resize-none text-base"
            value={clue}
            onChange={(event) => setClue(event.target.value.slice(0, 140))}
            placeholder="e.g. The feeling of finding a tenner in an old coat"
            maxLength={140}
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className={cn('text-[11px]', clueHasDigit ? 'text-coral' : 'text-slate-500')}>
              {clueHasDigit ? 'Digits give away the target. Use words.' : `${clue.length}/140`}
            </span>
            <button
              type="button"
              className="btn-amber"
              disabled={!clue.trim() || clueHasDigit}
              onClick={() => {
                sfx.play('lock')
                send({ type: 'spectrumClue', text: clue })
                setClue('')
              }}
            >
              <Send className="h-4 w-4" /> Send clue
            </button>
          </div>
        </GameCard>
      </div>
    )
  }

  if (state.phase === 'VOTE') {
    return (
      <div className="space-y-3">
        <GameCard accent="#FBBF24">
          <p className="eyebrow flex items-center gap-1.5">
            <Quote className="h-3.5 w-3.5" /> {clueGiver?.name ?? 'The clue'} says
          </p>
          <p className="mt-2 font-display text-2xl font-black leading-snug text-white sm:text-3xl">“{st.clue}”</p>
          <div className="mt-5 flex justify-between gap-3 text-xs font-bold text-slate-400">
            <span className="max-w-[45%]">{pair.left}</span>
            <span className="max-w-[45%] text-right">{pair.right}</span>
          </div>
        </GameCard>

        {amParticipant && !amClueGiver ? (
          <GameCard accent="#FBBF24">
            {myGuess !== undefined ? (
              <LockedPanel accent="#FBBF24">
                <p className="font-bold text-white">Locked at {myGuess}.</p>
                <p className="mt-1 text-slate-300">The target stays secret until the reveal. Now we wait.</p>
                <div className="mt-3">
                  <ProgressCount done={lockedCount} total={guessers.length} accent="#FBBF24" />
                </div>
              </LockedPanel>
            ) : (
              <>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Your guess</p>
                    <p className="font-display text-6xl font-black leading-none text-amber">{value}</p>
                  </div>
                  <span className="chip mb-1">out of 100</span>
                </div>
                <div className="mt-5">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={value}
                    onChange={(event) => setValue(Number(event.target.value))}
                    className="range"
                    aria-label="Your spectrum guess"
                    style={
                      {
                        '--track': `linear-gradient(90deg, #6366F1 0%, #FBBF24 ${value}%, rgba(255,255,255,.12) ${value}%, rgba(255,255,255,.12) 100%)`,
                      } as CSSProperties
                    }
                  />
                  <div className="mt-1 flex justify-between text-[10px] font-bold uppercase tracking-wide text-slate-600">
                    <span>{pair.left}</span>
                    <span>{pair.right}</span>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <ProgressCount done={lockedCount} total={guessers.length} accent="#FBBF24" />
                  <button
                    type="button"
                    className="btn-amber"
                    onClick={() => {
                      sfx.play('lock')
                      send({ type: 'spectrumGuess', value })
                    }}
                  >
                    <Lock className="h-4 w-4" /> Lock in {value}
                  </button>
                </div>
              </>
            )}
          </GameCard>
        ) : amClueGiver ? (
          <GameCard accent="#FBBF24">
            <LockedPanel accent="#FBBF24">
              <p className="font-bold text-white">Clue delivered. Now you wait.</p>
              <p className="mt-1 text-slate-300">You cannot guess your own target. Watch the room commit to a number.</p>
              <div className="mt-3">
                <ProgressCount done={lockedCount} total={guessers.length} accent="#FBBF24" />
              </div>
            </LockedPanel>
            <div className="mt-3 space-y-1.5">
              {guessers.map((id) => {
                const player = playerOf(state, id)
                if (!player) return null
                const locked = st.guesses[id] !== undefined
                return (
                  <PlayerLine key={id} player={player} accent="#FBBF24">
                    <span className={cn('text-[10px] font-bold uppercase', locked ? 'text-mint' : 'text-slate-500')}>
                      {locked ? 'locked' : 'thinking'}
                    </span>
                  </PlayerLine>
                )
              })}
            </div>
          </GameCard>
        ) : (
          <SpectatorHint />
        )}
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const myResult = results.find((result) => result.playerId === selfId)
    return (
      <div className="space-y-3">
        <GameCard accent="#FBBF24">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5" /> The target was
              </p>
              <p className="font-display text-6xl font-black leading-none text-amber">{st.target}</p>
              <p className="mt-1 text-sm text-slate-400">“{st.clue}”</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-right text-[10px] leading-relaxed text-slate-400">
              <p className="font-bold text-mint">±5 = 4 pts</p>
              <p className="font-bold text-amber">±12 = 2 pts</p>
              <p className="font-bold text-sky-300">within 3 of a peer = +1</p>
            </div>
          </div>
          <div className="mt-5">
            <ResultTrack
              target={st.target}
              players={state.players}
              guesses={results.map((result) => ({ playerId: result.playerId, guess: result.guess }))}
            />
          </div>
          <div className="mt-2 flex justify-between text-[10px] font-bold uppercase tracking-wide text-slate-600">
            <span>{pair.left}</span>
            <span>{pair.right}</span>
          </div>
        </GameCard>

        <div className="grid gap-3 sm:grid-cols-2">
          <GameCard accent="#FBBF24">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Room results</p>
              {clueBonus ? (
                <span className="chip border-amber/30 bg-amber/10 px-2 py-0.5 text-[10px] text-amber">
                  <Sparkles className="h-3 w-3" /> Clue bonus +{clueBonus}
                </span>
              ) : null}
            </div>
            <div className="mt-3 space-y-1.5">
              {results.length ? (
                results.map((result) => {
                  const player = playerOf(state, result.playerId)
                  if (!player) return null
                  return (
                    <PlayerLine key={result.playerId} player={player} accent="#FBBF24" me={player.id === selfId}>
                      <span className="font-display text-base font-black text-white">{result.guess}</span>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-black',
                          result.base === 4
                            ? 'bg-mint/20 text-mint'
                            : result.base === 2
                              ? 'bg-amber/20 text-amber'
                              : 'bg-white/5 text-slate-500',
                        )}
                      >
                        +{result.total}
                      </span>
                      {result.twin ? (
                        <span className="rounded-full bg-sky-400/15 px-1.5 py-0.5 text-[9px] font-black text-sky-300" title="Twin Mind bonus">
                          twin
                        </span>
                      ) : null}
                    </PlayerLine>
                  )
                })
              ) : (
                <p className="py-3 text-sm text-slate-500">Nobody locked a guess. The target remains undefeated.</p>
              )}
            </div>
          </GameCard>

          <GameCard accent="#FBBF24">
            <p className="eyebrow">Your read</p>
            {myResult ? (
              <>
                <div className="mt-2 flex items-end gap-3">
                  <p className="font-display text-5xl font-black text-white">{myResult.guess}</p>
                  <p className="pb-1 text-sm text-slate-400">off by {myResult.distance}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className={cn('chip', myResult.base === 4 ? 'border-mint/30 bg-mint/10 text-mint' : '')}>
                    {myResult.base === 4 ? 'Bullseye' : myResult.base === 2 ? 'Close enough' : 'Not this time'}
                  </span>
                  {myResult.twin ? <span className="chip border-sky-400/30 bg-sky-400/10 text-sky-300">Twin Mind +1</span> : null}
                  <span className="chip border-amber/30 bg-amber/10 text-amber">+{myResult.total} pts</span>
                </div>
              </>
            ) : amClueGiver ? (
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                You gave the clue. Your bonus is {clueBonus} point{clueBonus === 1 ? '' : 's'}, based on bullseyes.
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-slate-400">No guess from you this round. Bold move.</p>
            )}
          </GameCard>
        </div>
      </div>
    )
  }

  return null
}
