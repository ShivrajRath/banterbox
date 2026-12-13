/** Shared game timing values. Keep the lobby options and the engine in one place. */
export const PHASE_TIMER_OPTIONS = [90, 120, 180] as const
export type PhaseTimerSeconds = (typeof PHASE_TIMER_OPTIONS)[number]
export const DEFAULT_TIMER_SECONDS: PhaseTimerSeconds = 120

/** Drawing rounds use the lobby timer. Trivia and emoji rounds use short fixed clocks. */
export const TRIVIA_SECONDS = 30
export const EMOJI_SECONDS = 60
export const REVEAL_SECONDS = 16
export const SCOREBOARD_SECONDS = 14
