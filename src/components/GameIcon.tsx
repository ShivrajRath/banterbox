import { Bomb, Brain, Gavel, HelpCircle, Radio, Rocket, Search, Shuffle, Smile } from 'lucide-react'
import type { GameMeta } from '../games'
import { cn } from '../lib/utils'

const ICONS = {
  radio: Radio,
  rocket: Rocket,
  search: Search,
  smile: Smile,
  gavel: Gavel,
  help: HelpCircle,
  shuffle: Shuffle,
  bomb: Bomb,
  brain: Brain,
} as const

export function GameIcon({
  game,
  size = 'md',
  className,
}: {
  game: GameMeta
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const Icon = ICONS[game.icon]
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-2xl border',
        size === 'sm' && 'h-9 w-9',
        size === 'md' && 'h-11 w-11',
        size === 'lg' && 'h-14 w-14 rounded-3xl',
        className,
      )}
      style={{ color: game.accent, background: `${game.accent}18`, borderColor: `${game.accent}33` }}
      aria-hidden="true"
    >
      <Icon className={size === 'lg' ? 'h-7 w-7' : size === 'md' ? 'h-5 w-5' : 'h-4 w-4'} />
    </span>
  )
}
