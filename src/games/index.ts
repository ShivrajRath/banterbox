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
  icon: 'help' | 'pencil' | 'smile' | 'gift' | 'split' | 'book' | 'palette' | 'file'
  /** Collaborative games run one shared session and keep no scores. */
  coop?: boolean
  /** Games that run rounds but keep no scoreboard. */
  noScores?: boolean
  /** Overrides the lobby round chip when the game sets its own pace. */
  pace?: string
}

export const GAMES: GameMeta[] = [
  {
    id: 'trivia',
    name: 'Quiz Rush',
    tagline: 'Four answers. One shot. Live scores.',
    rules: 'Everyone answers the same multiple-choice question. Some rounds show a picture of a famous place.',
    players: '2–12 players',
    minutes: '5–10 min',
    accent: '#FBBF24',
    minPlayers: 2,
    icon: 'help',
  },
  {
    id: 'draw',
    name: 'Doodle Dash',
    tagline: 'One player draws. Everyone else guesses.',
    rules: 'The drawer gets a secret word and draws it on a shared canvas. Guessers type answers to score.',
    players: '2–12 players',
    minutes: '8–12 min',
    accent: '#38BDF8',
    minPlayers: 2,
    icon: 'pencil',
  },
  {
    id: 'emoji',
    name: 'Emoji Riddle',
    tagline: 'Read the emojis. Type the answer. Beat the room.',
    rules: 'A few emojis and a short question. Type the answer before everyone else does.',
    players: '2–12 players',
    minutes: '5–10 min',
    accent: '#34D399',
    minPlayers: 2,
    icon: 'smile',
  },
  {
    id: 'gift',
    name: 'Secret Gift',
    tagline: 'One player hides the gift they would keep. The room guesses which.',
    rules: 'One player picks the gift they would keep for themselves, in secret. Everyone else guesses which one they chose, then the room sees who read them best.',
    players: '2–12 players',
    minutes: '5–8 min',
    accent: '#EF4444',
    minPlayers: 2,
    icon: 'gift',
  },
  {
    id: 'dossier',
    name: 'Secret Dossier',
    tagline: 'One true fact each. The room works out who wrote what.',
    rules: 'Everyone writes one true, surprising fact about themselves. The facts go out with no names, and the room matches each one to the teammate it belongs to.',
    players: '3–12 players',
    minutes: '5–8 min',
    accent: '#7C3AED',
    minPlayers: 3,
    icon: 'file',
    pace: '1 dossier',
  },
  {
    id: 'split',
    name: 'Split Decision',
    tagline: 'Two choices. One room. Pick a side.',
    rules: 'A category and two opposite choices. Everyone picks in private, then the room sees the split and can switch sides.',
    players: '2–12 players',
    minutes: '5–8 min',
    accent: '#F43F5E',
    minPlayers: 2,
    icon: 'split',
    noScores: true,
    pace: '8–10 rounds',
  },
  {
    id: 'folded',
    name: 'Folded Tales',
    tagline: 'One story. One sentence each. No peeking.',
    rules: 'Everyone adds one sentence, but you only see the line written before yours. The whole tale unrolls at the end.',
    players: '3–12 players',
    minutes: '5–8 min',
    accent: '#F472B6',
    minPlayers: 3,
    icon: 'book',
    coop: true,
  },
  {
    id: 'mural',
    name: 'Patchwork Panorama',
    tagline: 'One piece each. One team creature.',
    rules: 'The room votes for a creature. Its picture is cut into one piece per player. Each player draws only their own piece, then the pieces join into one picture.',
    players: '2–12 players',
    minutes: '2–3 min',
    accent: '#FB923C',
    minPlayers: 2,
    icon: 'palette',
    coop: true,
  },
]

export const GAME_BY_ID = Object.fromEntries(GAMES.map((game) => [game.id, game])) as Record<GameId, GameMeta>

/** Shown on the intro screen and in the "How to play" panel before a round starts. */
export const HOW_TO_PLAY: Record<GameId, string[]> = {
  trivia: [
    'One question with four answers. Everyone picks one, and the picks stay secret until the reveal.',
    'A correct answer scores up to 15 points. The faster you lock it in, the more you score.',
    'A correct answer near the end of the 20-second clock scores 5 points.',
    'Some rounds show a picture of a famous place. Guess the country.',
    'Each question gives you 20 seconds, and the questions are the trickier ones.',
  ],
  draw: [
    'One player is the drawer. They see a secret word, everyone else sees the category and the number of letters.',
    'The drawer draws on the shared canvas with a mouse or a finger.',
    'Guessers type an answer. A correct guess scores up to 15 points, and less as the clock runs down. The drawer scores 5 for each correct guess.',
    'The round ends when every guesser is correct, or when the timer runs out.',
    'Every player draws once, so the game lasts as many rounds as the room has players.',
    'Guessers get 90 seconds per word, and the words are the tricky ones.',
  ],
  emoji: [
    'A few emojis and a short question appear, like 🚢🧊💔 and “Name the movie”.',
    'Everyone types the answer as fast as they can.',
    'A correct answer scores up to 15 points. The faster you type it, the more you score.',
    'A correct answer near the end of the clock scores 5 points. You can keep trying until the timer ends.',
    'You get 90 seconds to type, and the riddles are the tricky ones.',
  ],
  gift: [
    'Each round, one player is the gift picker. They get six gifts and pick the one they would keep for themselves, in secret.',
    'The picker has 30 seconds to choose. Then the room gets 40 seconds to guess.',
    'Everyone else locks in one guess. A correct guess scores 10 points.',
    'The picker scores 5 points for each player who guesses right, so keep a gift the room can read.',
    'The picker role goes round the room, so every player gets a turn.',
    'The reveal shows every gift and every guess, so you can see how the room reads each other.',
  ],
  dossier: [
    'Write one true fact about yourself that the room could not guess from your job title, 140 characters at most. Stuck? The spark button shows a prompt to get you going.',
    'You get 35 seconds. The facts go out with no names on them.',
    'Every fact becomes an evidence card. Your own fact stays off your board. Tap the teammate you think wrote a card, and a second tap takes them off. Every teammate fits one card, so a new tap moves them.',
    'You get 70 seconds to fill your board. The room sees how many boards are in, not who linked what.',
    'Fact by fact, the screen shows where the room linked it, then the truth. A correct link scores 100 points, and a fact that fooled the room scores 150 more for its author.',
    'In a room of four or fewer, the host can add one ghost fact from the deck. No player wrote it, so the last card is not free.',
    'The debrief names the Chief Detective, the Best-Kept Secret and any teammates who read each other.',
  ],
  split: [
    'The host picks a prompt deck and a length of 8 or 10 rapid rounds. Anyone can add one room prompt before round one.',
    'Each round shows a category and two opposite choices. Everyone picks a side in private.',
    'You get two flame tokens per game. Mark a pick as the hill you will die on, and the room sees the flame at the reveal.',
    'When everyone has picked, or the 15-second clock ends, a split bar shows the exact room percentages and places every avatar on its side.',
    'The room then gets a callout: a deadlock, a lone wolf, or a rare unanimous round. During those 18 seconds, tap the other card to switch sides.',
    'Nobody wins. After the last round the room gets one Team Vibe Card with the unanimous peaks, the closest split, the team contrarian and the team twin.',
  ],
  folded: [
    'The room picks a genre, then gets an opening line for the story.',
    'Players take turns in a random order. On your turn you see only the sentence right before yours.',
    'Write one sentence, 140 characters at most. You get 60 seconds, and whatever you typed is sent when the clock ends.',
    'A short nudge tells you what the story needs: raise the stakes, add a complication, push to a climax, or close it.',
    'At 8 or more players the room splits into two tales, so nobody waits long.',
    'At the end the curtain lifts and the whole story plays out, sentence by sentence. Give hearts to your favorite lines, or have it read aloud.',
  ],
  mural: [
    'The room votes for one creature from a big list: a dinosaur, a dragon, a robot, a cat and many more.',
    'Every player gets one piece of the picture. You see the whole picture, and you draw your piece on a blank canvas.',
    'Use the pencil, the fill and the stamps. Pick a colour and draw your version of the piece.',
    'The 60-second clock ends the drawing, then the pieces join into one creature.',
    'Download the finished creature as a PNG and share it.',
  ],
}
