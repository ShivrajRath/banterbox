export type GiftOption = {
  name: string
  emoji: string
  /** One short line of flavor, so each gift has a personality. */
  note: string
}

/** Six gifts go on the table each round. */
export const GIFT_OPTIONS_PER_ROUND = 6

/**
 * The room reads the picker from these gifts. Mix the lovely, the safe and the silly,
 * because the fun is in guessing what one person would actually keep for themselves.
 */
export const GIFTS: GiftOption[] = [
  { name: 'A box of posh chocolate', emoji: '🍫', note: 'Gone before the walk home.' },
  { name: 'A pair of fluffy socks', emoji: '🧦', note: 'Warm feet, zero risk.' },
  { name: 'A tiny cactus', emoji: '🌵', note: 'A pet that never needs you.' },
  { name: 'A rubber duck', emoji: '🦆', note: 'Bath time, upgraded.' },
  { name: 'A retro board game', emoji: '🎲', note: 'A family fight in a box.' },
  { name: 'A huge teddy bear', emoji: '🧸', note: 'Big soft energy.' },
  { name: 'A paint set', emoji: '🎨', note: 'For a bold new hobby.' },
  { name: 'A scented candle', emoji: '🕯️', note: 'Smells like cozy.' },
  { name: 'Wireless headphones', emoji: '🎧', note: 'The gift of silence.' },
  { name: 'A bookshelf plant', emoji: '🪴', note: 'It will outgrow the flat.' },
  { name: 'A box of clementines', emoji: '🍊', note: 'The classic festive snack.' },
  { name: 'A 1000-piece puzzle', emoji: '🧩', note: 'One piece is always lost.' },
  { name: 'A stack of paperbacks', emoji: '📚', note: 'A whole winter indoors.' },
  { name: 'A knitted scarf', emoji: '🧣', note: 'Made by a proud nan.' },
  { name: 'A bottle of bubbly', emoji: '🥂', note: 'Pop it for no reason.' },
  { name: 'A popcorn machine', emoji: '🍿', note: 'Movie night authority.' },
  { name: 'A wooden sled', emoji: '🛷', note: 'For the one hill in town.' },
  { name: 'Leather gloves', emoji: '🧤', note: 'Look rich, stay warm.' },
  { name: 'A yo-yo', emoji: '🪀', note: 'Nostalgia on a string.' },
  { name: 'A karaoke mic', emoji: '🎤', note: 'Brave choices only.' },
  { name: 'Fancy hand cream', emoji: '🧴', note: 'Office safe, always welcome.' },
  { name: 'A singing fish', emoji: '🐟', note: 'It sings when you walk past.' },
  { name: 'A disco ball', emoji: '🪩', note: 'Every room is a dance floor.' },
  { name: 'Hiking boots', emoji: '🥾', note: 'A gift with a view.' },
  { name: 'A jar of hot honey', emoji: '🍯', note: 'Sweet with a kick.' },
  { name: 'A concert ticket', emoji: '🎟️', note: 'Best gift, worst wrapping.' },
  { name: 'A novelty sweater', emoji: '👕', note: 'A joke the whole office can read.' },
  { name: 'A dog calendar', emoji: '🐕', note: 'Twelve months of good boys.' },
  { name: 'A proper tea set', emoji: '🫖', note: 'A ceremony for one.' },
  { name: 'A dartboard', emoji: '🎯', note: 'Office politics, but fun.' },
  { name: 'A kite', emoji: '🪁', note: 'A gift of wind.' },
  { name: 'A tin of shortbread', emoji: '🍪', note: 'It never makes it home.' },
  { name: 'A fake mustache kit', emoji: '🥸', note: 'Instantly more interesting.' },
  { name: 'A home-brew kit', emoji: '🧪', note: 'Questionable results.' },
  { name: 'A magic set', emoji: '🪄', note: 'Sleight of hand, no talent.' },
  { name: 'A sandcastle bucket', emoji: '🏖️', note: 'Hope for warmer days.' },
]
