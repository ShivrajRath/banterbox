import { useEffect, useState } from 'react'
import { Check, Send, Sparkles, X } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { EMOJI_DEMO_RIDDLE, EMOJI_RIDDLES } from './decks'
import { CORRECT_POINTS, SPEED_BONUS } from './engine'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LiveScores, LockedPanel, SpectatorHint } from './shared'

const ACCENT = '#34D399'

export function EmojiGame({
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
  const st = state.emoji
  const riddle = st ? EMOJI_RIDDLES[st.riddleIndex] : undefined
  const [guess, setGuess] = useState('')
  const solved = st?.correctIds.includes(selfId) ?? false
  const myGuess = st?.guesses[selfId]
  // Anyone in the room can guess this round, even when the host added them after it began.
  const amParticipant = (st?.participants.includes(selfId) ?? false) || state.players.some((player) => player.id === selfId)

  useEffect(() => {
    setGuess('')
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL' && solved) burstConfetti()
  }, [state.phase, state.round, solved])

  if (!st || !riddle) return null

  const present = st.participants.filter((id) => state.players.some((player) => player.id === id))
  const solvedIds = st.correctIds.filter((id) => present.includes(id))
  const pointsFor = (id: string) => CORRECT_POINTS + (st.correctIds[0] === id ? SPEED_BONUS : 0)

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> A taste of the game
          </p>
          <p className="mt-3 text-center text-5xl leading-tight">{EMOJI_DEMO_RIDDLE.emojis}</p>
          <p className="mt-2 text-center text-sm font-bold text-slate-900">
            {EMOJI_DEMO_RIDDLE.question} → {EMOJI_DEMO_RIDDLE.answer}
          </p>
          <p className="mt-2 text-center text-[11px] text-slate-500">
            This example never comes up in a round. The riddles are the trickier ones, and you get a full minute.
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
          {!amParticipant ? <SpectatorHint /> : null}

          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Emoji riddle
              </p>
              <span className="chip px-2 py-0.5 text-[10px]">
                <Check className="h-3 w-3 text-mint" /> {solvedIds.length}/{present.length} solved
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
              {riddle.question}
            </p>
            <p className="mt-5 break-words text-center text-5xl leading-tight sm:text-7xl">{riddle.emojis}</p>
            <p className="mt-4 text-center text-[11px] uppercase tracking-[0.24em] text-slate-500">
              Type your answer
            </p>
          </GameCard>

          {!amParticipant ? null : solved ? (
            <LockedPanel accent={ACCENT}>
              <p className="font-bold text-slate-900">You solved it.</p>
              <p className="mt-1 text-slate-700">
                +{pointsFor(selfId)} points. Watch the rest of the room fight over the obvious answer.
              </p>
            </LockedPanel>
          ) : (
            <form
              className="rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3"
              onSubmit={(event) => {
                event.preventDefault()
                const text = guess.trim()
                if (!text) return
                sfx.play('click')
                send({ type: 'emojiGuess', text })
                setGuess('')
              }}
            >
              <label className="label" htmlFor="emoji-guess">
                Your answer
              </label>
              <div className="flex gap-2">
                <input
                  id="emoji-guess"
                  className="input"
                  value={guess}
                  onChange={(event) => setGuess(event.target.value)}
                  maxLength={48}
                  placeholder="Type what the emojis mean…"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                />
                <button type="submit" className="btn shrink-0" style={{ background: ACCENT, color: '#0f172a' }}>
                  <Send className="h-4 w-4" /> Send
                </button>
              </div>
              {myGuess && !myGuess.correct ? (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <X className="h-3 w-3 text-coral" />
                  <span className="truncate">
                    “{myGuess.text}” is not it. Try again — you can keep guessing.
                  </span>
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-slate-500">The first correct answer scores {SPEED_BONUS} extra points.</p>
              )}
            </form>
          )}

          {solvedIds.length ? (
            <GameCard accent={ACCENT}>
              <p className="eyebrow">Solved</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {solvedIds.map((id) => {
                  const player = state.players.find((item) => item.id === id)
                  if (!player) return null
                  return (
                    <span key={id} className="flex items-center gap-1.5 rounded-full bg-mint/10 px-2 py-1">
                      <PlayerAvatar player={player} size="xs" />
                      <span className="max-w-[7rem] truncate text-[10px] font-bold text-mint">{player.name}</span>
                      <span className="text-[9px] font-black text-mint/80">+{pointsFor(id)}</span>
                    </span>
                  )
                })}
              </div>
            </GameCard>
          ) : null}
        </div>

        <div className="space-y-3">
          <LiveScores
            state={state}
            selfId={selfId}
            accent={ACCENT}
            status={
              <span className="text-[10px] font-bold text-slate-500">
                {solvedIds.length}/{present.length} solved
              </span>
            }
          />
        </div>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    return (
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-3">
          <GameCard accent={ACCENT}>
            <p className="eyebrow">The answer was</p>
            <p className="mt-1 font-display text-4xl font-black leading-tight text-slate-900 sm:text-5xl">{riddle.answer}</p>
            <p className="mt-3 text-lg">{riddle.emojis}</p>
            <p className="mt-3 text-sm text-slate-600">
              {solvedIds.length} of {present.length} players solved it.
            </p>
            {solvedIds.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {solvedIds.map((id) => {
                  const player = state.players.find((item) => item.id === id)
                  if (!player) return null
                  return (
                    <span key={id} className="flex items-center gap-1.5 rounded-full bg-mint/10 px-2 py-1">
                      <PlayerAvatar player={player} size="xs" />
                      <span className="max-w-[7rem] truncate text-[10px] font-bold text-mint">{player.name}</span>
                      <span className="text-[9px] font-black text-mint/80">+{pointsFor(id)}</span>
                    </span>
                  )
                })}
              </div>
            ) : null}
            {myGuess ? (
              <p className="mt-3 text-xs text-slate-600">
                Your last answer: <span className="font-bold text-slate-800">{myGuess.text}</span>{' '}
                {solved ? <span className="text-mint">— correct</span> : <span className="text-coral">— not correct</span>}
              </p>
            ) : null}
          </GameCard>

          <GameCard accent={ACCENT}>
            <p className="eyebrow">The room’s guesses</p>
            <div className="mt-3 space-y-1.5">
              {Object.entries(st.guesses)
                .sort((a, b) => a[1].at - b[1].at)
                .map(([id, entry]) => {
                  const player = state.players.find((item) => item.id === id)
                  if (!player) return null
                  return (
                    <div
                      key={id}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-2.5 py-2',
                        id === selfId ? 'bg-slate-900/[0.07]' : 'bg-slate-900/[0.02]',
                      )}
                    >
                      <PlayerAvatar player={player} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">{player.name}</span>
                      <span className={cn('max-w-[10rem] truncate text-[11px]', entry.correct ? 'text-mint' : 'text-slate-600')}>
                        {entry.correct ? `solved it · +${pointsFor(id)}` : entry.text}
                      </span>
                    </div>
                  )
                })}
              {!Object.keys(st.guesses).length ? (
                <p className="text-xs text-slate-500">Nobody guessed. The emojis win.</p>
              ) : null}
            </div>
          </GameCard>
        </div>
        <LiveScores state={state} selfId={selfId} accent={ACCENT} />
      </div>
    )
  }

  return null
}
