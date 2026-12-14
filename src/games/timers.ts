import type { GameId } from '../types'

/** Shared game timing values. Keep the lobby options and the engine in one place. */
export const PHASE_TIMER_OPTIONS = [45, 60, 90] as const
export type PhaseTimerSeconds = (typeof PHASE_TIMER_OPTIONS)[number]
export const DEFAULT_TIMER_SECONDS: PhaseTimerSeconds = 90
/** A new room plays seven rounds unless the host changes it. */
export const DEFAULT_ROUNDS = 7

/** Older rooms can hold a timer the picker no longer offers. Map it to the nearest current option. */
const RETIRED_TIMER_SECONDS: Record<number, PhaseTimerSeconds> = { 120: 60, 180: 90 }

export function normalizeTimerSeconds(value: number): PhaseTimerSeconds {
  if (PHASE_TIMER_OPTIONS.includes(value as PhaseTimerSeconds)) return value as PhaseTimerSeconds
  return RETIRED_TIMER_SECONDS[value] ?? DEFAULT_TIMER_SECONDS
}

export const SCOREBOARD_SECONDS = 12

/** The two collaborative games. No scores, no rounds: one shared session each. */
export const STORY_TURN_SECONDS = 60
/** The host waits this long past a turn timer before it writes a fallback line. */
export const STORY_AUTO_GRACE_MS = 1400
export const MURAL_SECONDS = 60

/** Secret Gift: the picker picks the gift they would keep, in secret, then the room guesses. */
export const GIFT_PICK_SECONDS = 30
export const GIFT_GUESS_SECONDS = 40
export const GIFT_REVEAL_SECONDS = 14

/** Secret Dossier: the fact drop, then the deduction boards. */
export const DOSSIER_WRITE_SECONDS = 35
export const DOSSIER_LINK_SECONDS = 70
/** Each fact shows the guess map, then the truth. */
export const DOSSIER_BANTER_SECONDS = 10
export const DOSSIER_TRUTH_SECONDS = 12

/** Split Decision: the blind pick, then the banter window. */
export const SPLIT_PICK_SECONDS = 15
export const SPLIT_BANTER_SECONDS = 18

/** Every trivia question gets the same short clock. */
export const TRIVIA_SECONDS = 20
/** Typing rounds (emoji riddle and drawing guesses) get at least one minute. */
const TYPING_MIN_SECONDS = 60

/** Trivia uses its own short clock. Typing rounds keep one minute or more. */
export function phaseSecondsFor(gameId: GameId, baseSeconds: number): number {
  if (gameId === 'trivia') return TRIVIA_SECONDS
  return Math.max(TYPING_MIN_SECONDS, baseSeconds)
}
