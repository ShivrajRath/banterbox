import { useEffect, useState } from 'react'
import { Check, Gift, Lock, Sparkles } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { GIFTS } from './giftDecks'
import type { GiftOption } from './giftDecks'
import { GIFT_CORRECT_POINTS, GIFT_GIVER_POINTS } from './engine'
import { GIFT_GUESS_SECONDS, GIFT_PICK_SECONDS } from './timers'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LiveScores, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#EF4444'

function GiftTile({
  gift,
  selected,
  disabled,
  onSelect,
}: {
  gift: GiftOption
  selected: boolean
  disabled?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'relative flex min-h-[7.5rem] flex-col items-start rounded-2xl border p-3 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/60',
        selected ? 'border-2 shadow-md' : 'border-slate-900/10 bg-white/80',
        disabled ? 'cursor-default' : 'hover:-translate-y-0.5 hover:border-slate-900/25',
      )}
      style={selected ? { borderColor: ACCENT, background: `${ACCENT}0f` } : undefined}
    >
      <span className="text-3xl leading-none" aria-hidden="true">
        {gift.emoji}
      </span>
      <span className="mt-1.5 text-sm font-bold leading-snug text-slate-900">{gift.name}</span>
      <span className="mt-0.5 text-[11px] leading-snug text-slate-500">{gift.note}</span>
      {selected ? (
        <span
          className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-white"
          style={{ background: ACCENT }}
        >
          <Check className="h-3 w-3" />
        </span>
      ) : null}
    </button>
  )
}

export function GiftGame({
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
  const st = state.gift
  const [selected, setSelected] = useState<number | null>(null)

  const options = st ? st.optionIds.map((index) => GIFTS[index]) : []
  const giver = st ? state.players.find((player) => player.id === st.giverId) : undefined
  const isGiver = Boolean(st && st.giverId === selfId)
  const amParticipant = st?.participants.includes(selfId) ?? false
  const guessers = st
    ? st.participants.filter((id) => id !== st.giverId && state.players.some((player) => player.id === id))
    : []
  const picked = Boolean(st && st.choice !== null)
  const guessedIds = st ? guessers.filter((id) => st.guesses[id] !== undefined) : []
  const myGuess = st && !isGiver ? st.guesses[selfId] : undefined
  const iGuessedRight = Boolean(st && st.choice !== null && myGuess === st.choice)

  useEffect(() => {
    setSelected(null)
  }, [state.round])

  useEffect(() => {
    if (state.phase !== 'REVEAL' || !state.gift || state.gift.choice === null) return
    const gift = state.gift
    const readIt = gift.giverId === selfId
      ? gift.participants.some(
          (id) =>
            id !== gift.giverId &&
            gift.guesses[id] === gift.choice &&
            state.players.some((player) => player.id === id),
        )
      : gift.guesses[selfId] === gift.choice
    if (readIt) burstConfetti()
  }, [state.phase, state.round])

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> A taste of the game
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {GIFTS.slice(0, 3).map((gift) => (
              <div key={gift.name} className="rounded-2xl border border-slate-900/10 bg-white/80 p-2 text-center">
                <span className="text-2xl" aria-hidden="true">
                  {gift.emoji}
                </span>
                <p className="mt-1 text-[10px] font-bold leading-tight text-slate-700">{gift.name}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-sm leading-relaxed text-slate-600">
            One player picks a gift in secret. The room gets six gifts and tries to guess the pick.
          </p>
          <p className="mt-1 text-center text-[11px] text-slate-500">
            {GIFT_PICK_SECONDS} seconds to pick, then {GIFT_GUESS_SECONDS} seconds to guess.
          </p>
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    return (
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          {!amParticipant ? (
            <>
              <SpectatorHint />
              <GameCard accent={ACCENT}>
                <p className="eyebrow flex items-center gap-1.5">
                  <Gift className="h-3.5 w-3.5" /> The gift round
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {picked
                    ? `${giver?.name ?? 'The giver'} picked a gift. The room is guessing now.`
                    : `${giver?.name ?? 'The giver'} is choosing a gift in secret.`}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {options.map((gift) => (
                    <div
                      key={gift.name}
                      className="rounded-2xl border border-dashed border-slate-900/15 bg-white/60 p-2 text-center"
                    >
                      <span className="text-2xl" aria-hidden="true">
                        {gift.emoji}
                      </span>
                      <p className="mt-1 text-[10px] font-bold leading-tight text-slate-600">{gift.name}</p>
                    </div>
                  ))}
                </div>
              </GameCard>
            </>
          ) : !picked ? (
            isGiver ? (
              <>
                <GameCard accent={ACCENT}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="eyebrow flex items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5" /> You are the gift giver
                    </p>
                    <span className="chip px-2 py-0.5 text-[10px]">{GIFT_PICK_SECONDS}s to pick</span>
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
                    Pick the gift you would give.
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    The room will try to guess your choice. Pick something they can read, and keep it to yourself.
                  </p>
                </GameCard>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {options.map((gift, index) => (
                    <GiftTile
                      key={gift.name}
                      gift={gift}
                      selected={selected === index}
                      onSelect={() => {
                        sfx.play('click')
                        setSelected(index)
                      }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="btn w-full text-white shadow-[0_8px_0_-2px_rgba(15,23,42,.18)] disabled:cursor-not-allowed disabled:opacity-45"
                  style={{ background: ACCENT }}
                  disabled={selected === null}
                  onClick={() => {
                    if (selected === null) return
                    sfx.play('lock')
                    send({ type: 'giftPick', choice: selected })
                  }}
                >
                  <Lock className="h-4 w-4" /> Lock in this gift
                </button>
              </>
            ) : (
              <>
                <GameCard accent={ACCENT}>
                  <div className="flex items-center gap-3">
                    <span className="animate-bounce text-4xl" aria-hidden="true">
                      🎁
                    </span>
                    <div className="min-w-0">
                      <p className="eyebrow">A gift is being wrapped</p>
                      <h2 className="mt-0.5 font-display text-2xl font-black leading-tight text-slate-900">
                        {giver?.name ?? 'The gift giver'} is choosing.
                      </h2>
                      <p className="mt-1 text-sm leading-relaxed text-slate-600">
                        The six gifts stay on the table. You get {GIFT_GUESS_SECONDS} seconds to guess when the
                        pick is in.
                      </p>
                    </div>
                  </div>
                </GameCard>
                <GameCard accent={ACCENT}>
                  <p className="eyebrow">Gifts on the table</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {options.map((gift) => (
                      <div
                        key={gift.name}
                        className="rounded-2xl border border-dashed border-slate-900/15 bg-white/60 p-2 text-center"
                      >
                        <span className="text-2xl" aria-hidden="true">
                          {gift.emoji}
                        </span>
                        <p className="mt-1 text-[10px] font-bold leading-tight text-slate-600">{gift.name}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[11px] text-slate-500">
                    One player chooses. Everyone else guesses. It is not a test; it is a read.
                  </p>
                </GameCard>
              </>
            )
          ) : isGiver ? (
            <>
              <LockedPanel accent={ACCENT}>
                <p className="font-bold text-slate-900">
                  Gift locked: {options[st.choice ?? 0]?.emoji} {options[st.choice ?? 0]?.name}
                </p>
                <p className="mt-1 text-slate-700">It stays secret until the reveal. The room is guessing now.</p>
              </LockedPanel>
              <ProgressCount done={guessedIds.length} total={guessers.length} noun="guessed" accent={ACCENT} />
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {options.map((gift, index) => (
                  <GiftTile
                    key={gift.name}
                    gift={gift}
                    selected={st.choice === index}
                    disabled
                    onSelect={() => undefined}
                  />
                ))}
              </div>
              <p className="text-center text-[11px] text-slate-500">
                You score {GIFT_GIVER_POINTS} points for each player who guesses right.
              </p>
            </>
          ) : myGuess !== undefined ? (
            <>
              <LockedPanel accent={ACCENT}>
                <p className="font-bold text-slate-900">
                  Guess locked: {options[myGuess]?.emoji} {options[myGuess]?.name}
                </p>
                <p className="mt-1 text-slate-700">
                  One guess only. The result comes when everyone has guessed, or when the clock ends.
                </p>
              </LockedPanel>
              <ProgressCount done={guessedIds.length} total={guessers.length} noun="guessed" accent={ACCENT} />
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {options.map((gift, index) => (
                  <GiftTile
                    key={gift.name}
                    gift={gift}
                    selected={myGuess === index}
                    disabled
                    onSelect={() => undefined}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <GameCard accent={ACCENT}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow flex items-center gap-1.5">
                    <Gift className="h-3.5 w-3.5" /> The gift is hidden
                  </p>
                  <span className="chip px-2 py-0.5 text-[10px]">{GIFT_GUESS_SECONDS}s to guess</span>
                </div>
                <h2 className="mt-1 font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
                  Which gift did {giver?.name ?? 'the giver'} pick?
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  You get one guess. Tap a gift, then lock it in. A correct guess scores {GIFT_CORRECT_POINTS}{' '}
                  points.
                </p>
                <div className="mt-3">
                  <ProgressCount done={guessedIds.length} total={guessers.length} noun="guessed" accent={ACCENT} />
                </div>
              </GameCard>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {options.map((gift, index) => (
                  <GiftTile
                    key={gift.name}
                    gift={gift}
                    selected={selected === index}
                    onSelect={() => {
                      sfx.play('click')
                      setSelected(index)
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                className="btn w-full text-white shadow-[0_8px_0_-2px_rgba(15,23,42,.18)] disabled:cursor-not-allowed disabled:opacity-45"
                style={{ background: ACCENT }}
                disabled={selected === null}
                onClick={() => {
                  if (selected === null) return
                  sfx.play('lock')
                  send({ type: 'giftGuess', choice: selected })
                }}
              >
                <Lock className="h-4 w-4" /> Lock in my guess
              </button>
            </>
          )}
        </div>

        <div className="space-y-3">
          <LiveScores
            state={state}
            selfId={selfId}
            accent={ACCENT}
            status={
              <span className="text-[10px] font-bold text-slate-500">
                {guessedIds.length}/{guessers.length} guessed
              </span>
            }
          />
        </div>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const chosenIndex = st.choice ?? 0
    const chosen = options[chosenIndex]
    const correctIds = guessers.filter((id) => st.guesses[id] === chosenIndex)
    const total = Math.max(1, guessers.length)
    return (
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          <GameCard accent={ACCENT}>
            <p className="eyebrow">The gift was</p>
            <div className="mt-2 flex items-center gap-3 sm:gap-4">
              <span className="text-5xl leading-none sm:text-6xl" aria-hidden="true">
                {chosen?.emoji ?? '🎁'}
              </span>
              <div className="min-w-0">
                <p className="font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
                  {chosen?.name ?? 'A mystery gift'}
                </p>
                <p className="mt-1 text-sm text-slate-600">Chosen by {giver?.name ?? 'the giver'}.</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {correctIds.length} of {guessers.length} guessed it.
              {isGiver
                ? ` You scored ${correctIds.length * GIFT_GIVER_POINTS} points.`
                : iGuessedRight
                  ? ' You read it right.'
                  : myGuess !== undefined
                    ? ' Not this time.'
                    : ' You watched this one.'}
            </p>
            {myGuess !== undefined && !iGuessedRight ? (
              <p className="mt-1 text-xs text-slate-500">
                You guessed {options[myGuess]?.emoji} {options[myGuess]?.name}.
              </p>
            ) : null}
            {correctIds.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {correctIds.map((id) => {
                  const player = state.players.find((item) => item.id === id)
                  if (!player) return null
                  return (
                    <span key={id} className="flex items-center gap-1.5 rounded-full bg-mint/10 px-2 py-1">
                      <PlayerAvatar player={player} size="xs" />
                      <span className="max-w-[7rem] truncate text-[10px] font-bold text-mint">{player.name}</span>
                      <span className="text-[9px] font-black text-mint/80">+{GIFT_CORRECT_POINTS}</span>
                    </span>
                  )
                })}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">Nobody read it. The giver keeps a secret.</p>
            )}
          </GameCard>

          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow">How the room read it</p>
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Red is the gift</span>
            </div>
            <ul className="mt-3 space-y-2">
              {options.map((gift, index) => {
                const ids = guessers.filter((id) => st.guesses[id] === index)
                const isChosen = index === chosenIndex
                const percent = Math.round((ids.length / total) * 100)
                return (
                  <li
                    key={gift.name}
                    className="rounded-2xl border px-3 py-2"
                    style={{
                      borderColor: isChosen ? `${ACCENT}66` : 'rgba(15,23,42,.08)',
                      background: isChosen ? `${ACCENT}0d` : 'rgba(15,23,42,.02)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-center text-base" aria-hidden="true">
                        {gift.emoji}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">{gift.name}</span>
                      {isChosen ? (
                        <span
                          className="rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-white"
                          style={{ background: ACCENT }}
                        >
                          the gift
                        </span>
                      ) : null}
                      <span className="text-[11px] font-black tabular-nums text-slate-500">{ids.length}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-900/10">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${percent}%`, background: isChosen ? ACCENT : '#94A3B8' }}
                      />
                    </div>
                    {ids.length ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {ids.map((id) => {
                          const player = state.players.find((item) => item.id === id)
                          if (!player) return null
                          return (
                            <span
                              key={id}
                              className="flex items-center gap-1 rounded-full bg-white/70 px-1.5 py-0.5"
                            >
                              <PlayerAvatar player={player} size="xs" />
                              <span className="max-w-[6rem] truncate text-[9px] font-bold text-slate-600">
                                {player.name}
                              </span>
                            </span>
                          )
                        })}
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </GameCard>
        </div>

        <div className="space-y-3">
          <LiveScores state={state} selfId={selfId} accent={ACCENT} />
        </div>
      </div>
    )
  }

  return null
}
