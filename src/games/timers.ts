/** Shared game timing values. Keep the lobby options and the engine in one place. */
export const PHASE_TIMER_OPTIONS = [90, 120, 180] as const
export type PhaseTimerSeconds = (typeof PHASE_TIMER_OPTIONS)[number]
export const DEFAULT_TIMER_SECONDS: PhaseTimerSeconds = 120

/** The Telephone chain reveal adds one chain per interval. */
export const PHONE_CHAIN_REVEAL_MS = 1700
export const TELEPHONE_REVEAL_SECONDS = 40
