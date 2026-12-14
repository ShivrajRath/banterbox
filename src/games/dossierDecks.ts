/** Content for Secret Dossier. Only text and indexes travel, so the room state stays small. */

/** A true fact is one line. 140 characters keeps the cards even. */
export const DOSSIER_FACT_MAX = 140

/** The host can add a ghost fact only to a small room. */
export const DOSSIER_GHOST_MAX_PLAYERS = 5

/** Prompt starters for a player who draws a blank. Each tap shows the next one. */
export const DOSSIER_SPARKS: string[] = [
  'Weirdest job I have ever had',
  'A hidden trophy or skill',
  'Strangest food I have eaten',
  'An unexpected brush with fame',
  'A trip that went sideways',
  'Something I fixed with tape',
  'A pet with a strange habit',
  'A class I was bad at',
  'A record I hold',
  'A place I got lost in',
  'A famous person I met by accident',
  'Something I collected as a kid',
]

/** Small decks of believable facts, so the bot players have something true to say. */
export const DOSSIER_BOT_FACTS: string[] = [
  'I can solve a Rubik cube in under two minutes.',
  'I once played trumpet in a parade.',
  'I have eaten the same breakfast for four years.',
  'I fell asleep in a cinema and missed the ending.',
  'I can name every country on a blank map.',
  'I learned to swim at twenty-eight.',
  'My first job was in a bakery at five in the morning.',
  'I once won a karaoke contest with a song I hate.',
  'I keep a notebook of strange street signs.',
  'I have read the same novel eleven times.',
  'I can juggle three lemons, not four.',
  'I once cycled a hundred kilometres by mistake.',
]

/** Ghost cards for a small room. No player wrote them, so the last one is not guessable by elimination. */
export const DOSSIER_GHOST_FACTS: string[] = [
  'I once crashed a wedding in Italy by accident.',
  'I raised three orphaned baby squirrels for a winter.',
  'I have been inside a submarine.',
  'I accidentally joined a marathon and finished it.',
  'I can fold a paper crane in nine seconds.',
  'I once slept in a lighthouse.',
  'I was a mascot at a football match.',
  'I have eaten a scorpion on a dare.',
  'I once shared a train carriage with a film crew.',
  'I grew a hundred chilli plants on a balcony.',
  'I have walked out of a job interview in under a minute.',
  'I once found a wallet with a passport in it.',
  'I can whistle two notes at the same time.',
  'I have flown a glider over the sea.',
]
