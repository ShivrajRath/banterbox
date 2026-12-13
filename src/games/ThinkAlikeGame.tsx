import { useEffect, useMemo, useState } from 'react'
import { Brain, Check, Lock, Sparkles, Users } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { THINK_ALIKE_PROMPTS } from './decks'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#60A5FA'

export function ThinkAlikeGame({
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
  const st = state.thinkAlike
  const [value, setValue] = useState('')

  useEffect(() => {
    setValue('')
  }, [state.round])

  const prompt = st ? THINK_ALIKE_PROMPTS[st.promptIndex] : undefined
  const groups = useMemo(() => st?.groups ?? [], [st?.groups])

  useEffect(() => {
    if (state.phase !== 'REVEAL' || !st?.groups) return
    if (st.groups.some((group) => group.members.length > 1)) burstConfetti()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  if (!st || !prompt) return null

  const present = st.participants.filter((id) => state.players.some((player) => player.id === id))
  const amParticipant = st.participants.includes(selfId)
  const myAnswer = st.answers[selfId]
  const answeredCount = present.filter((id) => st.answers[id] !== undefined).length
  const trimmed = value.trim()

  const promptPlate = (
    <div className="rounded-2xl border border-white/10 bg-ink/50 px-4 py-5 text-center">
      <p className="font-display text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl">
        {prompt.prompt}
      </p>
    </div>
  )

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Brain className="h-3.5 w-3.5" /> Today’s prompt
            </p>
            <span className="chip px-2.5 py-1 text-[10px]">
              <Users className="h-3 w-3" /> {present.length} answering
            </span>
          </div>
          <div className="mt-3">{promptPlate}</div>
          <p className="mt-3 text-center text-sm leading-relaxed text-slate-400">
            Write the answer you think most of the room will write. Not your favourite. Theirs.
          </p>
        </GameCard>

        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { title: 'One other player matches', body: '+1 point', color: '#34D399' },
            { title: 'Two match', body: '+2 points', color: '#FBBF24' },
            { title: 'Three or more match', body: '+3 points', color: ACCENT },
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

  if (state.phase === 'INPUT') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent={ACCENT}>
            {promptPlate}
            <p className="mt-3 text-sm text-slate-400">The room is guessing what the room will say.</p>
          </GameCard>
        </div>
      )
    }

    if (myAnswer) {
      return (
        <div className="space-y-3">
          <LockedPanel accent={ACCENT}>
            <p className="font-bold text-white">Answer locked.</p>
            <p className="mt-1 text-slate-300">
              No edits and no hints. We group the answers at the reveal.
            </p>
            <div className="mt-3">
              <ProgressCount done={answeredCount} total={present.length} noun="answers in" accent={ACCENT} />
            </div>
          </LockedPanel>
          <GameCard accent={ACCENT}>
            <p className="eyebrow">Your answer</p>
            <p className="mt-2 font-display text-2xl font-black text-white">“{myAnswer}”</p>
            <p className="mt-3 text-[11px] text-slate-500">
              {answeredCount} of {present.length} answers are in.
            </p>
          </GameCard>
        </div>
      )
    }

    return (
      <GameCard accent={ACCENT}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow flex items-center gap-1.5">
            <Brain className="h-3.5 w-3.5" /> Think like the room
          </p>
          <ProgressCount done={answeredCount} total={present.length} noun="answers in" accent={ACCENT} />
        </div>
        <div className="mt-3">{promptPlate}</div>
        <label className="label mt-4" htmlFor="think-alike-input">
          Your answer — short and obvious wins
        </label>
        <input
          id="think-alike-input"
          className="input text-lg"
          value={value}
          onChange={(event) => setValue(event.target.value.slice(0, 60))}
          placeholder="Type the answer you expect the room to give"
          maxLength={60}
          autoComplete="off"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && trimmed.length >= 2) {
              sfx.play('lock')
              send({ type: 'thinkAlikeAnswer', text: trimmed })
            }
          }}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">{value.length}/60 · one or two words is plenty</span>
          <button
            type="button"
            className="btn-primary"
            disabled={trimmed.length < 2}
            onClick={() => {
              sfx.play('lock')
              send({ type: 'thinkAlikeAnswer', text: trimmed })
            }}
          >
            <Lock className="h-4 w-4" /> Lock answer
          </button>
        </div>
      </GameCard>
    )
  }

  if (state.phase === 'REVEAL') {
    const myGroup = groups.find((group) => group.members.includes(selfId))
    const matches = groups.filter((group) => group.members.length > 1)
    const solos = groups.filter((group) => group.members.length === 1)
    const biggest = matches[0]

    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5" /> {prompt.prompt}
              </p>
              <p className="mt-1 font-display text-2xl font-black leading-tight text-white sm:text-3xl">
                {biggest
                  ? `${biggest.members.length} players said “${biggest.label}”`
                  : 'Nobody thought alike. Painful.'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-center">
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Your round</p>
              <p className={cn('font-display text-2xl font-black', myGroup?.points ? 'text-mint' : 'text-slate-500')}>
                +{myGroup?.points ?? 0}
              </p>
            </div>
          </div>

          {matches.length ? (
            <div className="mt-4 space-y-2">
              {matches.map((group) => (
                <div
                  key={group.key}
                  className={cn(
                    'rounded-2xl border p-3',
                    group.members.includes(selfId) ? 'border-blue-400/50 bg-blue-400/10' : 'border-white/10 bg-white/[0.03]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm font-black text-white">“{group.label}”</p>
                    <span className="chip border-mint/25 bg-mint/10 px-2 py-0.5 text-[10px] text-mint">
                      +{group.points} each
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {group.members.map((id) => {
                      const player = state.players.find((item) => item.id === id)
                      if (!player) return null
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 py-0.5 pl-1 pr-2 text-[10px] font-bold text-slate-300"
                        >
                          <PlayerAvatar player={player} size="xs" />
                          {player.name}
                          {id === selfId ? <Check className="h-3 w-3 text-blue-300" /> : null}
                        </span>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">Solo answers</p>
            {solos.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {solos.map((group) => {
                  const player = state.players.find((item) => item.id === group.members[0])
                  return (
                    <span
                      key={group.key}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[10px] font-semibold',
                        group.members.includes(selfId)
                          ? 'border-coral/35 bg-coral/10 text-rose-200'
                          : 'border-white/10 bg-white/5 text-slate-400',
                      )}
                    >
                      {group.label}
                      <span className="ml-1.5 text-[9px] uppercase text-slate-500">{player?.name ?? 'unknown'}</span>
                    </span>
                  )
                })}
              </div>
            ) : (
              <p className="mt-2 text-[11px] text-slate-500">Every answer found a partner. Beautiful.</p>
            )}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-500">
            <Sparkles className="h-3 w-3 text-blue-300" /> One point for each player who matched, up to 3.
          </p>
        </GameCard>
      </div>
    )
  }

  return null
}
