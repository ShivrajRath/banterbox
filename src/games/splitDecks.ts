import type { SplitPromptPair } from '../types'

export type SplitDeck = {
  id: string
  name: string
  blurb: string
  emoji: string
  prompts: SplitPromptPair[]
}

/** Prompt decks for Split Decision. Only the index travels over the wire. */
export const SPLIT_DECKS: SplitDeck[] = [
  {
    id: 'classic',
    name: 'Everyday Classics',
    blurb: 'The small choices that start big arguments.',
    emoji: '☕',
    prompts: [
      { category: 'Vacation', a: 'Beach', b: 'Mountain' },
      { category: 'Circadian Rhythm', a: 'Night Owl', b: 'Early Bird' },
      { category: 'Morning Fuel', a: 'Coffee', b: 'Tea' },
      { category: 'Flight Seat', a: 'Window', b: 'Aisle' },
      { category: 'Phone Weather', a: 'Texts', b: 'Voice Notes' },
      { category: 'Weekend Mode', a: 'Sleep In', b: 'Up Early' },
      { category: 'Snack Run', a: 'Sweet', b: 'Salty' },
      { category: 'Movie Night', a: 'Cinema', b: 'Couch' },
      { category: 'Groceries', a: 'Stick to the List', b: 'Wander the Aisles' },
      { category: 'Directions', a: 'Ask Someone', b: 'Guess and Go' },
      { category: 'Party Arrival', a: 'On Time', b: 'Fashionably Late' },
      { category: 'Kitchen', a: 'Cook It', b: 'Order In' },
    ],
  },
  {
    id: 'work',
    name: 'Remote Work Habits',
    blurb: 'Every call has an opinion. Bring yours.',
    emoji: '🧑‍💻',
    prompts: [
      { category: 'Email Style', a: 'Inbox Zero', b: '10,000+ Unread' },
      { category: 'Meeting Mode', a: 'Camera On', b: 'Camera Off' },
      { category: 'Communication', a: 'Quick Huddle', b: 'Long Async Message' },
      { category: 'Desk Setup', a: 'One Ultrawide', b: 'Dual Screens' },
      { category: 'Calendar', a: 'Packed', b: 'Wide Open' },
      { category: 'Focus Music', a: 'With Lyrics', b: 'Instrumental' },
      { category: 'Lunch Break', a: 'Away From the Desk', b: 'Al Desko' },
      { category: 'Notifications', a: 'All On', b: 'Silent' },
      { category: 'Standup', a: 'Fast and Short', b: 'Every Detail' },
      { category: 'Home Office', a: 'Quiet Room', b: 'Coffee Shop' },
      { category: 'Chat Replies', a: 'Right Away', b: 'End of Day' },
      { category: 'Background', a: 'Blur On', b: 'Show the Room' },
    ],
  },
  {
    id: 'travel',
    name: 'Food & Travel',
    blurb: 'Pick a side, then defend it at lunch.',
    emoji: '🍕',
    prompts: [
      { category: 'Breakfast', a: 'Sweet', b: 'Savory' },
      { category: 'Pizza', a: 'Pineapple', b: 'No Pineapple' },
      { category: 'Noodles', a: 'Slurp Loud', b: 'Keep It Quiet' },
      { category: 'Spice', a: 'Mild', b: 'Extra Hot' },
      { category: 'Travel Style', a: 'Plan Every Stop', b: 'Wing It' },
      { category: 'Airport', a: 'Three Hours Early', b: 'Cutting It Close' },
      { category: 'Luggage', a: 'Carry-On Only', b: 'Check a Bag' },
      { category: 'Hotel', a: 'Big Breakfast', b: 'Sleep In' },
      { category: 'Coffee Order', a: 'Black', b: 'Oat Latte' },
      { category: 'Street Food', a: 'Try Every Stall', b: 'Stick to One' },
      { category: 'Trip Photos', a: 'Snap Everything', b: 'Just Look' },
      { category: 'Dessert', a: 'Chocolate', b: 'Fruit' },
    ],
  },
  {
    id: 'wild',
    name: 'Wild Hypotheticals',
    blurb: 'No wrong answers. Strong opinions only.',
    emoji: '🛸',
    prompts: [
      { category: 'Superpower', a: 'Teleportation', b: 'Time Travel' },
      { category: 'Seasons', a: 'Endless Summer', b: 'Crisp Autumn' },
      { category: 'Movies', a: 'Rewatch Favorites', b: 'Always Something New' },
      { category: 'Aliens Land', a: 'Say Hello', b: 'Drive Away' },
      { category: 'Invisibility', a: 'Very Useful', b: 'Overrated' },
      { category: 'Money', a: 'Win It', b: 'Earn It' },
      { category: 'Robot Friend', a: 'Talk Every Day', b: 'Work Only' },
      { category: 'Night Sky', a: 'Stars', b: 'City Lights' },
      { category: 'Time Machine', a: 'Fix One Day', b: 'See the Future' },
      { category: 'Rainy Day', a: 'Read', b: 'Game' },
      { category: 'One Song', a: 'One Hit Wonder', b: 'Slow Burn Classic' },
      { category: 'Pet Dragon', a: 'House Pet', b: 'Keep It Wild' },
    ],
  },
]

export const SPLIT_ROUND_OPTIONS = [8, 10] as const
export type SplitRoundOption = (typeof SPLIT_ROUND_OPTIONS)[number]
export const SPLIT_DEFAULT_ROUNDS: SplitRoundOption = 8

/** Two flame tokens per player per game. */
export const SPLIT_FLAME_TOKENS = 2
/** One room prompt per player, and a small cap on the whole deck. */
export const SPLIT_CUSTOM_MAX = 12

const CATEGORY_MAX = 24
const OPTION_MAX = 28

/** Read "Category: Beach vs Mountain" or just "Beach vs Mountain". */
export function parseSplitPrompt(raw: string): SplitPromptPair | null {
  const text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
  if (!text) return null
  let category = 'Room pick'
  let rest = text
  const colon = text.indexOf(':')
  if (colon > 0 && colon <= CATEGORY_MAX) {
    const label = text.slice(0, colon).trim()
    if (label) category = label
    rest = text.slice(colon + 1).trim()
  }
  const parts = rest.split(/\s+(?:vs\.?|versus|or)\s+/i)
  if (parts.length !== 2) return null
  const a = parts[0].trim().slice(0, OPTION_MAX)
  const b = parts[1].trim().slice(0, OPTION_MAX)
  if (!a || !b) return null
  return { category: category.slice(0, CATEGORY_MAX), a, b }
}
