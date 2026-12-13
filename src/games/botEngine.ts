import type { PartyAction, PartyState, Player } from '../types'
import { applyAction, gameParticipants, playerById } from './engine'
import { DRAW_WORDS, EMOJI_RIDDLES } from './decks'
import { hashString, pick } from '../lib/utils'

/** A repeatable delay, so bots do not all act on the same tick. */
function waitFor(bot: Player, salt: string, min: number, spread: number): number {
  return min + (hashString(`${salt}-${bot.id}`) % spread)
}

function chooseAction(state: PartyState, bot: Player, now: number): PartyAction | null {
  const game = state.gameId
  if (!game) return null
  if (!gameParticipants(state).includes(bot.id)) return null

  if (game === 'trivia' && state.trivia) {
    if (state.phase !== 'INPUT') return null
    if (state.trivia.answers[bot.id] !== undefined) return null
    if (now < state.phaseStartedAt + waitFor(bot, `quiz-${state.round}`, 2600, 5200)) return null
    const st = state.trivia
    const wrong = st.choices.map((_, index) => index).filter((index) => index !== st.answer)
    const lucky = hashString(`${bot.id}-${state.round}-quiz`) % 100 < 62
    const choice = lucky || !wrong.length ? st.answer : pick(wrong)
    return { type: 'triviaAnswer', choice }
  }

  if (game === 'draw' && state.draw) {
    if (state.phase !== 'INPUT') return null
    const st = state.draw
    if (bot.id === st.drawerId) return null
    const last = st.guesses[bot.id]
    if (last?.correct) return null
    const due = last
      ? last.at + waitFor(bot, `draw-retry-${state.round}-${last.at}`, 9000, 6000)
      : state.phaseStartedAt + waitFor(bot, `draw-first-${state.round}`, 5000, 9000)
    if (now < due) return null
    const word = DRAW_WORDS[st.wordIndex]?.word ?? ''
    const chance = last ? 45 : 25
    const lucky = hashString(`${bot.id}-${state.round}-${last?.at ?? 0}-draw`) % 100 < chance
    const wrongWord = pick(DRAW_WORDS.filter((entry) => entry.word !== word)).word
    return { type: 'drawGuess', text: lucky ? word : wrongWord }
  }

  if (game === 'emoji' && state.emoji) {
    if (state.phase !== 'INPUT') return null
    const st = state.emoji
    if (st.correctIds.includes(bot.id)) return null
    const last = st.guesses[bot.id]
    const due = last
      ? last.at + waitFor(bot, `emoji-retry-${state.round}-${last.at}`, 8000, 6000)
      : state.phaseStartedAt + waitFor(bot, `emoji-first-${state.round}`, 3500, 8000)
    if (now < due) return null
    const riddle = EMOJI_RIDDLES[st.riddleIndex]
    if (!riddle) return null
    const chance = last ? 40 : 28
    const lucky = hashString(`${bot.id}-${state.round}-${last?.at ?? 0}-emoji`) % 100 < chance
    const wrongAnswer = pick(EMOJI_RIDDLES.filter((entry) => entry.answer !== riddle.answer)).answer
    return { type: 'emojiGuess', text: lucky ? riddle.answer : wrongAnswer }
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
