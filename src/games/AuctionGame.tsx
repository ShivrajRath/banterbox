import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Coins, Gavel, Lock, Send, Sparkles, ThumbsDown, ThumbsUp, TrendingUp } from 'lucide-react'
import type { AuctionBet, AuctionPayout, AuctionStance, PartyAction, PartyState, Player } from '../types'
import { HOT_TAKES } from './decks'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { Avatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint } from './shared'

function playerOf(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function PayoutPill({ payout }: { payout: AuctionPayout }) {
  const positive = payout.delta > 0
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums',
        positive ? 'bg-mint/15 text-mint' : payout.delta === 0 ? 'bg-white/10 text-slate-300' : 'bg-coral/15 text-coral',
      )}
      title={
        payout.hit === 'triple'
          ? 'Exact hit: triple payout'
          : payout.hit === 'double'
            ? 'Within 5%: double payout'
            : 'Miss: stake lost'
      }
    >
      {payout.delta > 0 ? '+' : ''}
      {payout.delta}
    </span>
  )
}

export function AuctionGame({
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
  const st = state.auction
  const [stance, setStance] = useState<AuctionStance | null>(null)
  const [percent, setPercent] = useState(50)
  const [bet, setBet] = useState(10)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    setStance(null)
    setPercent(50)
    setBet(10)
    setShown(false)
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL') {
      const timer = window.setTimeout(() => setShown(true), 160)
      if (st?.result?.payouts.some((payout) => payout.hit === 'triple')) burstConfetti()
      return () => window.clearTimeout(timer)
    }
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  const me = state.players.find((player) => player.id === selfId)
  const myBet = st?.bets[selfId]
  const amParticipant = st?.participants.includes(selfId) ?? false
  const take = st ? HOT_TAKES[st.takeIndex] : ''
  const tokens = me?.score ?? 0
  const result = st?.result ?? null
  const activeCount = st?.participants.filter((id) => playerOf(state, id)).length ?? 0

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent="#34D399">
          <p className="eyebrow flex items-center gap-1.5">
            <Gavel className="h-3.5 w-3.5" /> Tonight’s hot take
          </p>
          <p className="mt-2 font-display text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
            “{take}”
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Your bankroll</p>
              <p className="mt-1 flex items-center gap-1.5 font-display text-2xl font-black text-mint">
                <Coins className="h-4 w-4" /> {tokens}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Each round</p>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-300">
                Vote agree or disagree. Predict the room. Bet 10, 25 or 50.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">The payout</p>
              <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-300">
                ±5% doubles your stake. An exact hit triples it.
              </p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Sparkles className="h-3.5 w-3.5" /> Under 10 tokens at the start of a round? The house tops you up to 10.
          </p>
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent="#34D399" />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent="#34D399">
            <p className="eyebrow">The take</p>
            <p className="mt-2 font-display text-2xl font-black leading-tight text-white">“{take}”</p>
          </GameCard>
        </div>
      )
    }
    if (myBet) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#34D399">
            <p className="font-bold text-white">Bid locked.</p>
            <p className="mt-1 text-slate-300">
              Your stance and your prediction stay secret until the reveal. The room cannot copy you.
            </p>
            <div className="mt-3">
              <ProgressCount done={Object.keys(st.bets).length} total={activeCount} noun="bids in" accent="#34D399" />
            </div>
          </LockedPanel>
          <GameCard accent="#34D399">
            <p className="eyebrow">Your secret position</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2">
                <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Stance</p>
                <p className={cn('mt-1 text-sm font-black uppercase', myBet.stance === 'agree' ? 'text-mint' : 'text-coral')}>
                  {myBet.stance}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2">
                <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Prediction</p>
                <p className="mt-1 font-display text-lg font-black text-white">{myBet.percent}%</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2">
                <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Stake</p>
                <p className="mt-1 flex items-center justify-center gap-1 font-display text-lg font-black text-amber">
                  <Coins className="h-3.5 w-3.5" /> {myBet.bet}
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">Bankroll: {tokens} tokens.</p>
          </GameCard>
        </div>
      )
    }
    const canBet = tokens >= 10
    return (
      <div className="space-y-3">
        <GameCard accent="#34D399">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Gavel className="h-3.5 w-3.5" /> Place your bet
            </p>
            <div className="flex items-center gap-2">
              <span className="chip border-mint/25 bg-mint/10 text-mint">
                <Coins className="h-3 w-3" /> {tokens}
              </span>
              <ProgressCount done={Object.keys(st.bets).length} total={activeCount} noun="bids in" accent="#34D399" />
            </div>
          </div>
          <p className="mt-2 font-display text-2xl font-black leading-tight text-white sm:text-3xl">“{take}”</p>
        </GameCard>

        <GameCard accent="#34D399">
          <p className="eyebrow">Your vote</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { key: 'agree' as const, label: 'Agree', icon: ThumbsUp, color: '#34D399' },
              { key: 'disagree' as const, label: 'Disagree', icon: ThumbsDown, color: '#FB7185' },
            ]).map((option) => {
              const active = stance === option.key
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    sfx.play('vote')
                    setStance(option.key)
                  }}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-2xl border px-3 py-3 text-sm font-black uppercase tracking-wide transition',
                    active ? 'text-ink' : 'text-slate-300 hover:bg-white/5',
                  )}
                  style={
                    active
                      ? { background: option.color, borderColor: option.color }
                      : { borderColor: `${option.color}44`, background: `${option.color}0d` }
                  }
                  aria-pressed={active}
                >
                  <option.icon className="h-5 w-5" />
                  {option.label}
                </button>
              )
            })}
          </div>

          <div className="mt-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="label mb-0">What % of the room will agree?</p>
                <p className="mt-1 text-[11px] text-slate-500">Your prediction. Your secret weapon.</p>
              </div>
              <p className="font-display text-4xl font-black leading-none text-mint">{percent}%</p>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={percent}
              onChange={(event) => setPercent(Number(event.target.value))}
              className="range mt-3"
              aria-label="Predicted agree percentage"
              style={
                {
                  '--track': `linear-gradient(90deg, #FB7185 0%, #FBBF24 ${percent}%, #34D399 ${percent}%, #34D399 100%)`,
                } as CSSProperties
              }
            />
            <div className="flex justify-between text-[10px] font-bold uppercase tracking-wide text-slate-600">
              <span>Nobody agrees</span>
              <span>Split</span>
              <span>Everyone agrees</span>
            </div>
          </div>

          <div className="mt-5">
            <span className="label">Your stake</span>
            <div className="grid grid-cols-3 gap-2">
              {[10, 25, 50].map((value) => {
                const affordable = value <= tokens
                const active = bet === value
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={!affordable}
                    onClick={() => setBet(value)}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-sm font-black transition',
                      active
                        ? 'border-amber bg-amber text-ink'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25',
                      !affordable && 'cursor-not-allowed opacity-30',
                    )}
                  >
                    <Coins className="h-3.5 w-3.5" /> {value}
                  </button>
                )
              })}
            </div>
            {!canBet ? (
              <p className="mt-2 text-[11px] text-coral">Not enough tokens for the minimum bet. The house tips you next round.</p>
            ) : null}
          </div>

          <button
            type="button"
            className="btn-mint mt-5 w-full"
            disabled={!stance || !canBet || bet > tokens}
            onClick={() => {
              if (!stance) return
              sfx.play('lock')
              send({ type: 'auctionBet', stance, percent, bet })
            }}
          >
            <Lock className="h-4 w-4" /> Lock the bid
          </button>
          <p className="mt-2 text-center text-[10px] text-slate-500">Stance, prediction and stake stay secret until the reveal.</p>
        </GameCard>
      </div>
    )
  }

  if (state.phase === 'REVEAL' && result) {
    const myPayout = result.payouts.find((payout) => payout.playerId === selfId)
    const rows: Array<{ player: Player; playerBet: AuctionBet; payout: AuctionPayout }> = []
    for (const id of st.participants) {
      const player = playerOf(state, id)
      const playerBet = st.bets[id]
      const payout = result.payouts.find((item) => item.playerId === id)
      if (player && playerBet && payout) rows.push({ player, playerBet, payout })
    }
    rows.sort((a, b) => b.payout.delta - a.payout.delta)
    return (
      <div className="space-y-3">
        <GameCard accent="#34D399">
          <p className="eyebrow flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" /> The room has spoken
          </p>
          <p className="mt-1 font-display text-xl font-black leading-snug text-white">“{take}”</p>

          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-6xl font-black leading-none text-mint">{result.percent}%</p>
              <p className="mt-1 text-sm font-bold text-slate-400">of the room agreed</p>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-center text-[10px] font-bold">
              <div className="rounded-xl bg-mint/10 px-2.5 py-1.5 text-mint">
                <p className="text-lg font-black">{result.agree}</p>
                <p className="uppercase tracking-wide">agree</p>
              </div>
              <div className="rounded-xl bg-coral/10 px-2.5 py-1.5 text-coral">
                <p className="text-lg font-black">{result.disagree}</p>
                <p className="uppercase tracking-wide">disagree</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex h-14 overflow-hidden rounded-2xl border border-white/10 bg-ink/60">
            <div
              className="flex items-center justify-start bg-gradient-to-r from-mint/80 to-mint/50 pl-3 text-xs font-black text-ink transition-all duration-1000"
              style={{ width: shown ? `${result.percent}%` : '0%' }}
            >
              {result.percent > 18 ? `${result.percent}%` : ''}
            </div>
            <div
              className="flex flex-1 items-center justify-end bg-gradient-to-l from-coral/80 to-coral/50 pr-3 text-xs font-black text-ink transition-all duration-1000"
            >
              {100 - result.percent > 18 ? `${100 - result.percent}%` : ''}
            </div>
          </div>
          <div className="mt-2 flex justify-between text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <span>Agree</span>
            <span>Disagree</span>
          </div>

          {myPayout ? (
            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">Your read</span>
                <div className="flex items-center gap-2">
                  <PayoutPill payout={myPayout} />
                  <span className="text-[11px] text-slate-400">
                    predicted {myBet?.percent}% · off by {myPayout.distance}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                {myPayout.hit === 'triple'
                  ? 'Exact hit. Triple payout. You read the room like a spreadsheet whisperer.'
                  : myPayout.hit === 'double'
                    ? 'Within 5%. Double payout. Very respectable.'
                    : 'Outside the zone. The stake is gone, but the memory remains.'}
              </p>
            </div>
          ) : null}
        </GameCard>

        <GameCard accent="#34D399">
          <div className="flex items-center justify-between">
            <p className="eyebrow">The full auction board</p>
            <span className="chip px-2 py-0.5 text-[10px]">bankrolls update instantly</span>
          </div>
          <div className="mt-3 space-y-1.5">
            {rows.map(({ player, playerBet, payout }) => (
              <div
                key={player.id}
                className={cn(
                  'flex flex-wrap items-center gap-2 rounded-xl px-2.5 py-2',
                  player.id === selfId ? 'bg-white/[0.07]' : 'bg-white/[0.02]',
                )}
              >
                <Avatar id={player.avatar} color={player.color} size="xs" />
                <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-200">{player.name}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase',
                    playerBet.stance === 'agree' ? 'bg-mint/15 text-mint' : 'bg-coral/15 text-coral',
                  )}
                >
                  {playerBet.stance}
                </span>
                <span className="w-12 text-right text-[11px] text-slate-400">{playerBet.percent}%</span>
                <span className="w-14 text-right text-[10px] text-slate-500">
                  {playerBet.bet} staked
                </span>
                <PayoutPill payout={payout} />
                <span className="w-12 text-right font-display text-sm font-black text-white">{player.score}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
            <span className="chip px-2 py-0.5 text-[10px]">
              <Sparkles className="h-3 w-3 text-amber" /> ±5%: double
            </span>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Sparkles className="h-3 w-3 text-mint" /> exact: triple
            </span>
            <span className="chip px-2 py-0.5 text-[10px]">
              <Send className="h-3 w-3 text-slate-400" /> final column: tokens left
            </span>
          </div>
        </GameCard>
      </div>
    )
  }

  return null
}
