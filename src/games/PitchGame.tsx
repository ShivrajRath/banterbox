import { useEffect, useMemo, useState } from 'react'
import { Banknote, Flame, Lock, Quote, Send, Trophy, Wrench } from 'lucide-react'
import type { PartyAction, PartyState, PitchBadge, Player } from '../types'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { Avatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint, Waiting } from './shared'

const BADGES: Array<{
  key: PitchBadge
  label: string
  short: string
  color: string
  icon: typeof Banknote
}> = [
  { key: 'fundable', label: 'Most Fundable', short: 'Fundable', color: '#FBBF24', icon: Banknote },
  { key: 'unhinged', label: 'Most Unhinged', short: 'Unhinged', color: '#FB7185', icon: Flame },
  { key: 'useful', label: 'Secretly Useful', short: 'Useful', color: '#34D399', icon: Wrench },
]

function playerOf(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function BadgeTag({ badge, small = false }: { badge: PitchBadge; small?: boolean }) {
  const meta = BADGES.find((item) => item.key === badge) ?? BADGES[0]
  const Icon = meta.icon
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-black uppercase tracking-wide',
        small ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]',
      )}
      style={{ color: meta.color, background: `${meta.color}18`, border: `1px solid ${meta.color}33` }}
    >
      <Icon className="h-3 w-3" /> {meta.label}
    </span>
  )
}

export function PitchGame({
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
  const st = state.pitch
  const [selected, setSelected] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [ballot, setBallot] = useState<Partial<Record<PitchBadge, string>>>({})

  useEffect(() => {
    setSelected(null)
    setText('')
    setBallot({})
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL' && st?.awards) {
      if (st.awards.some((award) => award.playerId === selfId && award.points > 0)) burstConfetti()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  const myOptions = st?.options[selfId] ?? []
  const mySubmission = st?.submissions[selfId]
  const amParticipant = st?.participants.includes(selfId) ?? false
  const order = useMemo(() => st?.order ?? [], [st])
  const assigned = BADGES.filter((badge) => ballot[badge.key]).length
  const allAssigned = assigned === 3

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent="#FB7185">
          <p className="eyebrow">The brief</p>
          <h2 className="mt-1 font-display text-3xl font-black tracking-tight text-white">
            Two cursed briefs.
            <br />
            <span className="text-coral">One beautiful pitch.</span>
          </h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Product</p>
              <p className="mt-1 text-sm font-bold text-slate-200">A smart water bottle</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">Constraint</p>
              <p className="mt-1 text-sm font-bold text-slate-200">Must be delivered by drone</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Pick one of your two pairs and write a one-sentence pitch. Then the room awards three badges to three
            different pitches. Each badge is worth 2 points.
          </p>
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent="#FB7185" />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent="#FB7185">
            <Waiting accent="#FB7185" text="Founders are drafting their pitches. You can join the vote when the reveal happens." />
          </GameCard>
        </div>
      )
    }
    if (mySubmission) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#FB7185">
            <p className="font-bold text-white">Pitch submitted.</p>
            <p className="mt-1 text-slate-300">The investors are pretending to read it carefully.</p>
            <div className="mt-3">
              <ProgressCount
                done={Object.keys(st.submissions).length}
                total={st.participants.filter((id) => playerOf(state, id)).length}
                noun="pitches in"
                accent="#FB7185"
              />
            </div>
          </LockedPanel>
          <GameCard accent="#FB7185">
            <div className="flex flex-wrap gap-1.5">
              <span className="chip border-coral/30 bg-coral/10 text-coral">{mySubmission.product}</span>
              <span className="chip">{mySubmission.constraint}</span>
            </div>
            <p className="mt-3 font-display text-xl font-black leading-snug text-white">“{mySubmission.text}”</p>
          </GameCard>
        </div>
      )
    }
    if (!myOptions.length) {
      return (
        <GameCard accent="#FB7185">
          <p className="text-sm text-slate-400">You do not have a brief for this round. You can still vote in the next phase.</p>
        </GameCard>
      )
    }
    return (
      <GameCard accent="#FB7185">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Choose your brief</p>
            <p className="mt-1 text-sm text-slate-400">One sentence. Make it sound like a real company.</p>
          </div>
          <ProgressCount
            done={Object.keys(st.submissions).length}
            total={st.participants.filter((id) => playerOf(state, id)).length}
            noun="pitches in"
            accent="#FB7185"
          />
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {myOptions.map((option, index) => {
            const active = selected === index
            return (
              <button
                key={`${option.product}-${index}`}
                type="button"
                onClick={() => setSelected(index)}
                className={cn(
                  'rounded-2xl border p-3 text-left transition',
                  active
                    ? 'border-coral/60 bg-coral/10 ring-2 ring-coral/20'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">Brief {index + 1}</span>
                  <span
                    className={cn('h-4 w-4 rounded-full border-2', active ? 'border-coral bg-coral' : 'border-white/20')}
                  />
                </div>
                <p className="mt-2 text-sm font-bold leading-snug text-white">{option.product}</p>
                <p className="mt-1 text-xs leading-snug text-coral">+ {option.constraint}</p>
              </button>
            )
          })}
        </div>

        <label className="label mt-4" htmlFor="pitch-sentence">
          Your one-sentence pitch
        </label>
        <textarea
          id="pitch-sentence"
          className="input min-h-[6rem] resize-none"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, 190))}
          placeholder="It’s a smart water bottle, but the drone drops it from a height that builds character…"
          maxLength={190}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">{text.length}/190</span>
          <span className="text-[11px] text-slate-500">One sentence is the whole assignment.</span>
        </div>
        <button
          type="button"
          className="btn-primary mt-4 w-full sm:w-auto"
          disabled={selected === null || text.trim().length < 8}
          onClick={() => {
            if (selected === null) return
            sfx.play('lock')
            send({ type: 'pitchSubmit', optionIndex: selected, text })
          }}
        >
          <Send className="h-4 w-4" /> Send pitch
        </button>
      </GameCard>
    )
  }

  if (state.phase === 'VOTE') {
    const myBallot = st.ballots[selfId]
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <Waiting accent="#FB7185" text="The room is awarding badges. Watch the authors get exposed in the reveal." />
        </div>
      )
    }
    if (myBallot) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#FB7185">
            <p className="font-bold text-white">Badges delivered.</p>
            <p className="mt-1 text-slate-300">No author names were harmed in this vote.</p>
            <div className="mt-3 space-y-1.5">
              {BADGES.map((badge) => {
                const index = st.order.indexOf(myBallot[badge.key])
                return (
                  <div key={badge.key} className="flex items-center justify-between gap-2 rounded-xl bg-ink/40 px-2.5 py-1.5">
                    <BadgeTag badge={badge.key} small />
                    <span className="text-xs font-bold text-slate-300">
                      {index >= 0 ? `Pitch #${index + 1}` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="mt-3">
              <ProgressCount
                done={Object.keys(st.ballots).length}
                total={st.participants.filter((id) => st.submissions[id]).length}
                noun="votes in"
                accent="#FB7185"
              />
            </div>
          </LockedPanel>
        </div>
      )
    }
    if (order.length < 3) {
      return (
        <GameCard accent="#FB7185">
          <p className="eyebrow">Not enough pitches</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            This game needs at least 3 pitches to hand out three badges. Let the timer run, or add bots and play the
            next round.
          </p>
        </GameCard>
      )
    }
    return (
      <div className="space-y-3">
        <GameCard accent="#FB7185">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Anonymous pitch gallery</p>
              <p className="mt-1 text-sm text-slate-400">Award each badge to a different pitch.</p>
            </div>
            <span className="chip">{assigned}/3 badges</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {BADGES.map((badge) => {
              const Icon = badge.icon
              const target = ballot[badge.key]
              const index = target ? order.indexOf(target) : -1
              return (
                <div key={badge.key} className="rounded-xl border border-white/10 bg-ink/40 px-2.5 py-2">
                  <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide" style={{ color: badge.color }}>
                    <Icon className="h-3 w-3" /> {badge.short}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-300">{index >= 0 ? `Pitch #${index + 1}` : 'Unassigned'}</p>
                </div>
              )
            })}
          </div>
        </GameCard>

        <div className="space-y-2.5">
          {order.map((pitchId, index) => {
            const submission = st.submissions[pitchId]
            const player = playerOf(state, pitchId)
            if (!submission || !player) return null
            const mine = pitchId === selfId
            const selfVoteBlocked = mine && order.length >= 4
            return (
              <GameCard key={pitchId} accent="#FB7185">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-coral/10 px-2 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-coral">
                    Pitch #{index + 1}
                  </span>
                  {mine ? <span className="chip px-2 py-0.5 text-[9px]">Your pitch</span> : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip px-2 py-0.5 text-[10px]">{submission.product}</span>
                  <span className="chip px-2 py-0.5 text-[10px]">{submission.constraint}</span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-100">{submission.text}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {BADGES.map((badge) => {
                    const Icon = badge.icon
                    const active = ballot[badge.key] === pitchId
                    return (
                      <button
                        key={badge.key}
                        type="button"
                        disabled={selfVoteBlocked}
                        onClick={() => {
                          sfx.play('vote')
                          setBallot((prev) => {
                            const next = { ...prev }
                            for (const item of BADGES) {
                              if (next[item.key] === pitchId) delete next[item.key]
                            }
                            next[badge.key] = pitchId
                            return next
                          })
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide transition',
                          active ? 'text-ink' : 'text-slate-400 hover:text-white',
                          selfVoteBlocked && 'cursor-not-allowed opacity-35',
                        )}
                        style={
                          active
                            ? { background: badge.color, borderColor: badge.color }
                            : { borderColor: `${badge.color}44`, background: `${badge.color}0d` }
                        }
                        title={selfVoteBlocked ? 'You cannot vote for your own pitch in a room this size.' : badge.label}
                      >
                        <Icon className="h-3 w-3" /> {badge.short}
                      </button>
                    )
                  })}
                </div>
              </GameCard>
            )
          })}
        </div>

        <button
          type="button"
          className="btn-primary w-full"
          disabled={!allAssigned}
          onClick={() => {
            if (!allAssigned) return
            sfx.play('lock')
            send({
              type: 'pitchBallot',
              ballot: {
                fundable: ballot.fundable as string,
                unhinged: ballot.unhinged as string,
                useful: ballot.useful as string,
              },
            })
          }}
        >
          <Lock className="h-4 w-4" /> Send badges
        </button>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const awards = [...(st.awards ?? [])].sort((a, b) => b.points - a.points)
    const winner = awards[0]
    const myAward = awards.find((award) => award.playerId === selfId)
    return (
      <div className="space-y-3">
        <GameCard accent="#FB7185">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5" /> The author reveal
              </p>
              <h2 className="mt-1 font-display text-3xl font-black tracking-tight text-white">
                {winner && winner.points > 0
                  ? `${playerOf(state, winner.playerId)?.name ?? 'Someone'} wins the badge battle.`
                  : 'The badges found no home.'}
              </h2>
            </div>
            <span className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-center">
              <span className="block text-[9px] font-black uppercase tracking-wide text-slate-500">Your haul</span>
              <span className="font-display text-2xl font-black text-coral">{myAward?.points ?? 0}</span>
            </span>
          </div>
        </GameCard>

        {order.length === 0 ? (
          <GameCard accent="#FB7185">
            <p className="text-sm text-slate-400">No pitches were submitted. The investors went to lunch.</p>
          </GameCard>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {order.map((pitchId) => {
              const submission = st.submissions[pitchId]
              const player = playerOf(state, pitchId)
              if (!submission || !player) return null
              const award = awards.find((item) => item.playerId === pitchId)
              return (
                <GameCard key={pitchId} accent="#FB7185" className="flex flex-col">
                  <div className="flex items-center gap-2.5">
                    <Avatar id={player.avatar} color={player.color} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-white">{player.name}</p>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Author revealed</p>
                    </div>
                    <span className="font-display text-lg font-black text-coral">+{award?.points ?? 0}</span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-200">“{submission.text}”</p>
                  <div className="mt-auto pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="chip px-2 py-0.5 text-[9px]">{submission.product}</span>
                      <span className="chip px-2 py-0.5 text-[9px]">{submission.constraint}</span>
                    </div>
                    {award?.badges.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {award.badges.map((badge) => (
                          <BadgeTag key={badge} badge={badge} small />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </GameCard>
              )
            })}
          </div>
        )}

        <GameCard accent="#FB7185">
          <p className="eyebrow flex items-center gap-1.5">
            <Quote className="h-3.5 w-3.5" /> The votes
          </p>
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {Object.entries(st.ballots).map(([voterId, vote]) => {
              const voter = playerOf(state, voterId)
              if (!voter) return null
              return (
                <div key={voterId} className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/[0.03] px-2.5 py-2">
                  <span className="text-xs font-bold text-slate-300">{voter.name}</span>
                  <span className="text-[10px] text-slate-600">→</span>
                  {BADGES.map((badge) => {
                    const targetIndex = st.order.indexOf(vote[badge.key])
                    return (
                      <span key={badge.key} className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] font-bold" style={{ color: badge.color }}>
                        {badge.short} #{targetIndex + 1}
                      </span>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </GameCard>
      </div>
    )
  }

  return null
}
