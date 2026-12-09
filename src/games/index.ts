import type { GameId } from '../types'

export type GameMeta = {
  id: GameId
  name: string
  tagline: string
  rules: string
  players: string
  minutes: string
  accent: string
  minPlayers: number
  icon: 'radio' | 'rocket' | 'search' | 'smile' | 'gavel'
}

export const GAMES: GameMeta[] = [
  {
    id: 'spectrum',
    name: 'Spectrum Sync',
    tagline: 'Everyone sees the same spectrum. One person sees the secret spot.',
    rules: 'A clue giver hides a target on a spectrum. Everyone else locks in a slider guess.',
    players: '2–12 players',
    minutes: '8 min',
    accent: '#FBBF24',
    minPlayers: 2,
    icon: 'radio',
  },
  {
    id: 'pitch',
    name: 'Pitch Imperfect',
    tagline: 'Terrible briefs. Serious funding. Zero shame.',
    rules: 'Pick a cursed product-and-constraint pair and pitch it in one sentence, then award badges.',
    players: '3–12 players',
    minutes: '10 min',
    accent: '#FB7185',
    minPlayers: 3,
    icon: 'rocket',
  },
  {
    id: 'alibi',
    name: 'Alibi Detective',
    tagline: 'One of you was never at the scene.',
    rules: 'Survivors share a secret passphrase. The impostor must bluff. Discuss, then vote.',
    players: '3–12 players',
    minutes: '10 min',
    accent: '#A78BFA',
    minPlayers: 3,
    icon: 'search',
  },
  {
    id: 'telephone',
    name: 'Emoji Telephone',
    tagline: 'A sentence goes in. A beautiful mess comes out.',
    rules: 'Write a phrase, translate a phrase into 4–6 emojis, then guess someone else’s emojis.',
    players: '3–12 players',
    minutes: '12 min',
    accent: '#38BDF8',
    minPlayers: 3,
    icon: 'smile',
  },
  {
    id: 'auction',
    name: 'Hot Take Auction',
    tagline: 'Read the room. Bet the room. Regret the room.',
    rules: 'Vote secretly, predict the agree percentage, and wager tokens on the closest read.',
    players: '2–12 players',
    minutes: '8 min',
    accent: '#34D399',
    minPlayers: 2,
    icon: 'gavel',
  },
]

export const GAME_BY_ID = Object.fromEntries(GAMES.map((game) => [game.id, game])) as Record<GameId, GameMeta>
