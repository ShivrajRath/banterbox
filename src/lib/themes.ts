export type ThemeId =
  | 'classic'
  | 'winter'
  | 'valentine'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'halloween'
  | 'holiday'
  | 'newyear'

export type Theme = {
  id: ThemeId
  name: string
  /** Short picker label. Falls back to the name. */
  label?: string
  emoji: string
  tagline: string
  confetti: string[]
}

// Each id needs a matching [data-theme] palette in src/index.css.
export const THEMES: Theme[] = [
  {
    id: 'classic',
    name: 'Classic',
    emoji: '✨',
    tagline: 'The original Banterbox mood.',
    confetti: ['#FB7185', '#FBBF24', '#34D399', '#38BDF8', '#A78BFA'],
  },
  {
    id: 'winter',
    name: 'Winter',
    emoji: '❄️',
    tagline: 'Cold outside, warm chaos inside.',
    confetti: ['#7DD3FC', '#E2E8F0', '#A5B4FC', '#5EEAD4'],
  },
  {
    id: 'valentine',
    name: 'Valentine',
    label: 'Hearts',
    emoji: '💘',
    tagline: 'Love is in the air. So is the betrayal.',
    confetti: ['#F43F5E', '#F472B6', '#DC2626', '#F8FAFC'],
  },
  {
    id: 'spring',
    name: 'Spring',
    emoji: '🌸',
    tagline: 'Fresh flowers, fresh nonsense.',
    confetti: ['#F472B6', '#4ADE80', '#38BDF8', '#FDE047'],
  },
  {
    id: 'summer',
    name: 'Summer',
    emoji: '☀️',
    tagline: 'Sun out, filters off.',
    confetti: ['#38BDF8', '#FDE047', '#FB923C', '#34D399'],
  },
  {
    id: 'autumn',
    name: 'Autumn',
    emoji: '🍂',
    tagline: 'Cosy jumpers, crunchy leaves, hot takes.',
    confetti: ['#F97316', '#DC2626', '#EAB308', '#A16207'],
  },
  {
    id: 'halloween',
    name: 'Halloween',
    label: 'Spooky',
    emoji: '🎃',
    tagline: 'Spooky season. Bring a brave guess.',
    confetti: ['#F97316', '#A855F7', '#A3E635', '#F8FAFC'],
  },
  {
    id: 'holiday',
    name: 'Holiday',
    emoji: '🎄',
    tagline: 'Mulled drinks, warm rooms, merry chaos.',
    confetti: ['#EF4444', '#22C55E', '#FACC15', '#F8FAFC'],
  },
  {
    id: 'newyear',
    name: 'New Year',
    emoji: '🎆',
    tagline: 'New year, same questionable takes.',
    confetti: ['#FACC15', '#F472B6', '#38BDF8', '#A855F7'],
  },
]

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((theme) => theme.id === value)
}

export function themeById(value: unknown): Theme {
  return THEMES.find((theme) => theme.id === value) ?? THEMES[0]
}

/** Resolve the room mood. Old rooms without a theme get the current season. */
export function themeForState(value: unknown, date = new Date()): Theme {
  return isThemeId(value) ? themeById(value) : themeById(seasonalThemeFor(date))
}

/** Pick a mood from the date. Halloween, holidays and Valentine's win over the season. */
export function seasonalThemeFor(date: Date): ThemeId {
  if (Number.isNaN(date.getTime())) return 'classic'
  const month = date.getMonth() + 1
  const day = date.getDate()

  if (month === 10 && day >= 15) return 'halloween'
  if ((month === 12 && day >= 31) || (month === 1 && day <= 2)) return 'newyear'
  if (month === 12) return 'holiday'
  if (month === 2 && day >= 2 && day <= 14) return 'valentine'
  if (month === 1 || month === 2) return 'winter'
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  if (month >= 9 && month <= 11) return 'autumn'
  return 'classic'
}
