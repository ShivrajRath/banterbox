import { useEffect, useMemo, useState } from 'react'
import { Check, Eye, Fingerprint, Lightbulb, Link2, Lock, Search, Star, Trophy } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import {
  DOSSIER_EAGLE_POINTS,
  DOSSIER_MYSTERY_POINTS,
  dossierAuthors,
  dossierBoardComplete,
  dossierGuess,
  dossierRightIds,
  dossierTargets,
} from './engine'
import { DOSSIER_FACT_MAX, DOSSIER_GHOST_MAX_PLAYERS, DOSSIER_SPARKS } from './dossierDecks'
import { DOSSIER_LINK_SECONDS, DOSSIER_WRITE_SECONDS } from './timers'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#7C3AED'

export function DossierGame({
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
  const st = state.dossier
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [spark, setSpark] = useState(0)
  const [activeFact, setActiveFact] = useState<number | null>(null)

  const present = useMemo(
    () => (st ? st.participants.filter((id) => state.players.some((player) => player.id === id)) : []),
    [st, state.players],
  )
  const authors = useMemo(() => (st ? dossierAuthors(st) : []), [st])

  useEffect(() => {
    setDraft('')
    setEditing(false)
    setSpark(0)
    setActiveFact(null)
  }, [state.round])

  useEffect(() => {
    setActiveFact(null)
  }, [st?.stage])

  // The truth for one fact is worth a small celebration when you read it right.
  useEffect(() => {
    if (!st || state.phase !== 'REVEAL' || st.revealStep !== 'TRUTH') return
    if (dossierRightIds(st, present, st.revealIndex).includes(selfId)) burstConfetti()
  }, [state.phase, st?.revealIndex, st?.revealStep])

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <Fingerprint className="h-3.5 w-3.5" /> A sample card
          </p>
          <div className="mt-3 rounded-2xl border border-slate-900/10 bg-white/80 p-4">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Fact #1</p>
            <p className="mt-1 font-display text-lg font-black leading-snug text-slate-900">
              “I once crashed a wedding in Italy by accident.”
            </p>
            <p className="mt-2 text-xs text-slate-500">The room has to work out who that is.</p>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Every player writes one true fact about themselves. Every fact goes out with no name on it, and the
            room matches each fact to a teammate.
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {DOSSIER_WRITE_SECONDS} seconds to write, {DOSSIER_LINK_SECONDS} seconds to match, then one reveal
            per fact.
          </p>
        </GameCard>

        {isHost && state.players.length < DOSSIER_GHOST_MAX_PLAYERS ? (
          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="eyebrow">Small room</p>
                <p className="mt-1 text-sm font-bold text-slate-900">Ghost fact is {st.ghost ? 'on' : 'off'}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  One fact comes from the game deck, not from a player. The last card can no longer be solved by
                  process of elimination.
                </p>
              </div>
              <button
                type="button"
                aria-pressed={st.ghost}
                className={cn('btn shrink-0', st.ghost ? 'text-white' : 'btn-ghost')}
                style={st.ghost ? { background: ACCENT } : undefined}
                onClick={() => {
                  sfx.play('click')
                  send({ type: 'dossierGhost', on: !st.ghost })
                }}
              >
                {st.ghost ? <Check className="h-4 w-4" /> : null} {st.ghost ? 'On' : 'Off'}
              </button>
            </div>
          </GameCard>
        ) : null}

        <IntroActions state={state} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'INPUT' && st.stage === 'WRITE') {
    const myFact = st.submissions[selfId]
    const written = Object.keys(st.submissions).length
    if (!st.participants.includes(selfId)) return <SpectatorHint />

    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Fingerprint className="h-3.5 w-3.5" /> The confidential drop
            </p>
            <span className="chip px-2 py-0.5 text-[10px]">{DOSSIER_WRITE_SECONDS}s to write</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
            One true fact the room would not guess.
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Something a coworker could not read from your job title. Keep it true. It goes out with no name on it.
          </p>
          <div className="mt-3">
            <ProgressCount done={written} total={st.participants.length} noun="written" accent={ACCENT} />
          </div>
        </GameCard>

        {myFact && !editing ? (
          <>
            <LockedPanel accent={ACCENT}>
              <p className="font-bold text-slate-900">Your fact is in.</p>
              <p className="mt-1 text-slate-700">“{myFact}”</p>
              <p className="mt-1 text-[11px] text-slate-500">You can change it until the clock ends.</p>
            </LockedPanel>
            <button
              type="button"
              className="btn-ghost w-full"
              onClick={() => {
                setDraft(myFact)
                setEditing(true)
              }}
            >
              Write a different fact
            </button>
          </>
        ) : (
          <GameCard accent={ACCENT}>
            <label className="label" htmlFor="dossier-fact">
              Your true fact
            </label>
            <textarea
              id="dossier-fact"
              className="input min-h-[7rem] resize-y"
              maxLength={DOSSIER_FACT_MAX}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="I raised three orphaned baby squirrels."
            />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500">
                {draft.trim().length}/{DOSSIER_FACT_MAX}
              </span>
              <button
                type="button"
                className="flex items-center gap-1 text-[11px] font-bold text-amber hover:underline"
                onClick={() => {
                  sfx.play('click')
                  setSpark((value) => value + 1)
                }}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {spark ? 'Another spark' : 'Need a spark?'}
              </button>
            </div>
            {spark ? (
              <p className="mt-2 rounded-xl border border-amber/25 bg-amber/10 px-3 py-2 text-xs leading-relaxed text-slate-700">
                <span className="font-bold">Prompt: </span>
                {DOSSIER_SPARKS[(spark - 1) % DOSSIER_SPARKS.length]}
              </p>
            ) : null}
            <button
              type="button"
              className="btn mt-3 w-full text-white shadow-[0_8px_0_-2px_rgba(15,23,42,.18)] disabled:opacity-45"
              style={{ background: ACCENT }}
              disabled={draft.trim().length < 8}
              onClick={() => {
                const text = draft.trim()
                if (text.length < 8) return
                sfx.play('lock')
                send({ type: 'dossierSubmit', text })
                setEditing(false)
              }}
            >
              <Lock className="h-4 w-4" /> {myFact ? 'Update my fact' : 'Send it anonymously'}
            </button>
          </GameCard>
        )}
      </div>
    )
  }

  if (state.phase === 'INPUT' && st.stage === 'LINK') {
    const myLinks = st.links[selfId] ?? {}
    const targets = dossierTargets(st, selfId)
    const placed = targets.filter((id) => myLinks[id] !== undefined).length
    const lockedCount = present.filter((id) => dossierBoardComplete(st, id)).length
    const boardDone = dossierBoardComplete(st, selfId)

    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5" /> The deduction board
            </p>
            <span className="chip px-2 py-0.5 text-[10px]">{DOSSIER_LINK_SECONDS}s to match</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-black leading-tight text-slate-900 sm:text-3xl">
            Who wrote each fact?
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            Tap a fact, then tap the teammate you think wrote it. Each teammate sits on one fact only, so a new
            link moves the old one.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <ProgressCount done={placed} total={targets.length} noun="matched" accent={ACCENT} />
            <span className="text-[11px] font-bold text-slate-500">
              {lockedCount}/{present.length} boards in
            </span>
          </div>
        </GameCard>

        {boardDone ? (
          <LockedPanel accent={ACCENT}>
            <p className="font-bold text-slate-900">Your board is in.</p>
            <p className="mt-1 text-slate-700">
              {st.ghost
                ? 'The card you left empty counts as the ghost.'
                : 'The room only sees that your board is in, not who you linked.'}
            </p>
          </LockedPanel>
        ) : null}

        <div className="grid gap-2 sm:grid-cols-2">
          {st.facts.map((fact, index) => {
            const linkedTo = Object.entries(myLinks).find(([, value]) => value === index)?.[0]
            const player = linkedTo ? state.players.find((item) => item.id === linkedTo) : undefined
            const active = activeFact === index
            return (
              <button
                key={`${index}-${fact.text.slice(0, 12)}`}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  sfx.play('click')
                  setActiveFact(active ? null : index)
                }}
                className={cn(
                  'flex flex-col rounded-2xl border p-3 text-left transition',
                  active ? 'border-2 shadow-md' : 'border-slate-900/10 bg-white/80 hover:border-slate-900/25',
                )}
                style={active ? { borderColor: ACCENT, background: `${ACCENT}10` } : undefined}
              >
                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
                  Fact #{index + 1}
                </span>
                <span className="mt-1 text-sm font-semibold leading-snug text-slate-900">{fact.text}</span>
                {player ? (
                  <span className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-slate-900/5 py-0.5 pl-0.5 pr-2">
                    <PlayerAvatar player={player} size="xs" />
                    <span className="text-[10px] font-bold text-slate-700">{player.name}</span>
                  </span>
                ) : (
                  <span className="mt-2 text-[10px] font-bold text-slate-500">
                    {active ? 'Now pick a teammate below.' : 'No teammate yet'}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Link2 className="h-3.5 w-3.5" /> Teammate tokens
            </p>
            {activeFact === null ? (
              <span className="text-[11px] font-bold text-slate-500">Pick a fact first</span>
            ) : (
              <span className="chip px-2 py-0.5 text-[10px]">For Fact #{activeFact + 1}</span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {state.players
              .filter((player) => player.id !== selfId && authors.includes(player.id))
              .map((player) => {
                const factIndex = myLinks[player.id]
                const on = factIndex !== undefined
                return (
                  <button
                    key={player.id}
                    type="button"
                    disabled={activeFact === null}
                    onClick={() => {
                      if (activeFact === null) return
                      sfx.play('click')
                      if (factIndex === activeFact) send({ type: 'dossierUnlink', authorId: player.id })
                      else send({ type: 'dossierLink', authorId: player.id, fact: activeFact })
                      setActiveFact(null)
                    }}
                    className={cn(
                      'flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 transition',
                      on ? 'border-2 shadow-sm' : 'border-slate-900/10 bg-white/80',
                      activeFact === null ? 'cursor-default opacity-70' : 'hover:-translate-y-0.5',
                    )}
                    style={on ? { borderColor: player.color, background: `${player.color}18` } : undefined}
                  >
                    <PlayerAvatar player={player} size="xs" />
                    <span className="max-w-[7rem] truncate text-xs font-bold text-slate-800">{player.name}</span>
                    {on ? (
                      <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[9px] font-black text-slate-600">
                        #{factIndex + 1}
                      </span>
                    ) : null}
                  </button>
                )
              })}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Tap a linked teammate while the same fact is picked to take them off it.
          </p>
        </GameCard>
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    const fact = st.facts[st.revealIndex]
    if (!fact) return null
    const truth = st.revealStep === 'TRUTH'
    const author = fact.authorId ? state.players.find((player) => player.id === fact.authorId) : undefined
    const guessers = present.filter((id) => id !== fact.authorId)
    const rightIds = dossierRightIds(st, present, st.revealIndex)
    const percent = Math.round((rightIds.length / Math.max(1, guessers.length)) * 100)
    const openBook = Boolean(fact.authorId) && guessers.length >= 2 && percent >= 80
    const mystery = Boolean(fact.authorId) && rightIds.length <= 1
    const myGuess = dossierGuess(st, selfId, st.revealIndex)
    const guessedPlayer = myGuess ? state.players.find((player) => player.id === myGuess) : undefined
    const iAmAuthor = fact.authorId === selfId
    const iAmRight = rightIds.includes(selfId)
    const last = st.revealIndex + 1 >= st.facts.length

    const groups = new Map<string, string[]>()
    for (const id of guessers) {
      const key = dossierGuess(st, id, st.revealIndex)
      const list = groups.get(key) ?? []
      list.push(id)
      groups.set(key, list)
    }
    const orderedGroups = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)

    // The debrief reads the locked boards, so it needs no extra state.
    const rightSets = st.facts.map((_, index) => dossierRightIds(st, present, index))
    const tally = present.map((id) => ({ id, count: rightSets.filter((ids) => ids.includes(id)).length }))
    const best = tally.reduce((max, entry) => Math.max(max, entry.count), 0)
    const chiefs = tally.filter((entry) => entry.count === best)
    const authored = st.facts.map((item, index) => ({ item, index })).filter((entry) => Boolean(entry.item.authorId))
    const secret = authored.length
      ? authored.reduce((winner, entry) =>
          dossierRightIds(st, present, entry.index).length < dossierRightIds(st, present, winner.index).length
            ? entry
            : winner,
        )
      : null
    const radar: Array<[string, string]> = []
    for (let i = 0; i < present.length; i += 1) {
      for (let j = i + 1; j < present.length; j += 1) {
        const left = present[i]
        const right = present[j]
        const leftFact = st.facts.findIndex((item) => item.authorId === left)
        const rightFact = st.facts.findIndex((item) => item.authorId === right)
        if (leftFact < 0 || rightFact < 0) continue
        if (st.links[left]?.[right] === rightFact && st.links[right]?.[left] === leftFact) {
          radar.push([left, right])
        }
      }
    }
    const secretAuthor = secret ? state.players.find((player) => player.id === secret.item.authorId) : undefined

    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5" /> Fact #{st.revealIndex + 1} of {st.facts.length}
            </p>
            <span className="chip px-2 py-0.5 text-[10px]">{truth ? 'The truth' : 'Who linked what'}</span>
          </div>
          <p className="mt-2 font-display text-xl font-black leading-snug text-slate-900 sm:text-2xl">
            “{fact.text}”
          </p>
        </GameCard>

        <div className="grid gap-2 sm:grid-cols-3">
          {orderedGroups.map(([authorId, ids]) => {
            const target = authorId ? state.players.find((player) => player.id === authorId) : undefined
            const correct = authorId === fact.authorId
            return (
              <div
                key={authorId || 'ghost'}
                className={cn(
                  'rounded-2xl border px-3 py-2 transition duration-500',
                  truth && !correct && 'opacity-40 grayscale',
                )}
                style={{
                  borderColor: truth && correct ? `${ACCENT}80` : 'rgba(15,23,42,.1)',
                  background: truth && correct ? `${ACCENT}12` : 'rgba(255,255,255,.7)',
                }}
              >
                <div className="flex items-center gap-2">
                  {target ? (
                    <PlayerAvatar player={target} size="xs" />
                  ) : (
                    <span className="text-lg leading-none" aria-hidden="true">
                      👻
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">
                    {target?.name ?? 'The ghost'}
                  </span>
                  <span className="text-[11px] font-black tabular-nums text-slate-500">{ids.length}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {ids.map((id) => {
                    const player = state.players.find((item) => item.id === id)
                    if (!player) return null
                    return <PlayerAvatar key={id} player={player} size="xs" />
                  })}
                </div>
              </div>
            )
          })}
          {orderedGroups.length === 0 ? (
            <p className="text-xs text-slate-500">No one linked this fact.</p>
          ) : null}
        </div>

        {truth ? (
          <GameCard accent={ACCENT}>
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="eyebrow">{author ? 'This fact belongs to' : 'No one in the room wrote this'}</p>
              {author ? (
                <PlayerAvatar player={author} size="lg" ring />
              ) : (
                <span className="text-4xl leading-none" aria-hidden="true">
                  👻
                </span>
              )}
              <p className="font-display text-2xl font-black text-slate-900">
                {author?.name ?? 'The ghost fact'}
              </p>
              <p className="text-xs text-slate-500">
                {rightIds.length} of {guessers.length} linked it right.
              </p>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-2xl border border-mint/30 bg-mint/10 px-3 py-2">
                <p className="eyebrow flex items-center gap-1.5 text-mint">
                  <Eye className="h-3.5 w-3.5" /> Eagle eyes · +{DOSSIER_EAGLE_POINTS}
                </p>
                {rightIds.length ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {rightIds.map((id) => {
                      const player = state.players.find((item) => item.id === id)
                      if (!player) return null
                      return (
                        <span key={id} className="flex items-center gap-1 rounded-full bg-white/80 py-0.5 pl-0.5 pr-2">
                          <PlayerAvatar player={player} size="xs" />
                          <span className="max-w-[6rem] truncate text-[10px] font-bold text-slate-700">
                            {player.name}
                          </span>
                        </span>
                      )
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-600">Nobody linked this one right.</p>
                )}
              </div>

              {mystery ? (
                <div className="rounded-2xl border border-violet-400/40 bg-violet-400/10 px-3 py-2">
                  <p className="eyebrow flex items-center gap-1.5" style={{ color: ACCENT }}>
                    <Star className="h-3.5 w-3.5" /> Master of mystery · +{DOSSIER_MYSTERY_POINTS}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {author?.name ?? 'This player'} fooled the room. Almost no one saw it coming.
                  </p>
                </div>
              ) : null}

              {openBook ? (
                <div className="rounded-2xl border border-amber/40 bg-amber/10 px-3 py-2">
                  <p className="eyebrow flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" /> Open book
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    {percent}% of the room spotted this one straight away.
                  </p>
                </div>
              ) : null}
            </div>

            <p className="mt-3 text-center text-xs leading-relaxed text-slate-600">
              {iAmAuthor ? 'That was your fact. ' : ''}
              {iAmRight
                ? 'You linked it right.'
                : guessedPlayer
                  ? `You linked it to ${guessedPlayer.name}.`
                  : 'You left this one for the ghost.'}
            </p>
          </GameCard>
        ) : (
          <p className="text-center text-xs text-slate-500">
            Ten seconds of banter. Then the truth drops.
          </p>
        )}

        {truth && last ? (
          <GameCard accent={ACCENT}>
            <p className="eyebrow flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5" /> The detective debrief
            </p>
            <div className="mt-3 space-y-2">
              <div className="rounded-2xl border border-slate-900/10 bg-white/70 px-3 py-2.5">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
                  Chief detective
                </p>
                {chiefs.length && best > 0 ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {chiefs.map((entry) => {
                      const player = state.players.find((item) => item.id === entry.id)
                      if (!player) return null
                      return (
                        <span key={entry.id} className="flex items-center gap-1.5 rounded-full bg-amber/10 py-0.5 pl-0.5 pr-2">
                          <PlayerAvatar player={player} size="xs" />
                          <span className="text-[11px] font-bold text-slate-800">{player.name}</span>
                          <span className="text-[10px] font-black text-amber">{entry.count}</span>
                        </span>
                      )
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-600">No one read the room this time.</p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-900/10 bg-white/70 px-3 py-2.5">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">Best-kept secret</p>
                {secret ? (
                  <p className="mt-1 text-sm leading-snug text-slate-800">
                    <span className="font-bold">{secretAuthor?.name ?? 'A player'}</span> — “{secret.item.text}”
                    <span className="ml-1 text-[11px] text-slate-500">
                      ({dossierRightIds(st, present, secret.index).length} right)
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-600">No player facts this time.</p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-900/10 bg-white/70 px-3 py-2.5">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">Mutual radar</p>
                {radar.length ? (
                  <ul className="mt-1.5 space-y-1">
                    {radar.map(([left, right]) => {
                      const a = state.players.find((item) => item.id === left)
                      const b = state.players.find((item) => item.id === right)
                      if (!a || !b) return null
                      return (
                        <li key={`${left}-${right}`} className="flex items-center gap-1.5">
                          <PlayerAvatar player={a} size="xs" />
                          <span className="text-[11px] font-bold text-slate-800">{a.name}</span>
                          <Link2 className="h-3 w-3 text-slate-400" />
                          <PlayerAvatar player={b} size="xs" />
                          <span className="text-[11px] font-bold text-slate-800">{b.name}</span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-slate-600">No pair read each other this time.</p>
                )}
              </div>
            </div>
          </GameCard>
        ) : null}
      </div>
    )
  }

  return null
}
