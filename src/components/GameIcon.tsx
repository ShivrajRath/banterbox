import { BookOpen, HelpCircle, Music, Palette, Pencil, Smile } from 'lucide-react'
import type { GameMeta } from '../games'
import { cn } from '../lib/utils'

const ICONS = {
  help: HelpCircle,
  pencil: Pencil,
  smile: Smile,
  book: BookOpen,
  palette: Palette,
  music: Music,
} as const

/**
 * An animated game emblem: a soft glow, a slow dashed orbit and a moving mark.
 * The motion is CSS only, and it stops for players who ask for reduced motion.
 */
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
      data-icon={game.icon}
      className={cn(
        'game-icon flex shrink-0 items-center justify-center rounded-2xl border',
        size === 'sm' && 'h-9 w-9',
        size === 'md' && 'h-11 w-11',
        size === 'lg' && 'h-14 w-14 rounded-3xl',
        className,
      )}
      style={{
        color: game.accent,
        background: `linear-gradient(145deg, ${game.accent}30, ${game.accent}0f 58%, #ffffff)`,
        borderColor: `${game.accent}45`,
      }}
      aria-hidden="true"
    >
      <span className="game-icon-glow" style={{ background: game.accent }} />
      <svg className="game-icon-ring" viewBox="0 0 48 48" fill="none">
        <circle
          cx="24"
          cy="24"
          r="17"
          stroke={`${game.accent}66`}
          strokeWidth="1.4"
          strokeDasharray="3 7"
          strokeLinecap="round"
        />
      </svg>
      <Icon
        className={cn('game-icon-mark', size === 'lg' ? 'h-7 w-7' : size === 'md' ? 'h-5 w-5' : 'h-4 w-4')}
        strokeWidth={2.3}
      />
      {size !== 'sm' ? (
        <>
          <span className="game-icon-spark" style={{ top: '16%', right: '18%' }} />
          <span className="game-icon-spark" style={{ bottom: '18%', left: '20%', animationDelay: '1.1s' }} />
        </>
      ) : null}
    </span>
  )
}
