# Banterbox

Party games for remote teams. No accounts, no server and no install for players: open a link, pick a name and play in the browser.

A host creates a room and gets a four-letter code. Everyone else joins with the code or the invite link. Players share the room state directly, browser to browser, with WebRTC.

## Games

| Game | Players | What happens |
| --- | --- | --- |
| Quiz Rush | 2–12 | Multiple-choice trivia with live scores. |
| Doodle Dash | 2–12 | One player draws, everyone else guesses. |
| Emoji Riddle | 2–12 | Guess the answer from a few emojis. |
| Secret Gift | 2–12 | One player hides the gift they would keep, the room guesses which. |
| Secret Dossier | 3–12 | Everyone writes one true fact, and the room matches each fact to its author. |
| Folded Tales | 3–12 | Everyone writes one sentence of a story, blind. |
| Patchwork Panorama | 2–12 | Each player draws one piece of a creature picture, then the room joins the pieces. |

Folded Tales and Patchwork Panorama are collaborative: the room works together and no one gets a score.

## Run it

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open the URL that Vite prints (http://127.0.0.1:5173 by default). To try a game alone, add demo bots from the lobby.

Other commands:

```bash
npm run build     # type-check and build to dist/
npm run preview   # serve the built app
```

## How a room works

- The host holds the room state. Every action goes to the host, the host applies it, and the new state goes to all players.
- The room is a room code plus a password derived from that code, so an invite link always joins the same room.
- Rooms use [Trystero](https://github.com/dmotz/trystero) with public matchmaking relays. Media and data go peer to peer.
- The synced state must stay under Trystero's 64 KB limit. Drawing data is capped for that reason: see `MAX_INK_POINTS` in `src/games/engine.ts`.
- Bots run in the host tab and play along in every game.

## TURN relay

Most networks connect peer to peer. A strict office firewall may block it. In that case, set a TURN relay. You can also enter one at runtime from the **Connection check** screen, which stores it in the browser only for that device.

Copy `.env.example` to `.env.local` and fill in the values:

| Variable | Meaning |
| --- | --- |
| `VITE_TURN_URL` | Relay URL, for example `turns:relay.example.com:443?transport=tcp` |
| `VITE_TURN_USERNAME` | Relay user name |
| `VITE_TURN_CREDENTIAL` | Relay password |
| `VITE_TURN_FORCE_RELAY` | Set to `true` to send every call through the relay |

`VITE_` values are public in the built JavaScript. Use short-lived relay credentials, or set the relay per device in the app.

## Matchmaking relays

Trystero finds peers through public Nostr relays. They can be slow or busy, so a build can point at its own relays instead:

| Variable | Meaning |
| --- | --- |
| `VITE_RELAY_URLS` | One or more `wss://` relay URLs, separated by commas. Replaces the public list for every room. |
| `VITE_RELAY_REDUNDANCY` | How many relays to hold open at once, 1–8. Default is the relay library's own count. |

A custom list is used by the room and by the Connection check, so the check tests the same relays the room uses. Leave both unset to keep the public relays.

## Keep a room stable

Most drops come from the device or the network, not from the app. The home page shows these tips to players:

- Keep the tab open. A locked phone or a background app pauses the page.
- One tab per player in the same room.
- Use office Wi-Fi or a good mobile signal, not hotel or airport Wi-Fi.
- Turn an office VPN off if links between players fail.
- Allow site data. The browser stores the player identity there.
- Rejoin with the invite link after a drop. The seat comes back.

In the code, the host waits 5 seconds before another player takes over, and a dropped player keeps a seat for 15 seconds, so a short phone lock does not remove anyone.

## Deploy

The workflow in `.github/workflows/deploy.yml` builds the app and publishes `dist/` to GitHub Pages on every push to `main`. The build uses a relative base path, so it works from any repository subpath.

The deployed build reads the relay from repository secrets, so add `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`, `VITE_TURN_FORCE_RELAY`, `VITE_RELAY_URLS` and `VITE_RELAY_REDUNDANCY` under Settings → Secrets and variables → Actions. Without them the live site has no relay, and players on strict networks get the failed-link error.

## Project layout

```
src/
  App.tsx            screen routing and app-level effects
  types.ts           shared state and action types
  components/        landing, lobby, header, scoreboard, dialogs
  games/
    engine.ts        room state machine: actions in, new state out
    botEngine.ts     demo bots
    index.ts         game list, rules text, how-to-play copy
    decks.ts         trivia, drawing and emoji content
    giftDecks.ts     gift content for Secret Gift
    coopDecks.ts     story and mural content
    *.tsx            one component per game
  lib/               audio, storage, clipboard, network checks
  network/
    useParty.ts      room lifecycle, host authority, reconnect
public/              static assets, including picture-round images
```

## Add a game

1. Add the id to `GameId` in `src/types.ts` and its state type to `PartyState`.
2. Add an entry to `GAMES` and `HOW_TO_PLAY` in `src/games/index.ts`.
3. Handle the game's actions in `applyAction` and add its first round in `startGame` in `src/games/engine.ts`.
4. Add the game component in `src/games/` and render it in `src/App.tsx`.
5. Keep the shared state small. Move big content into `decks.ts` or `coopDecks.ts` and send only indexes and ids.

## Style notes

- TypeScript is strict, and the build fails on unused code.
- Styling uses Tailwind classes and the CSS tokens in `src/index.css`. Do not add a second styling system.
- Keep the copy plain and short. No accounts, no tracking and no backend.
