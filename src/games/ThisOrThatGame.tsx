import { useEffect, useState } from 'react'
import { ArrowRight, Check, Lock, Shuffle, Sparkles, Trophy, Users } from 'lucide-react'
import type { PartyAction, PartyState, ThisOrThatOption } from '../types'
import { THIS_OR_THAT } from './decks'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#FB923C'

function OptionCard({
  option,
  side,
  active,
  disabled,
  onPick,
}: {
  option: ThisOrThatOption
  side: 0 | 1
  active?: boolean
  disabled?: boolean
  onPick?: () => void
}) {
  const label = (
    <>
      <span className="text-5xl leading-none sm:text-6xl" aria-hidden="true">
        {option.emoji}
      </span>
      <span className="mt-3 font-display text-xl font-black leading-tight tracking-tight text-white sm:text-2xl">
        {option.label}
      </span>
      <span className="mt-1 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
        {side === 0 ? 'Option A' : 'Option B'}
      </span>
    </>
  )

  if (!onPick) {
    return (
      <div
        className={cn(
          'flex min-h-[9.5rem] flex-col items-center justify-center rounded-3xl border px-4 py-5 text-center',
          active ? 'border-orange-400/70 bg-orange-400/10' : 'border-white/10 bg-white/[0.03]',
        )}
      >
        {label}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'flex min-h-[9.5rem] flex-col items-center justify-center rounded-3xl border px-4 py-5 text-center transition',
        active
          ? 'border-orange-400 bg-orange-400/15 shadow-[0_0_0_4px_rgba(251,146,60,.12)]'
          : 'border-white/10 bg-white/[0.03] hover:-translate-y-0.5 hover:border-white/25',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      {label}
      <span
        className={cn(
          'mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide',
          active ? 'bg-orange-400 text-ink' : 'bg-white/5 text-slate-500',
        )}
      >
        {active ? (
          <>
            <Check className="h-3 w-3" /> Your pick
          </>
        ) : (
          'Pick this'
        )}
      </span>
    </button>
  )
}

export function ThisOrThatGame({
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
  const st = state.thisOrThat
  const [side, setSide] = useState<0 | 1 | null>(null)

  useEffect(() => {
    setSide(null)
  }, [state.round])

  useEffect(() => {
    if (state.phase !== 'REVEAL' || !st?.result) return
    if (!st.result.tie) burstConfetti()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  if (!st) return null

  const left = THIS_OR_THAT[st.pair[0]]
  const right = THIS_OR_THAT[st.pair[1]]
  if (!left || !right) return null

  const amParticipant = st.participants.includes(selfId)
  const myVote = st.votes[selfId]
  const votedCount = Object.keys(st.votes).length
  const result = st.result

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Shuffle className="h-3.5 w-3.5" /> Round {Math.max(1, state.round)} pair
            </p>
            <span className="chip px-2.5 py-1 text-[10px]">
              <Users className="h-3 w-3" /> {st.participants.length} voting
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
            <OptionCard option={left} side={0} />
            <OptionCard option={right} side={1} />
          </div>
          <p className="mt-3 text-center text-[11px] font-bold uppercase tracking-wide text-slate-500">
            One room, two options, no fence-sitting
          </p>
        </GameCard>

        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { title: 'Majority side', body: '+2 points each', color: ACCENT },
            { title: 'A tie', body: '+1 for every voter', color: '#FBBF24' },
            { title: 'The winner', body: 'stays for the next round', color: '#34D399' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{item.title}</p>
              <p className="mt-1 text-sm font-bold" style={{ color: item.color }}>
                {item.body}
              </p>
            </div>
          ))}
        </div>

        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'VOTE') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent={ACCENT}>
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <OptionCard option={left} side={0} />
              <OptionCard option={right} side={1} />
            </div>
          </GameCard>
        </div>
      )
    }

    if (myVote !== undefined) {
      const picked = myVote === 0 ? left : right
      return (
        <div className="space-y-3">
          <LockedPanel accent={ACCENT}>
            <p className="font-bold text-white">Vote locked.</p>
            <p className="mt-1 text-slate-300">
              Your side stays secret until the reveal. The room cannot follow you.
            </p>
            <div className="mt-3">
              <ProgressCount done={votedCount} total={st.participants.length} noun="votes in" accent={ACCENT} />
            </div>
          </LockedPanel>
          <GameCard accent={ACCENT}>
            <p className="eyebrow">Your side</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="text-4xl">{picked.emoji}</span>
              <p className="font-display text-2xl font-black text-white">{picked.label}</p>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              {votedCount} of {st.participants.length} players have voted.
            </p>
          </GameCard>
        </div>
      )
    }

    return (
      <GameCard accent={ACCENT}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Pick a side</p>
            <p className="mt-1 text-sm text-slate-400">Go with the one you would actually choose.</p>
          </div>
          <ProgressCount done={votedCount} total={st.participants.length} noun="votes in" accent={ACCENT} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
          <OptionCard
            option={left}
            side={0}
            active={side === 0}
            onPick={() => {
              sfx.play('vote')
              setSide(0)
            }}
          />
          <OptionCard
            option={right}
            side={1}
            active={side === 1}
            onPick={() => {
              sfx.play('vote')
              setSide(1)
            }}
          />
        </div>
        <button
          type="button"
          className="btn-primary mt-4 w-full"
          disabled={side === null}
          onClick={() => {
            if (side === null) return
            sfx.play('lock')
            send({ type: 'thisOrThatVote', side })
          }}
        >
          <Lock className="h-4 w-4" /> Lock my vote
        </button>
        <p className="mt-2 text-center text-[10px] text-slate-500">
          The side with more votes scores 2 points for everyone on it.
        </p>
      </GameCard>
    )
  }

  if (state.phase === 'REVEAL' && result) {
    const total = result.a + result.b
    const percentA = total ? Math.round((result.a / total) * 100) : 50
    const myPoints = myVote === undefined ? 0 : result.tie ? 1 : myVote === result.winner ? 2 : 0
    const winnerOption = result.winner === null ? null : result.winner === 0 ? left : right
    const votersFor = (wanted: 0 | 1) =>
      st.participants.filter((id) => st.votes[id] === wanted)

    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5" /> The room has chosen
              </p>
              <p className="mt-1 font-display text-2xl font-black leading-tight text-white sm:text-3xl">
                {winnerOption ? `${winnerOption.emoji} ${winnerOption.label}` : 'A perfect tie'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {result.tie
                  ? `Split ${result.a}–${result.b}. Every voter scores 1 point, and ${left.label} stays for the next round.`
                  : `Won ${Math.max(result.a, result.b)}–${Math.min(result.a, result.b)}. The winner stays for the next round.`}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-center">
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Your round</p>
              <p className={cn('font-display text-2xl font-black', myPoints ? 'text-mint' : 'text-slate-500')}>
                +{myPoints}
              </p>
            </div>
          </div>

          <div className="mt-4 flex h-14 overflow-hidden rounded-2xl border border-white/10 bg-ink/60">
            <div
              className="flex items-center justify-start bg-gradient-to-r from-orange-400/90 to-orange-400/50 pl-3 text-xs font-black text-ink transition-all duration-1000"
              style={{ width: `${percentA}%` }}
            >
              {percentA > 18 ? `${result.a} votes` : ''}
            </div>
            <div className="flex flex-1 items-center justify-end bg-gradient-to-l from-white/25 to-white/10 pr-3 text-xs font-black text-white transition-all duration-1000">
              {100 - percentA > 18 ? `${result.b} votes` : ''}
            </div>
          </div>
          <div className="mt-2 flex justify-between text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <span>
              {left.emoji} {left.label}
            </span>
            <span>
              {right.label} {right.emoji}
            </span>
          </div>
        </GameCard>

        <div className="grid gap-3 sm:grid-cols-2">
          {([0, 1] as const).map((wanted) => {
            const option = wanted === 0 ? left : right
            const voters = votersFor(wanted)
            const winning = result.winner === wanted
            return (
              <GameCard key={option.label} accent={ACCENT}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-black text-white">
                    {option.emoji} {option.label}
                  </p>
                  {winning ? (
                    <span className="chip border-mint/30 bg-mint/10 px-2 py-0.5 text-[9px] text-mint">
                      <Check className="h-3 w-3" /> Wins
                    </span>
                  ) : result.tie ? (
                    <span className="chip px-2 py-0.5 text-[9px]">Tie</span>
                  ) : (
                    <span className="chip px-2 py-0.5 text-[9px]">Other side</span>
                  )}
                </div>
                <div className="mt-3 space-y-1.5">
                  {voters.length ? (
                    voters.map((id) => {
                      const player = state.players.find((item) => item.id === id)
                      if (!player) return null
                      return (
                        <div
                          key={id}
                          className={cn(
                            'flex items-center gap-2 rounded-xl px-2 py-1.5',
                            id === selfId ? 'bg-white/[0.07]' : 'bg-white/[0.02]',
                          )}
                        >
                          <PlayerAvatar player={player} size="xs" />
                          <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-200">{player.name}</span>
                          <span className="text-[10px] font-black text-mint">
                            +{result.tie ? 1 : winning ? 2 : 0}
                          </span>
                        </div>
                      )
                    })
                  ) : (
                    <p className="text-[11px] text-slate-500">Nobody picked this side. Ouch.</p>
                  )}
                </div>
              </GameCard>
            )
          })}
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-amber" /> Next round: the winning option meets a new challenger
          <ArrowRight className="h-3.5 w-3.5" />
        </p>
        {myVote !== undefined ? (
          <p className="text-center text-[11px] text-slate-500">
            You voted {myVote === 0 ? left.label : right.label}.
          </p>
        ) : null}
      </div>
    )
  }

  return null
}
