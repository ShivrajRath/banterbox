import type { PartyAction, PartyState, Player } from '../types'
import { applyAction, gameParticipants, normalizeWord, playerById } from './engine'
import {
  BOT_ALIBI_IMPOSTOR,
  BOT_ALIBI_OPENERS,
  BOT_CLUE_BANK,
  EMOJI_HINTS,
  FALLBACK_EMOJIS,
  PHONE_PHRASES,
  PITCH_AUDIENCES,
  PITCH_BUZZWORDS,
  SPECTRUM_PAIRS,
  THINK_ALIKE_PROMPTS,
  THIS_OR_THAT,
  TRIVIA_QUESTIONS,
  WORD_BOMB_WORDS,
} from './decks'
import { clamp, hashString, lowerFirst, pick, shuffle } from '../lib/utils'

function dueAt(state: PartyState, bot: Player, salt: string): number {
  const step = state.telephone?.step ?? 0
  const key = `${state.gameId}-${state.round}-${state.phase}-${step}-${salt}-${bot.id}`
  const base = state.gameId === 'spectrum' && state.phase === 'INPUT' ? 2400 : 4200
  return state.phaseStartedAt + base + (hashString(key) % 5600)
}

function isWild(bot: Player): boolean {
  return bot.name === 'Turbo' || bot.name === 'Ziggy'
}

function phraseToEmojis(phrase: string): string {
  const matches: string[] = []
  for (const hint of EMOJI_HINTS) {
    if (hint.test.test(phrase)) matches.push(...hint.emojis)
  }
  const pool = shuffle([...new Set([...matches, ...FALLBACK_EMOJIS])])
  const count = 4 + (hashString(phrase) % 3)
  return pool.slice(0, count).join('')
}

function hasSubmitted(state: PartyState, botId: string): boolean {
  const game = state.gameId
  const phase = state.phase
  if (game === 'spectrum' && state.spectrum) {
    if (phase === 'INPUT') return state.spectrum.clue.length > 0
    if (phase === 'VOTE') return state.spectrum.guesses[botId] !== undefined
  }
  if (game === 'pitch' && state.pitch) {
    if (phase === 'INPUT') return state.pitch.submissions[botId] !== undefined
    if (phase === 'VOTE') return state.pitch.ballots[botId] !== undefined
  }
  if (game === 'alibi' && state.alibi) {
    if (phase === 'INPUT') return state.alibi.alibis[botId] !== undefined
    if (phase === 'VOTE') return state.alibi.votes[botId] !== undefined
  }
  if (game === 'telephone' && state.telephone) {
    const st = state.telephone
    if (phase === 'INPUT' && st.step === 1) return st.chains.some((c) => c.authorId === botId && c.phrase)
    if (phase === 'INPUT' && st.step === 2) return st.chains.some((c) => c.translatorId === botId && c.emojis)
    if (phase === 'GUESS') return st.chains.some((c) => c.guesserId === botId && c.guess)
    if (phase === 'REVEAL') return st.stars[botId] !== undefined
  }
  if (game === 'auction' && state.auction) return state.auction.bets[botId] !== undefined
  if (game === 'trivia' && state.trivia) return state.trivia.answers[botId] !== undefined
  if (game === 'thisorthat' && state.thisOrThat) return state.thisOrThat.votes[botId] !== undefined
  if (game === 'wordbomb' && state.wordBomb) return state.wordBomb.words[botId] !== undefined
  if (game === 'thinkalike' && state.thinkAlike) return state.thinkAlike.answers[botId] !== undefined
  return false
}

function chooseAction(state: PartyState, bot: Player, now: number): PartyAction | null {
  const game = state.gameId
  if (!game) return null
  if (!gameParticipants(state).includes(bot.id)) return null
  if (hasSubmitted(state, bot.id)) return null

  if (game === 'spectrum' && state.spectrum) {
    const st = state.spectrum
    if (state.phase === 'INPUT') {
      if (bot.id !== st.clueGiverId || now < dueAt(state, bot, 'clue')) return null
      const near = BOT_CLUE_BANK.filter((entry) => Math.abs(entry.value - st.target) <= 16)
      const pair = SPECTRUM_PAIRS[st.pairIndex]
      const fallbackClue =
        st.target < 50
          ? `Closer to "${pair.left}" than you'd think.`
          : `Basically "${pair.right}" with a tiny bit of restraint.`
      const base = near.length ? pick(near).text : fallbackClue
      const prefix = isWild(bot) ? pick(['Okay, hear me out: ', 'Picture this — ', 'Vibes only: ']) : ''
      return { type: 'spectrumClue', text: (prefix + base).slice(0, 135) }
    }
    if (state.phase === 'VOTE') {
      if (bot.id === st.clueGiverId || now < dueAt(state, bot, 'guess')) return null
      const spread = isWild(bot) ? 26 : 12
      let guess = Math.round(st.target + (Math.random() * 2 - 1) * spread)
      if (isWild(bot) && Math.random() < 0.25) guess = clamp(st.target + 38, 0, 100)
      return { type: 'spectrumGuess', value: clamp(guess, 0, 100) }
    }
    return null
  }

  if (game === 'pitch' && state.pitch) {
    const st = state.pitch
    if (state.phase === 'INPUT') {
      if (now < dueAt(state, bot, 'pitch')) return null
      const options = st.options[bot.id]
      if (!options?.length) return null
      const option = options[Math.floor(Math.random() * options.length)]
      const buzz = pick(PITCH_BUZZWORDS)
      const audience = pick(PITCH_AUDIENCES)
      const templates = [
        `${option.product} that ${lowerFirst(option.constraint)}, now with ${buzz} for ${audience}.`,
        `${option.product} for ${audience} who demand ${buzz}, except ${lowerFirst(option.constraint)}.`,
        `We took ${lowerFirst(option.product)} and added ${buzz}. The catch? It ${lowerFirst(option.constraint)}.`,
      ]
      return { type: 'pitchSubmit', optionIndex: options.indexOf(option), text: pick(templates).slice(0, 185) }
    }
    if (state.phase === 'VOTE') {
      if (now < dueAt(state, bot, 'ballot')) return null
      const all = Object.keys(st.submissions)
      if (all.length < 3) return null
      const candidates = all.length >= 4 ? all.filter((id) => id !== bot.id) : all
      if (candidates.length < 3) return null
      const picks = shuffle(candidates).slice(0, 3)
      const ballot = {
        fundable: picks[0],
        unhinged: picks[1],
        useful: picks[2],
      }
      return { type: 'pitchBallot', ballot }
    }
    return null
  }

  if (game === 'alibi' && state.alibi) {
    const st = state.alibi
    if (state.phase === 'INPUT') {
      if (now < dueAt(state, bot, 'alibi')) return null
      if (st.impostors.includes(bot.id)) {
        return { type: 'alibiSubmit', text: pick(BOT_ALIBI_IMPOSTOR) }
      }
      const opener = pick(BOT_ALIBI_OPENERS)
      return { type: 'alibiSubmit', text: `${opener} ${st.card.passphrase.toLowerCase()} situation.`.slice(0, 185) }
    }
    if (state.phase === 'VOTE') {
      if (now < dueAt(state, bot, 'vote')) return null
      const others = st.participants.filter((id) => id !== bot.id)
      if (!others.length) return null
      if (st.impostors.includes(bot.id)) {
        const survivors = others.filter((id) => !st.impostors.includes(id))
        return { type: 'alibiVote', suspectId: pick(survivors.length ? survivors : others) }
      }
      const suspects = others.filter((id) => {
        const alibi = st.alibis[id]?.toLowerCase() ?? ''
        const words = st.card.passphrase.toLowerCase().split(' ')
        return alibi && !words.some((word) => alibi.includes(word))
      })
      const target =
        suspects.length && Math.random() < 0.72
          ? pick(suspects)
          : pick(others)
      return { type: 'alibiVote', suspectId: target }
    }
    return null
  }

  if (game === 'telephone' && state.telephone) {
    const st = state.telephone
    if (state.phase === 'INPUT' && st.step === 1) {
      if (now < dueAt(state, bot, 'phrase')) return null
      const used = new Set(st.chains.map((c) => c.phrase).filter(Boolean))
      const options = PHONE_PHRASES.filter((p) => !used.has(p))
      const phrase = pick(options.length ? options : PHONE_PHRASES)
      return { type: 'phonePhrase', text: phrase }
    }
    if (state.phase === 'INPUT' && st.step === 2) {
      if (now < dueAt(state, bot, 'emoji')) return null
      const chain = st.chains.find((c) => c.translatorId === bot.id)
      if (!chain?.phrase) return null
      return { type: 'phoneEmoji', emojis: phraseToEmojis(chain.phrase) }
    }
    if (state.phase === 'GUESS') {
      if (now < dueAt(state, bot, 'guess')) return null
      const chain = st.chains.find((c) => c.guesserId === bot.id)
      if (!chain?.emojis) return null
      const guesses = shuffle(PHONE_PHRASES)
      const phrase = guesses.find((p) => EMOJI_HINTS.some((hint) => hint.test.test(p) && hint.emojis.some((e) => chain.emojis.includes(e)))) ?? guesses[0]
      const text = Math.random() < 0.4 ? `I think it was ${lowerFirst(phrase)}.`.slice(0, 135) : phrase
      return { type: 'phoneGuess', text }
    }
    if (state.phase === 'REVEAL') {
      if (now < dueAt(state, bot, 'star')) return null
      const options = st.chains.filter(
        (c) => c.authorId !== bot.id && c.translatorId !== bot.id && c.guesserId !== bot.id,
      )
      const pool = options.length ? options : st.chains
      if (!pool.length) return null
      return { type: 'phoneStar', chainId: pick(pool).id }
    }
    return null
  }

  if (game === 'auction' && state.auction) {
    if (state.phase !== 'INPUT') return null
    if (now < dueAt(state, bot, 'bet')) return null
    const affordable = [10, 25, 50].filter((bet) => bet <= bot.score)
    if (!affordable.length) return null
    const stance = Math.random() < 0.58 ? 'agree' : 'disagree'
    const percent = clamp(Math.round(32 + Math.random() * 48), 0, 100)
    return { type: 'auctionBet', stance, percent, bet: pick(affordable) }
  }

  if (game === 'trivia' && state.trivia) {
    if (state.phase !== 'INPUT') return null
    if (now < dueAt(state, bot, 'answer')) return null
    const question = TRIVIA_QUESTIONS[state.trivia.questionIndex]
    if (!question) return null
    const roll = hashString(`${bot.id}-${state.round}-trivia`) % 100
    const wrong = question.choices.map((_, index) => index).filter((index) => index !== question.answer)
    const choice = roll < 62 || !wrong.length ? question.answer : pick(wrong)
    return { type: 'triviaAnswer', choice }
  }

  if (game === 'thisorthat' && state.thisOrThat) {
    if (state.phase !== 'VOTE') return null
    if (now < dueAt(state, bot, 'side')) return null
    const roll = hashString(`${bot.id}-${state.round}-side`) % 100
    const label = THIS_OR_THAT[state.thisOrThat.pair[0]]?.label.toLowerCase() ?? ''
    const side: 0 | 1 = roll < (label === 'coffee' ? 64 : 50) ? 0 : 1
    return { type: 'thisOrThatVote', side }
  }

  if (game === 'wordbomb' && state.wordBomb) {
    if (state.phase !== 'INPUT') return null
    if (now < dueAt(state, bot, 'word')) return null
    const pool = WORD_BOMB_WORDS[state.wordBomb.combo] ?? []
    const taken = new Set(Object.values(state.wordBomb.words).map((word) => normalizeWord(word)))
    const options = pool.filter((word) => !taken.has(word))
    if (!options.length) return null
    const index = (hashString(`${bot.id}-${state.round}-word`) + state.round) % options.length
    return { type: 'wordBombWord', text: options[index] }
  }

  if (game === 'thinkalike' && state.thinkAlike) {
    if (state.phase !== 'INPUT') return null
    if (now < dueAt(state, bot, 'alike')) return null
    const prompt = THINK_ALIKE_PROMPTS[state.thinkAlike.promptIndex]
    if (!prompt?.answers.length) return null
    // Half the time a bot takes the obvious answer, the way most humans do.
    const roll = hashString(`${bot.id}-${state.round}-alike`) % 100
    const index = roll < 50 ? 0 : roll % prompt.answers.length
    const answer = prompt.answers[index]
    return { type: 'thinkAlikeAnswer', text: answer.charAt(0).toUpperCase() + answer.slice(1) }
  }

  return null
}

export function runBots(state: PartyState, now = Date.now()): PartyState {
  if (state.phase === 'LOBBY' || !state.gameId) return state
  let next = state
  const bots = state.players.filter((p) => p.isBot)
  if (!bots.length) return next
  for (const bot of bots) {
    if (!playerById(next, bot.id)) continue
    const action = chooseAction(next, bot, now)
    if (action) next = applyAction(next, bot.id, action, now)
  }
  return next
}

export { phraseToEmojis }
