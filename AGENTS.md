# AGENTS.md

Notes for coding agents that work in this repository.

## What this is

Banterbox is a static React + Vite + TypeScript app. It is a peer-to-peer party game hub for remote teams. There is no backend, no login and no database.

## Commands

```bash
npm install       # install dependencies
npm run dev       # dev server on 127.0.0.1:5173
npm run build     # tsc --noEmit, then vite build into dist/
npm run preview   # serve the built app
```

`npm run build` is the check. There is no test suite. Run the build after a change and fix type errors.

## Rules of the project

- Keep the app static. Do not add a server, a database, accounts or analytics.
- The host tab is the source of truth. Clients send actions with `party.send(...)`; the host applies them in `applyAction` in `src/games/engine.ts`. Do not let a client change shared state on its own.
- Room state is shared over Trystero and must stay under 64 KB. Send ids and indexes, not content. Keep `MAX_INK_POINTS` and the stroke cap in mind for anything that grows.
- All randomness that affects a round must run on the host, so every screen shows the same result.
- Use the existing libraries: React, Tailwind, `lucide-react` for icons, `canvas-confetti`, `qrcode.react` and `trystero`. Do not add a dependency for something small.
- TypeScript is strict, with `noUnusedLocals` and `noUnusedParameters`. Unused code fails the build.
- Styling comes from Tailwind utilities plus the CSS tokens and component classes in `src/index.css` (`card`, `btn-primary`, `chip`, `eyebrow`).

## Where things live

- `src/App.tsx`: picks the screen from room status and phase. Game components are mounted here.
- `src/types.ts`: `PartyState`, `PartyAction` and per-game state types. Extend these first.
- `src/games/engine.ts`: the state machine. Phases are `LOBBY`, `INTRO`, `INPUT`, `REVEAL`, `SCOREBOARD`. Timers in `src/games/timers.ts`.
- `src/games/index.ts`: the game list, rules and how-to-play text. Player counts shown in the UI come from here.
- `src/games/botEngine.ts`: demo bots. A new game needs bot behavior, or the bots break the room.
- `src/network/useParty.ts`: room create, join, host handover and reconnect. Touch it with care.
- `src/lib/network.ts`: TURN relay settings and the Connection check.
- `src/components/`: shared UI. `Lobby`, `GameShell`, `Scoreboard` and `Header` are the main ones.

## How to add a game

Follow the checklist in `README.md`. In short: add the id and state to `src/types.ts`, add the card and rules to `src/games/index.ts`, build the first round and the action handling in `src/games/engine.ts`, add bot moves in `src/games/botEngine.ts`, then write the component and mount it in `src/App.tsx`. Test with `npm run dev` and the demo bots before you run the build.

## Copy and UI

- Write short, plain English. No hype.
- Copy lives in the component or in `src/games/index.ts`, not in a translation file.
- The app must work on a phone: test the layout at a narrow width.
- Sound effects go through `sfx` in `src/lib/audio.ts`.

## Commits

Say why the change was made, not only what changed. Keep the message short.

Never add AI attribution to a commit, in any form. This covers `Co-Authored-By` lines for an AI tool,
`Generated with ...` footers, and any similar trailer. Do not ask the user about it before a commit:
this rule always applies.
