import confetti from 'canvas-confetti'
import { themeById } from './themes'

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function themeColors(): string[] {
  const id = typeof document === 'undefined' ? undefined : document.documentElement.dataset.theme
  return themeById(id).confetti
}

export function burstConfetti(): void {
  if (reducedMotion()) return
  confetti({
    particleCount: 80,
    spread: 68,
    startVelocity: 34,
    origin: { x: 0.5, y: 0.72 },
    colors: themeColors(),
    disableForReducedMotion: true,
  })
}

export function celebrate(): void {
  if (reducedMotion()) return
  const colors = themeColors()
  confetti({ particleCount: 90, spread: 80, origin: { x: 0.2, y: 0.7 }, colors, disableForReducedMotion: true })
  confetti({ particleCount: 90, spread: 80, origin: { x: 0.8, y: 0.7 }, colors, disableForReducedMotion: true })
  window.setTimeout(() => {
    confetti({
      particleCount: 130,
      spread: 110,
      startVelocity: 28,
      origin: { x: 0.5, y: 0.35 },
      colors,
      disableForReducedMotion: true,
    })
  }, 220)
}
