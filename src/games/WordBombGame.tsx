import { useEffect, useMemo, useState } from 'react'
import { Bomb, Check, Crown, Lock, Sparkles, X } from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { normalizeWord, wordBombValid } from './engine'
import { isDictionaryWord } from './dictionary'
import { WORD_BOMB_WORDS } from './decks'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#A3E635'

function ComboWord({ word, combo, className }: { word: string; combo: string; className?: string }) {
  const index = word.indexOf(combo.toLowerCase())
  if (index < 0) return <span className={className}>{word || '…'}</span>
  return (
    <span className={className}>
      {word.slice(0, index)}
      <span className="text-lime-300 underline decoration-lime-400 decoration-4 underline-offset-4">
        {word.slice(index, index + combo.length)}
      </span>
      {word.slice(index + combo.length)}
    </span>
  )
}

export function WordBombGame({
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
  const st = state.wordBomb
  const [value, setValue] = useState('')

  useEffect(() => {
    setValue('')
  }, [state.round])

  useEffect(() => {
    if (state.phase !== 'REVEAL' || !st?.results) return
    if (st.results.some((result) => result.points > 0)) burstConfetti()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  const example = useMemo(() => {
    if (!st) return ''
    return (WORD_BOMB_WORDS[st.combo] ?? [])[0] ?? ''
  }, [st?.combo])

  if (!st) return null

  const present = st.participants.filter((id) => state.players.some((player) => player.id === id))
  const combo = st.combo
  const word = normalizeWord(value)
  const rightLength = word.length >= 3 && word.length <= 10
  const hasCombo = word.includes(combo.toLowerCase())
  const knownWord = word.length > 0 && isDictionaryWord(word)
  const canSend = wordBombValid(word, combo)
  const amParticipant = st.participants.includes(selfId)
  const myWord = st.words[selfId]
  const submitted = present.filter((id) => st.words[id] !== undefined).length
  const results = st.results ?? []

  const comboPlate = (
    <div className="flex items-center justify-center gap-2">
      {combo.split('').map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          className="flex h-20 w-16 items-center justify-center rounded-2xl border border-lime-400/40 bg-lime-400/10 font-display text-5xl font-black text-lime-300 sm:h-24 sm:w-20 sm:text-6xl"
        >
          {letter}
        </span>
      ))}
      <span className="ml-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-coral/15 text-coral">
        <Bomb className="h-6 w-6" />
      </span>
    </div>
  )

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <p className="eyebrow flex items-center gap-1.5">
            <Bomb className="h-3.5 w-3.5" /> The bomb shows
          </p>
          <div className="mt-3">{comboPlate}</div>
          <p className="mt-4 text-center text-sm leading-relaxed text-slate-300">
            Type one English word of 3–10 letters that contains both letters in that order, before the timer runs out.
          </p>
          {example ? (
            <p className="mt-3 text-center text-xs text-slate-400">
              For example: <span className="font-bold text-lime-200">{example}</span>. Longer words are worth more.
            </p>
          ) : null}
        </GameCard>

        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { title: 'A valid word', body: '3 points', color: ACCENT },
            { title: 'Nobody else found it', body: '2 more points', color: '#FBBF24' },
            { title: 'Longest word', body: '2 more points', color: '#34D399' },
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
            <p className="eyebrow">The bomb shows</p>
            <div className="mt-3">{comboPlate}</div>
            <p className="mt-3 text-center text-sm text-slate-400">The room is racing the fuse.</p>
          </GameCard>
        </div>
      )
    }

    if (myWord) {
      return (
        <div className="space-y-3">
          <LockedPanel accent={ACCENT}>
            <p className="font-bold text-white">Word locked. Bomb defused?</p>
            <p className="mt-1 text-slate-300">
              Nobody sees your word until the reveal. Now we find out who thought of the same one.
            </p>
            <div className="mt-3">
              <ProgressCount done={submitted} total={present.length} noun="words in" accent={ACCENT} />
            </div>
          </LockedPanel>
          <GameCard accent={ACCENT}>
            <p className="eyebrow">Your word</p>
            <p className="mt-2">
              <ComboWord word={myWord} combo={combo} className="font-display text-4xl font-black text-white" />
            </p>
            <p className="mt-3 text-[11px] text-slate-500">{submitted} of {present.length} words are in.</p>
          </GameCard>
        </div>
      )
    }

    return (
      <GameCard accent={ACCENT}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow flex items-center gap-1.5">
            <Bomb className="h-3.5 w-3.5" /> Defuse the bomb
          </p>
          <ProgressCount done={submitted} total={present.length} noun="words in" accent={ACCENT} />
        </div>

        <div className="mt-3">{comboPlate}</div>

        <label className="label mt-5" htmlFor="word-bomb-input">
          Your word
        </label>
        <input
          id="word-bomb-input"
          className="input text-lg"
          value={value}
          onChange={(event) => setValue(event.target.value.slice(0, 14))}
          placeholder={example ? `For example: ${example}` : 'Type a word'}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={14}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && canSend) {
              sfx.play('lock')
              send({ type: 'wordBombWord', text: word })
            }
          }}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className={cn('inline-flex items-center gap-1', rightLength ? 'text-mint' : 'text-slate-500')}>
              {rightLength ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />} 3–10 letters
            </span>
            <span className={cn('inline-flex items-center gap-1', hasCombo ? 'text-mint' : 'text-slate-500')}>
              {hasCombo ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />} contains {combo}
            </span>
            <span className={cn('inline-flex items-center gap-1', knownWord ? 'text-mint' : 'text-slate-500')}>
              {knownWord ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />} real word
            </span>
          </div>
          <span className="text-[11px] text-slate-500">{word.length}/10</span>
        </div>

        {word ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-ink/50 px-4 py-3 text-center">
            <ComboWord word={word} combo={combo} className="font-display text-3xl font-black text-white" />
            <p className={cn('mt-1 text-[11px] font-bold', canSend ? 'text-mint' : 'text-coral')}>
              {canSend
                ? 'That works. Send it before the fuse ends.'
                : word.length < 3
                  ? 'Use at least 3 letters.'
                  : word.length > 10
                    ? 'Keep it to 10 letters.'
                    : !hasCombo
                      ? `Add ${combo} in that order to score.`
                      : 'We do not know that word. Try a common English word.'}
            </p>
          </div>
        ) : null}

        <button
          type="button"
          className="btn-mint mt-4 w-full"
          disabled={!canSend}
          onClick={() => {
            sfx.play('lock')
            send({ type: 'wordBombWord', text: word })
          }}
        >
          <Lock className="h-4 w-4" /> Send my word
        </button>
        <p className="mt-2 text-center text-[10px] text-slate-500">
          One word only, checked against a built-in English word list. A repeated word still scores 3, but not the
          unique bonus.
        </p>
      </GameCard>
    )
  }

  if (state.phase === 'REVEAL') {
    const myResult = results.find((result) => result.playerId === selfId)
    const validWords = results.filter((result) => result.valid)
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Bomb className="h-3.5 w-3.5" /> The bomb showed {combo}
              </p>
              <p className="mt-1 font-display text-2xl font-black leading-tight text-white sm:text-3xl">
                {validWords.length
                  ? `${validWords.length} of ${present.length} defused it`
                  : 'The bomb wins this round'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-center">
              <p className="text-[9px] font-black uppercase tracking-wide text-slate-500">Your round</p>
              <p className={cn('font-display text-2xl font-black', myResult?.points ? 'text-mint' : 'text-slate-500')}>
                +{myResult?.points ?? 0}
              </p>
            </div>
          </div>
          {validWords.length ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {validWords.map((result) => {
                const player = state.players.find((item) => item.id === result.playerId)
                return (
                  <span
                    key={result.playerId}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
                      result.points >= 5
                        ? 'border-amber/40 bg-amber/10 text-amber'
                        : 'border-lime-400/30 bg-lime-400/10 text-lime-200',
                    )}
                  >
                    {result.longest ? <Crown className="h-3 w-3" /> : null}
                    {result.word}
                    <span className="text-[9px] font-black uppercase text-slate-500">{player?.name}</span>
                  </span>
                )
              })}
            </div>
          ) : null}
        </GameCard>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">Every word, every point</p>
          <div className="mt-3 space-y-1.5">
            {present.map((id) => {
              const player = state.players.find((item) => item.id === id)
              const result = results.find((item) => item.playerId === id)
              if (!player) return null
              return (
                <div
                  key={id}
                  className={cn(
                    'flex flex-wrap items-center gap-2 rounded-xl px-2.5 py-2',
                    id === selfId ? 'bg-white/[0.07]' : 'bg-white/[0.02]',
                  )}
                >
                  <PlayerAvatar player={player} size="xs" />
                  <span className="w-20 min-w-0 shrink truncate text-xs font-bold text-slate-200">{player.name}</span>
                  <span className="min-w-0 flex-1">
                    {result?.valid ? (
                      <ComboWord word={result.word} combo={combo} className="font-display text-lg font-black text-white" />
                    ) : (
                      <span className="text-[11px] font-bold text-slate-500">
                        {result?.word ? `${result.word} — not valid` : 'no word'}
                      </span>
                    )}
                  </span>
                  {result?.unique ? (
                    <span className="rounded-full bg-sky-400/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-sky-300">
                      unique
                    </span>
                  ) : null}
                  {result?.longest ? (
                    <span className="rounded-full bg-amber/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber">
                      longest
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      'w-8 text-right font-display text-sm font-black',
                      result?.points ? 'text-mint' : 'text-slate-500',
                    )}
                  >
                    +{result?.points ?? 0}
                  </span>
                </div>
              )
            })}
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-lime-300" /> 3 for a valid word
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-sky-300" /> +2 if unique
            </span>
            <span className="inline-flex items-center gap-1">
              <Crown className="h-3 w-3 text-amber" /> +2 for the longest
            </span>
          </p>
        </GameCard>
      </div>
    )
  }

  return null
}
