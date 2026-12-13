import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, Delete, Eye, Lock, RotateCcw, Send, Sparkles, Star } from 'lucide-react'
import type { PartyAction, PartyState, Player, TelephoneChain } from '../types'
import { cn, emojiCount, emojiGraphemes, extractEmojis, shuffle } from '../lib/utils'
import { PHONE_PHRASES } from './decks'
import { PHONE_CHAIN_REVEAL_MS } from './timers'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { Avatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint, Waiting } from './shared'

const EMOJI_BANK = [
  '😀','😂','😍','😎','🤯','😱','🥳','🤔','😭','🫠','😴','🤠',
  '🐶','🐱','🐸','🦆','🦄','🐙','🐝','🦖','🐧','🦊','🐼','🕊️',
  '🍕','🌮','🍩','🍪','🍦','🍿','🥨','🍌','🌵','🌈','⚡','🔥',
  '💧','🎉','🎈','🎁','💼','📱','💻','🖨️','🎤','🎸','🚀','🚌',
  '🛗','🧦','👟','🎩','🕶️','🧊','🥶','💪','🧘','🧀','🧺','🪩',
]

function playerOf(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function clampEmojis(raw: string, max = 6): string {
  return emojiGraphemes(extractEmojis(raw)).slice(0, max).join('')
}

function PhraseStep({ chain, state }: { chain: TelephoneChain; state: PartyState }) {
  const player = playerOf(state, chain.authorId)
  return (
    <div className="flex gap-3">
      <div className="flex w-20 shrink-0 flex-col items-center gap-1">
        {player ? <Avatar id={player.avatar} color={player.color} size="xs" /> : null}
        <span className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Original</span>
      </div>
      <div className="min-w-0 flex-1 rounded-xl bg-white/[0.03] px-3 py-2">
        <p className="text-sm font-semibold leading-relaxed text-slate-100">{chain.phrase || '—'}</p>
        <p className="mt-0.5 text-[10px] text-slate-500">{player?.name ?? 'Someone'}</p>
      </div>
    </div>
  )
}

function EmojiStep({ chain, state }: { chain: TelephoneChain; state: PartyState }) {
  const player = playerOf(state, chain.translatorId)
  return (
    <div className="flex gap-3">
      <div className="flex w-20 shrink-0 flex-col items-center gap-1">
        {player ? <Avatar id={player.avatar} color={player.color} size="xs" /> : null}
        <span className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Emojis</span>
      </div>
      <div className="min-w-0 flex-1 rounded-xl bg-sky-400/[0.06] px-3 py-2">
        <p className="break-words text-2xl leading-relaxed" aria-label={chain.emojis}>
          {chain.emojis || '—'}
        </p>
        <p className="mt-0.5 text-[10px] text-slate-500">{player?.name ?? 'Someone'}</p>
      </div>
    </div>
  )
}

function GuessStep({ chain, state }: { chain: TelephoneChain; state: PartyState }) {
  const player = playerOf(state, chain.guesserId)
  return (
    <div className="flex gap-3">
      <div className="flex w-20 shrink-0 flex-col items-center gap-1">
        {player ? <Avatar id={player.avatar} color={player.color} size="xs" /> : null}
        <span className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Guess</span>
      </div>
      <div className="min-w-0 flex-1 rounded-xl bg-amber-400/[0.06] px-3 py-2">
        <p className="text-sm font-semibold leading-relaxed text-slate-100">{chain.guess || '—'}</p>
        <p className="mt-0.5 text-[10px] text-slate-500">{player?.name ?? 'Someone'}</p>
      </div>
    </div>
  )
}

export function TelephoneGame({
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
  const st = state.telephone
  const [phrase, setPhrase] = useState('')
  const [emojis, setEmojis] = useState('')
  const [guess, setGuess] = useState('')
  const [visibleChains, setVisibleChains] = useState(1)
  const revealTimer = useRef<number | null>(null)

  const myAuthorChain = st?.chains.find((chain) => chain.authorId === selfId)
  const myTranslateChain = st?.chains.find((chain) => chain.translatorId === selfId)
  const myGuessChain = st?.chains.find((chain) => chain.guesserId === selfId)
  const amParticipant = st?.participants.includes(selfId) ?? false
  const suggestions = useMemo(() => shuffle(PHONE_PHRASES).slice(0, 3), [state.round])

  useEffect(() => {
    setPhrase('')
    setEmojis('')
    setGuess('')
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'INPUT' && st?.step === 2) {
      setEmojis(st.chains.find((chain) => chain.translatorId === selfId)?.emojis ?? '')
    }
    if (state.phase === 'GUESS') {
      setGuess(st?.chains.find((chain) => chain.guesserId === selfId)?.guess ?? '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round, st?.step])

  useEffect(() => {
    if (state.phase !== 'REVEAL' || !st) return
    setVisibleChains(1)
    revealTimer.current = window.setInterval(() => {
      setVisibleChains((current) => {
        if (current >= st.chains.length) {
          if (revealTimer.current) window.clearInterval(revealTimer.current)
          return current
        }
        return current + 1
      })
    }, PHONE_CHAIN_REVEAL_MS)
    return () => {
      if (revealTimer.current) window.clearInterval(revealTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL' && st?.chains.some((chain) => chain.emojis)) {
      burstConfetti()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent="#38BDF8">
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> The whisper chain
          </p>
          <h2 className="mt-1 font-display text-3xl font-black leading-tight tracking-tight text-white">
            Phrase in.
            <br />
            <span className="text-sky-300">Beautiful mess out.</span>
          </h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {[
              { step: '1', title: 'Write', body: 'A funny, specific phrase in English.' },
              { step: '2', title: 'Translate', body: 'Someone else turns it into 4–6 emojis only.' },
              { step: '3', title: 'Decode', body: 'A third player guesses what the emojis mean.' },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-400/20 text-[10px] font-black text-sky-300">
                  {item.step}
                </span>
                <p className="mt-2 text-xs font-black uppercase tracking-wide text-slate-300">{item.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Every player writes one phrase, translates one phrase, and decodes one phrase. At the reveal, star the
            chain that made you laugh the most.
          </p>
        </GameCard>
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent="#38BDF8" />
      </div>
    )
  }

  if (state.phase === 'INPUT' && st.step === 1) {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <Waiting accent="#38BDF8" text="Phrases are being written. You’ll join the next chain." />
        </div>
      )
    }
    if (myAuthorChain?.phrase) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#38BDF8">
            <p className="font-bold text-white">Phrase locked.</p>
            <p className="mt-1 text-slate-300">
              Someone is about to turn this into emojis. You cannot help them. You cannot stop them.
            </p>
            <div className="mt-3">
              <ProgressCount
                done={st.chains.filter((chain) => chain.phrase).length}
                total={amParticipant ? st.participants.length : 0}
                noun="phrases in"
                accent="#38BDF8"
              />
            </div>
          </LockedPanel>
          <GameCard accent="#38BDF8">
            <p className="eyebrow">Your phrase</p>
            <p className="mt-2 font-display text-2xl font-black leading-snug text-white">“{myAuthorChain.phrase}”</p>
          </GameCard>
        </div>
      )
    }
    return (
      <GameCard accent="#38BDF8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Step 1 of 3 · Write a phrase</p>
            <p className="mt-1 text-sm text-slate-400">Make it specific, silly, and possible to draw with emojis.</p>
          </div>
          <ProgressCount
            done={st.chains.filter((chain) => chain.phrase).length}
            total={st.participants.length}
            noun="phrases in"
            accent="#38BDF8"
          />
        </div>
        <label className="label mt-4" htmlFor="phone-phrase">
          Your phrase
        </label>
        <textarea
          id="phone-phrase"
          className="input min-h-[5.5rem] resize-none"
          value={phrase}
          onChange={(event) => setPhrase(event.target.value.slice(0, 140))}
          placeholder="A penguin ordering a pizza with a suspicious amount of confidence"
          maxLength={140}
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">{phrase.length}/140</span>
          <span className="text-[11px] text-slate-500">No emojis. Those come later.</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setPhrase(suggestion)}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-slate-400 transition hover:border-sky-400/40 hover:text-sky-200"
            >
              {suggestion}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn-primary mt-4 w-full sm:w-auto"
          disabled={phrase.trim().length < 4}
          onClick={() => {
            sfx.play('lock')
            send({ type: 'phonePhrase', text: phrase })
          }}
        >
          <Send className="h-4 w-4" /> Send phrase
        </button>
      </GameCard>
    )
  }

  if (state.phase === 'INPUT' && st.step === 2) {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <Waiting accent="#38BDF8" text="The room is translating phrases into emojis. Chaos is compiling." />
        </div>
      )
    }
    const chain = myTranslateChain
    if (chain?.emojis) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#38BDF8">
            <p className="font-bold text-white">Emojis dispatched.</p>
            <p className="mt-1 text-slate-300">No words, no mercy. Someone has to decode that.</p>
            <div className="mt-3">
              <ProgressCount
                done={st.chains.filter((item) => item.emojis).length}
                total={st.participants.length}
                noun="translations in"
                accent="#38BDF8"
              />
            </div>
          </LockedPanel>
          <GameCard accent="#38BDF8">
            <p className="eyebrow">The phrase you received</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">“{chain.phrase}”</p>
            <p className="mt-3 text-3xl leading-relaxed">{chain.emojis}</p>
          </GameCard>
        </div>
      )
    }
    const count = emojiCount(emojis)
    const ready = count >= 4 && count <= 6
    return (
      <GameCard accent="#38BDF8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Step 2 of 3 · Translate to emojis</p>
            <p className="mt-1 text-sm text-slate-400">Use 4–6 emojis. No letters, no punctuation, no mercy.</p>
          </div>
          <ProgressCount
            done={st.chains.filter((item) => item.emojis).length}
            total={st.participants.length}
            noun="translations in"
            accent="#38BDF8"
          />
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-ink/50 p-3">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">The anonymous phrase</p>
          <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-200">“{chain?.phrase ?? '…'}”</p>
        </div>

        <div
          className={cn(
            'mt-3 flex min-h-[4.5rem] flex-wrap items-center justify-center gap-2 rounded-2xl border px-3 py-3',
            ready ? 'border-sky-400/40 bg-sky-400/10' : 'border-white/10 bg-white/[0.02]',
          )}
        >
          {emojis ? (
            emojiGraphemes(emojis).map((emoji, index) => (
              <span
                key={`${emoji}-${index}`}
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-3xl"
              >
                {emoji}
              </span>
            ))
          ) : (
            <p className="text-sm text-slate-500">Pick 4–6 emojis below</p>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={cn('text-[11px] font-bold', ready ? 'text-mint' : 'text-slate-500')}>
            {count}/6 emojis {count > 0 && count < 4 ? `· need ${4 - count} more` : ''}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              className="btn-icon h-9 w-9"
              onClick={() => setEmojis((value) => emojiGraphemes(value).slice(0, -1).join(''))}
              aria-label="Remove last emoji"
            >
              <Delete className="h-4 w-4" />
            </button>
            <button type="button" className="btn-icon h-9 w-9" onClick={() => setEmojis('')} aria-label="Clear emojis">
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <input
          className="input mt-3 text-lg"
          value={emojis}
          onChange={(event) => setEmojis(clampEmojis(event.target.value))}
          placeholder="Or paste emojis here — text is stripped"
          aria-label="Paste emojis"
          inputMode="text"
        />

        <div className="mt-3 grid max-h-56 grid-cols-8 gap-1 overflow-y-auto rounded-2xl border border-white/10 bg-ink/50 p-2 sm:grid-cols-10">
          {EMOJI_BANK.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                sfx.play('click')
                setEmojis((value) => clampEmojis(value + emoji))
              }}
              className="flex h-9 items-center justify-center rounded-lg text-xl transition hover:bg-white/10 active:scale-90"
              aria-label={`Add ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn-primary mt-4 w-full"
          disabled={!ready}
          onClick={() => {
            sfx.play('lock')
            send({ type: 'phoneEmoji', emojis })
          }}
        >
          <Lock className="h-4 w-4" /> Send emojis
        </button>
      </GameCard>
    )
  }

  if (state.phase === 'GUESS') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <Waiting accent="#38BDF8" text="The room is decoding emojis. The reveal is going to be special." />
        </div>
      )
    }
    const chain = myGuessChain
    if (chain?.guess) {
      return (
        <div className="space-y-3">
          <LockedPanel accent="#38BDF8">
            <p className="font-bold text-white">Guess locked.</p>
            <p className="mt-1 text-slate-300">You cannot change it now. That is the fun part.</p>
            <div className="mt-3">
              <ProgressCount
                done={st.chains.filter((item) => item.guess).length}
                total={st.participants.length}
                noun="guesses in"
                accent="#38BDF8"
              />
            </div>
          </LockedPanel>
          <GameCard accent="#38BDF8">
            <p className="eyebrow">The emojis</p>
            <p className="mt-2 text-3xl leading-relaxed">{chain.emojis}</p>
            <p className="mt-3 text-lg font-bold text-white">“{chain.guess}”</p>
          </GameCard>
        </div>
      )
    }
    return (
      <GameCard accent="#38BDF8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">Step 3 of 3 · Decode</p>
            <p className="mt-1 text-sm text-slate-400">What was the original phrase? Give it your best shot.</p>
          </div>
          <ProgressCount
            done={st.chains.filter((item) => item.guess).length}
            total={st.participants.length}
            noun="guesses in"
            accent="#38BDF8"
          />
        </div>
        <div className="mt-4 flex min-h-[7rem] flex-wrap items-center justify-center gap-2 rounded-2xl border border-sky-400/30 bg-sky-400/[0.07] px-4 py-4">
          {chain?.emojis ? (
            emojiGraphemes(chain.emojis).map((emoji, index) => (
              <span key={`${emoji}-${index}`} className="text-4xl sm:text-5xl">
                {emoji}
              </span>
            ))
          ) : (
            <p className="text-sm text-slate-500">The emoji string is missing. Guess anyway?</p>
          )}
        </div>
        <label className="label mt-4" htmlFor="phone-guess">
          Your English guess
        </label>
        <input
          id="phone-guess"
          className="input"
          value={guess}
          onChange={(event) => setGuess(event.target.value.slice(0, 140))}
          placeholder="A penguin ordering a pizza with a suspicious amount of confidence"
          maxLength={140}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && guess.trim().length >= 2) {
              sfx.play('lock')
              send({ type: 'phoneGuess', text: guess })
            }
          }}
        />
        <button
          type="button"
          className="btn-primary mt-4 w-full sm:w-auto"
          disabled={guess.trim().length < 2}
          onClick={() => {
            sfx.play('lock')
            send({ type: 'phoneGuess', text: guess })
          }}
        >
          <Send className="h-4 w-4" /> Send guess
        </button>
      </GameCard>
    )
  }

  if (state.phase === 'REVEAL') {
    const myStar = st.stars[selfId]
    const starredChain = st.chains.find((chain) => chain.id === myStar)
    return (
      <div className="space-y-3">
        <GameCard accent="#38BDF8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" /> The chain reveal
              </p>
              <p className="mt-1 text-sm text-slate-400">Star the chain that went the most beautifully wrong.</p>
            </div>
            <ProgressCount done={Object.keys(st.stars).length} total={st.participants.length} noun="stars in" accent="#38BDF8" />
          </div>
        </GameCard>

        {st.chains.slice(0, visibleChains).map((chain, index) => {
          const stars = Object.values(st.stars).filter((chainId) => chainId === chain.id).length
          const mine = chain.authorId === selfId || chain.translatorId === selfId || chain.guesserId === selfId
          const alternatives = st.chains.filter(
            (item) => item.authorId !== selfId && item.translatorId !== selfId && item.guesserId !== selfId,
          )
          const starDisabled = Boolean(myStar) || (mine && alternatives.length > 0)
          return (
            <GameCard key={chain.id} accent="#38BDF8" className="rise" >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-sky-400/10 px-2 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-sky-300">
                  Chain {index + 1}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-bold text-amber">
                  <Star className="h-3.5 w-3.5 fill-amber" /> {stars}
                </span>
              </div>
              <div className="mt-3 space-y-1">
                <PhraseStep chain={chain} state={state} />
                <div className="flex justify-center py-0.5 text-slate-600">
                  <ArrowDown className="h-4 w-4" />
                </div>
                <EmojiStep chain={chain} state={state} />
                <div className="flex justify-center py-0.5 text-slate-600">
                  <ArrowDown className="h-4 w-4" />
                </div>
                <GuessStep chain={chain} state={state} />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                <span className="text-[10px] text-slate-500">
                  {mine ? 'This one is partly yours.' : 'Three players, one increasingly odd sentence.'}
                </span>
                <button
                  type="button"
                  disabled={starDisabled}
                  onClick={() => {
                    sfx.play('star')
                    send({ type: 'phoneStar', chainId: chain.id })
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-black uppercase tracking-wide transition',
                    myStar === chain.id
                      ? 'border-amber/60 bg-amber/15 text-amber'
                      : starDisabled
                        ? 'cursor-not-allowed border-white/10 bg-white/5 text-slate-600'
                        : 'border-amber/30 bg-amber/5 text-amber hover:bg-amber/15',
                  )}
                >
                  <Star className={cn('h-3.5 w-3.5', myStar === chain.id && 'fill-amber')} />
                  {myStar === chain.id ? 'Starred' : 'Star this chain'}
                </button>
              </div>
              {myStar === chain.id ? (
                <p className="mt-2 text-center text-[10px] text-amber/80">Your star is in. The chain earns +1 per star.</p>
              ) : null}
            </GameCard>
          )
        })}

        {visibleChains >= st.chains.length ? (
          <GameCard accent="#38BDF8">
            <p className="eyebrow flex items-center gap-1.5">
              <Star className="h-3.5 w-3.5" /> Your star
            </p>
            <p className="mt-2 text-sm text-slate-300">
              {starredChain
                ? `You gave it to Chain ${st.chains.findIndex((chain) => chain.id === starredChain.id) + 1}. Every member of that chain gets +1.`
                : 'Pick a chain above. You cannot star a chain you helped make unless it is the only option.'}
            </p>
          </GameCard>
        ) : null}
      </div>
    )
  }

  return null
}
