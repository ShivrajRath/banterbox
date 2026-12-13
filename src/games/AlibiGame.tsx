import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquareQuote,
  Search,
  ShieldAlert,
  Skull,
  Vote,
  XCircle,
} from 'lucide-react'
import type { PartyAction, PartyState, Player } from '../types'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { Avatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint, Waiting } from './shared'

function playerOf(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function Passphrase({ phrase, accent = '#A78BFA' }: { phrase: string; accent?: string }) {
  const words = phrase.split(' ')
  return (
    <div className="flex flex-wrap gap-1.5">
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="rounded-xl border px-2.5 py-1.5 font-display text-base font-black tracking-tight text-white"
          style={{ borderColor: `${accent}44`, background: `${accent}18` }}
        >
          {word}
        </span>
      ))}
    </div>
  )
}

export function AlibiGame({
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
  const st = state.alibi
  const [text, setText] = useState('')
  const [suspect, setSuspect] = useState<string | null>(null)

  useEffect(() => {
    setText('')
    setSuspect(null)
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL' && st?.results) {
      if (st.results.some((result) => result.caught)) burstConfetti()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  const amParticipant = st?.participants.includes(selfId) ?? false
  const isImpostor = st?.impostors.includes(selfId) ?? false
  const myAlibi = st?.alibis[selfId]
  const myVote = st?.votes[selfId]
  const alive = useMemo(
    () => (st ? st.participants.filter((id) => playerOf(state, id)) : []),
    [st, state.players],
  )

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent="#A78BFA">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5" /> The scene
            </p>
            <span className="chip px-2.5 py-1 text-[10px]">
              <Skull className="h-3 w-3 text-coral" /> {st.impostors.length} impostor{st.impostors.length === 1 ? '' : 's'} · {alive.length} players
            </span>
          </div>
          <h2 className="mt-2 font-display text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
            {st.card.scenario}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Everyone has an alibi. One of you was never supposed to be there.
          </p>
        </GameCard>

        {amParticipant ? (
          isImpostor ? (
            <GameCard accent="#FB7185">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-coral/15 text-coral">
                  <EyeOff className="h-6 w-6" />
                </span>
                <div>
                  <p className="font-display text-2xl font-black text-coral">YOU ARE THE IMPOSTOR — Blend in!</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">
                    You do not know the secret passphrase. Invent an alibi that sounds normal, keep it vague, and do
                    not overcommit to a detail. If you evade the vote, you score big.
                  </p>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-coral/20 bg-ink/40 px-3 py-2 text-xs text-rose-200">
                Listen for the survivors’ shared detail during the discussion. Guess it, and you can bluff with it.
              </div>
            </GameCard>
          ) : (
            <GameCard accent="#A78BFA">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-violet-300" />
                <p className="eyebrow !text-violet-300">Your secret passphrase</p>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Work all three words into your alibi naturally. Do not quote it like a shopping list.
              </p>
              <div className="mt-3">
                <Passphrase phrase={st.card.passphrase} />
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldAlert className="h-3.5 w-3.5" /> The impostor sees the scene, but not these words.
              </p>
            </GameCard>
          )
        ) : (
          <SpectatorHint />
        )}

        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent="#A78BFA" />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent="#A78BFA">
            <p className="eyebrow">The scene</p>
            <p className="mt-2 font-display text-2xl font-black text-white">{st.card.scenario}</p>
            <Waiting accent="#A78BFA" text="Alibis are being invented. You’ll join the next round." />
          </GameCard>
        </div>
      )
    }
    if (myAlibi) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#A78BFA">
            <p className="font-bold text-white">Alibi submitted.</p>
            <p className="mt-1 text-slate-300">
              During the discussion, read this aloud. Say it with the confidence of someone who was definitely there.
            </p>
            <div className="mt-3">
              <ProgressCount
                done={Object.keys(st.alibis).length}
                total={alive.length}
                noun="alibis in"
                accent="#A78BFA"
              />
            </div>
          </LockedPanel>
          <GameCard accent="#A78BFA">
            <div className="flex flex-wrap gap-1.5">
              {isImpostor ? (
                <span className="chip border-coral/30 bg-coral/10 text-coral">
                  <EyeOff className="h-3 w-3" /> Impostor
                </span>
              ) : (
                <span className="chip border-violet-400/30 bg-violet-400/10 text-violet-200">
                  <KeyRound className="h-3 w-3" /> Survivor
                </span>
              )}
              <span className="chip">{alive.length} players</span>
            </div>
            <p className="mt-3 font-display text-xl font-black leading-snug text-white">“{myAlibi}”</p>
          </GameCard>
        </div>
      )
    }
    return (
      <GameCard accent="#A78BFA">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Your alibi</p>
            <p className="mt-1 text-sm text-slate-400">One sentence. Keep it specific enough to be useful.</p>
          </div>
          <ProgressCount done={Object.keys(st.alibis).length} total={alive.length} noun="alibis in" accent="#A78BFA" />
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-ink/50 p-3">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">The scene</p>
          <p className="mt-1 font-display text-lg font-black leading-snug text-white">{st.card.scenario}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {isImpostor ? (
              <span className="chip border-coral/30 bg-coral/10 text-[10px] text-coral">
                <EyeOff className="h-3 w-3" /> You are the impostor
              </span>
            ) : (
              <span className="chip border-violet-400/30 bg-violet-400/10 text-[10px] text-violet-200">
                <KeyRound className="h-3 w-3" /> Passphrase: {st.card.passphrase}
              </span>
            )}
          </div>
        </div>

        <label className="label mt-4" htmlFor="alibi-input">
          What were you doing?
        </label>
        <textarea
          id="alibi-input"
          className="input min-h-[6rem] resize-none"
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, 190))}
          placeholder="I was three aisles away, calmly defending the snack table…"
          maxLength={190}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">{text.length}/190</span>
          <span className="text-[11px] text-slate-500">
            {isImpostor ? 'No passphrase. Use charm.' : 'Use all three passphrase words.'}
          </span>
        </div>
        <button
          type="button"
          className="btn-mint mt-4 w-full sm:w-auto"
          disabled={text.trim().length < 8}
          onClick={() => {
            sfx.play('lock')
            send({ type: 'alibiSubmit', text })
          }}
        >
          <Lock className="h-4 w-4" /> Lock alibi
        </button>
      </GameCard>
    )
  }

  if (state.phase === 'VOTE') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <Waiting accent="#A78BFA" text="The room is discussing and voting. The reveal is next." />
        </div>
      )
    }
    if (myVote) {
      const target = playerOf(state, myVote)
      return (
        <div className="space-y-3">
          <LockedPanel accent="#A78BFA">
            <p className="font-bold text-white">Vote locked.</p>
            <p className="mt-1 text-slate-300">
              You accused <strong className="text-white">{target?.name ?? 'someone'}</strong>. The room will reveal the
              truth together.
            </p>
            <div className="mt-3">
              <ProgressCount done={Object.keys(st.votes).length} total={alive.length} noun="votes in" accent="#A78BFA" />
            </div>
          </LockedPanel>
          <GameCard accent="#A78BFA">
            <div className="flex flex-wrap gap-1.5">
              {isImpostor ? (
                <span className="chip border-coral/30 bg-coral/10 text-coral">
                  <EyeOff className="h-3 w-3" /> Impostor
                </span>
              ) : (
                <span className="chip border-violet-400/30 bg-violet-400/10 text-violet-200">
                  <KeyRound className="h-3 w-3" /> Survivor
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {isImpostor
                ? 'You voted for a survivor. Now look innocent.'
                : 'You voted as a survivor. Now hope the room listened.'}
            </p>
            {myAlibi ? <p className="mt-2 text-sm italic text-slate-500">“{myAlibi}”</p> : null}
          </GameCard>
        </div>
      )
    }
    const options = alive.filter((id) => id !== selfId)
    return (
      <div className="space-y-3">
        <GameCard accent="#A78BFA">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <MessageSquareQuote className="h-3.5 w-3.5" /> Discussion
              </p>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-400">
                Read your alibi out loud. Survivors: work the passphrase into the conversation. Everyone: find the
                person who is improvising.
              </p>
            </div>
            <ProgressCount done={Object.keys(st.votes).length} total={alive.length} noun="votes in" accent="#A78BFA" />
          </div>
          <div className="mt-3 rounded-2xl border border-white/10 bg-ink/50 p-3">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">The scene</p>
            <p className="mt-1 font-display text-lg font-black leading-snug text-white">{st.card.scenario}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {isImpostor ? (
                <span className="chip border-coral/30 bg-coral/10 text-[10px] text-coral">
                  <EyeOff className="h-3 w-3" /> You are the impostor
                </span>
              ) : (
                <>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Passphrase</span>
                  <Passphrase phrase={st.card.passphrase} />
                </>
              )}
            </div>
          </div>
          {myAlibi ? (
            <p className="mt-3 text-sm text-slate-300">
              <span className="text-[10px] font-black uppercase tracking-wide text-slate-500">Your alibi</span>
              <br />
              <em className="text-slate-200">“{myAlibi}”</em>
            </p>
          ) : null}
        </GameCard>

        <GameCard accent="#A78BFA">
          <p className="eyebrow flex items-center gap-1.5">
            <Vote className="h-3.5 w-3.5" /> Cast your suspect vote
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {options.map((id) => {
              const player = playerOf(state, id)
              if (!player) return null
              const active = suspect === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    sfx.play('vote')
                    setSuspect(id)
                  }}
                  className={cn(
                    'flex items-center gap-2 rounded-2xl border p-2.5 text-left transition',
                    active
                      ? 'border-coral/60 bg-coral/10 ring-2 ring-coral/20'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                  )}
                  aria-pressed={active}
                >
                  <Avatar id={player.avatar} color={player.color} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-200">{player.name}</span>
                  <span
                    className={cn('h-4 w-4 shrink-0 rounded-full border-2', active ? 'border-coral bg-coral' : 'border-white/20')}
                  />
                </button>
              )
            })}
          </div>
          {options.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">There is nobody else to suspect. Awkward.</p>
          ) : null}
          <button
            type="button"
            className="btn-mint mt-4 w-full"
            disabled={!suspect}
            onClick={() => {
              if (!suspect) return
              sfx.play('lock')
              send({ type: 'alibiVote', suspectId: suspect })
            }}
          >
            <Lock className="h-4 w-4" /> Lock in my suspect
          </button>
        </GameCard>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const results = st.results ?? []
    const anyCaught = results.some((result) => result.caught)
    const myAwarded = results.find((result) => result.suspectId === selfId)
    return (
      <div className="space-y-3">
        <GameCard accent={anyCaught ? '#34D399' : '#FB7185'}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">The impostor reveal</p>
              <h2 className="mt-1 font-display text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">
                {anyCaught ? 'Caught in the act.' : 'Slipped away.'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {st.impostors
                  .map((id) => playerOf(state, id)?.name ?? 'Someone')
                  .join(' & ')}{' '}
                {st.impostors.length === 1 ? 'was' : 'were'} the impostor{st.impostors.length === 1 ? '' : 's'}.
              </p>
            </div>
            <span
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-2xl',
                anyCaught ? 'bg-mint/15 text-mint' : 'bg-coral/15 text-coral',
              )}
            >
              {anyCaught ? <CheckCircle2 className="h-6 w-6" /> : <Skull className="h-6 w-6" />}
            </span>
          </div>
          <div className="mt-4 rounded-2xl border border-white/10 bg-ink/50 p-3">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">The passphrase was</p>
            <div className="mt-2">
              <Passphrase phrase={st.card.passphrase} accent={anyCaught ? '#34D399' : '#A78BFA'} />
            </div>
          </div>
          {myAwarded ? (
            <p className="mt-3 text-xs text-coral">
              You were the impostor. Your ticket out was worth +{myAwarded.points} points.
            </p>
          ) : null}
        </GameCard>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {st.impostors.map((id) => {
            const player = playerOf(state, id)
            const result = results.find((item) => item.suspectId === id)
            if (!player || !result) return null
            return (
              <GameCard key={id} accent={result.caught ? '#34D399' : '#FB7185'}>
                <div className="flex items-center gap-2.5">
                  <Avatar id={player.avatar} color={player.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">{player.name}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">The impostor</p>
                  </div>
                  <span
                    className={cn(
                      'rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-wide',
                      result.caught ? 'bg-mint/15 text-mint' : 'bg-coral/15 text-coral',
                    )}
                  >
                    {result.caught ? 'Caught' : 'Escaped'}
                  </span>
                </div>
                <p className="mt-3 text-sm italic leading-relaxed text-slate-300">
                  “{st.alibis[id] || 'No alibi. Extremely suspicious.'}”
                </p>
                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">{result.votes} vote{result.votes === 1 ? '' : 's'} against</span>
                  <span className={result.caught ? 'text-mint' : 'text-coral'}>
                    {result.caught ? 'No points' : `+${result.points} points`}
                  </span>
                </div>
              </GameCard>
            )
          })}
        </div>

        <GameCard accent="#A78BFA">
          <p className="eyebrow">All the alibis</p>
          <div className="mt-3 space-y-2">
            {alive.map((id) => {
              const player = playerOf(state, id)
              if (!player) return null
              const imp = st.impostors.includes(id)
              const voter = Object.entries(st.votes).find(([, target]) => target === id)?.[0]
              return (
                <div
                  key={id}
                  className={cn(
                    'rounded-2xl border p-3',
                    imp ? 'border-coral/30 bg-coral/[0.06]' : 'border-white/10 bg-white/[0.03]',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Avatar id={player.avatar} color={player.color} size="xs" />
                    <span className="text-xs font-bold text-white">{player.name}</span>
                    {imp ? (
                      <span className="rounded-full bg-coral/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-coral">
                        impostor
                      </span>
                    ) : (
                      <span className="rounded-full bg-violet-400/10 px-1.5 py-0.5 text-[9px] font-black uppercase text-violet-300">
                        survivor
                      </span>
                    )}
                    {voter ? (
                      <span className="ml-auto text-[10px] text-slate-500">
                        voted by {playerOf(state, voter)?.name ?? 'someone'}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 pl-10 text-sm leading-relaxed text-slate-300">
                    “{st.alibis[id] || 'Said absolutely nothing.'}”
                  </p>
                </div>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
            <span className="chip px-2 py-0.5 text-[10px]">
              <XCircle className="h-3 w-3 text-coral" /> Caught: correct voters +3
            </span>
            <span className="chip px-2 py-0.5 text-[10px]">
              <CheckCircle2 className="h-3 w-3 text-mint" /> Escaped: impostor +6
            </span>
          </div>
        </GameCard>
      </div>
    )
  }

  return null
}
