import type { GameMeta } from '../games'
import { cn } from '../lib/utils'

type IconKey = GameMeta['icon']

/** Each game gets its own silhouette, so the tiles differ from far away. */
const SHAPES: Record<IconKey, string> = {
  help: 'rounded-[0.9rem]',
  pencil: 'rounded-[1.1rem] -rotate-[8deg]',
  smile: 'rounded-full',
  gift: 'rounded-[0.85rem] -rotate-[2deg]',
  split: 'rounded-[0.7rem] rotate-[3deg]',
  book: 'rounded-tl-[0.35rem] rounded-tr-[1.15rem] rounded-br-[0.7rem] rounded-bl-[0.35rem]',
  palette: 'rounded-[0.35rem]',
  file: 'rounded-[0.55rem] -rotate-[3deg]',
}

const SIZES = {
  sm: { tile: 'h-9 w-9', pad: 'p-[12%]' },
  md: { tile: 'h-11 w-11', pad: 'p-[12%]' },
  lg: { tile: 'h-14 w-14', pad: 'p-[11%]' },
} as const

/** Mix an accent color with the dark ink, so the mark reads on a pale tile. */
function deepTone(hex: string, mix = 0.55): string {
  const raw = hex.replace('#', '')
  const full = raw.length === 3 ? raw.split('').map((part) => part + part).join('') : raw
  const value = Number.parseInt(full, 16)
  if (Number.isNaN(value)) return '#0f172a'
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255]
  const ink = [15, 23, 42]
  const mixed = channels.map((channel, index) => Math.round(channel * (1 - mix) + ink[index] * mix))
  return `rgb(${mixed[0]} ${mixed[1]} ${mixed[2]})`
}

function Motif({ icon }: { icon: IconKey }) {
  switch (icon) {
    case 'help':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <g
            className="g-quiz-mark"
            stroke="currentColor"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17.6 17.4c0-4 2.8-6.9 6.5-6.9s6.4 2.7 6.4 6.4c0 3.2-2.1 4.6-4.2 6.2-1.6 1.3-2.4 2.3-2.4 4.1" />
          </g>
          <circle className="g-quiz-dot" cx="24" cy="32.4" r="2.2" fill="currentColor" />
          {[0, 1, 2, 3].map((index) => (
            <rect
              key={index}
              className="g-pip"
              x={13.4 + index * 5.8}
              y={39.5}
              width="4.2"
              height="4.2"
              rx="1.3"
              fill="currentColor"
              style={{ animationDelay: `${index * 0.45}s` }}
            />
          ))}
        </svg>
      )
    case 'pencil':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <path
            className="g-pencil"
            d="M14.5 30.4 17.6 21 30 11.6l4.4 5.5L22 27.4l-7.5 3Z"
            fill="currentColor"
          />
          <path d="M29.6 12.4 34 17.9" stroke="#fff" strokeOpacity=".65" strokeWidth="1.7" strokeLinecap="round" />
          <path
            className="g-squiggle"
            d="M10 39.6c3.4-4.6 5.8 4.6 9.3 0s5.8 4.6 9.3 0 5.8 4.6 9.3 0"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray="70"
          />
        </svg>
      )
    case 'smile':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth="2.8" />
          <ellipse className="g-eye" cx="19.4" cy="21.4" rx="2.2" ry="2.7" fill="currentColor" />
          <ellipse
            className="g-eye"
            cx="28.6"
            cy="21.4"
            rx="2.2"
            ry="2.7"
            fill="currentColor"
            style={{ animationDelay: '0.08s' }}
          />
          <path d="M18.4 28c2 3.1 3.9 4.4 5.6 4.4s3.6-1.3 5.6-4.4" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      )
    case 'gift':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <rect x="9.5" y="20.5" width="29" height="18" rx="2.6" fill="currentColor" />
          <rect x="7.5" y="14.6" width="33" height="7.8" rx="2.2" fill="currentColor" />
          <path d="M24 14.6v23.9" stroke="#fff" strokeOpacity=".72" strokeWidth="3.2" />
          <path
            className="g-gift-bow"
            d="M24 13.8c-4.7 0-8.6-2.2-8.6-5.2 0-2.1 1.7-3.6 3.8-3.6 3.2 0 4.8 4.6 4.8 8.8 0-4.2 1.6-8.8 4.8-8.8 2.1 0 3.8 1.5 3.8 3.6 0 3-3.9 5.2-8.6 5.2Z"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'split':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <path d="M24 5v38" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" strokeOpacity=".5" />
          <g className="g-split" fill="currentColor">
            <path d="M8.5 15.5 19.5 24l-11 8.5z" />
            <path d="M39.5 15.5 28.5 24l11 8.5z" />
          </g>
          <circle cx="24" cy="10" r="3.4" fill="currentColor" />
          <circle cx="24" cy="38" r="3.4" fill="currentColor" />
        </svg>
      )
    case 'book':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <path
            d="M13 9.5h14.5L36 18v20.5H13z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path className="g-fold" d="M27.5 9.5V18H36" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          {[0, 1, 2].map((index) => (
            <path
              key={index}
              className="g-paper-line"
              d={`M17.5 ${23.5 + index * 5.6}h11`}
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              style={{ animationDelay: `${index * 0.4}s` }}
            />
          ))}
        </svg>
      )
    case 'file':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          <path d="M13 8.5h14.5L36 17v22.5H13z" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
          {[0, 1, 2].map((index) => (
            <path
              key={index}
              className="g-paper-line"
              d={`M17.5 ${19 + index * 4.6}h7`}
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              style={{ animationDelay: `${index * 0.4}s` }}
            />
          ))}
          <g className="g-dossier">
            <circle cx="30" cy="29.5" r="5.6" stroke="currentColor" strokeWidth="2.6" />
            <path d="M34 33.6 38.5 38" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        </svg>
      )
    case 'palette':
      return (
        <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" aria-hidden="true">
          {[
            [9, 9],
            [24.5, 9],
            [9, 24.5],
            [24.5, 24.5],
          ].map(([x, y], index) => (
            <rect
              key={`${x}-${y}`}
              className="g-mural"
              x={x}
              y={y}
              width="14.5"
              height="14.5"
              rx="2.6"
              fill="currentColor"
              style={{ animationDelay: `${index * 0.34}s` }}
            />
          ))}
          <path d="M24 5.5v37M5.5 24h37" stroke="currentColor" strokeOpacity=".4" strokeWidth="1.5" strokeDasharray="2 4" />
        </svg>
      )
  }
}

/** An animated game emblem: its own shape, texture and moving motif. */
export function GameIcon({
  game,
  size = 'md',
  className,
}: {
  game: GameMeta
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const dims = SIZES[size]
  const ink = deepTone(game.accent)
  return (
    <span
      data-icon={game.icon}
      className={cn(
        'game-tile flex shrink-0 items-center justify-center border',
        SHAPES[game.icon],
        dims.tile,
        className,
      )}
      style={{
        color: ink,
        background: `linear-gradient(150deg, ${game.accent}5c, ${game.accent}1f 58%, #ffffff)`,
        borderColor: `${game.accent}80`,
      }}
      aria-hidden="true"
    >
      <span className={cn('relative block h-full w-full drop-shadow-[0_1px_0_rgba(255,255,255,.6)]', dims.pad)}>
        <Motif icon={game.icon} />
      </span>
    </span>
  )
}
