# Saltlight

An incremental game for the phone, in portrait, opened from the Home Screen and playable offline. The core is deciding where people and stock go, under a night that ends and stores that fill. This branch holds the first prototype of the rework: nights 1 to 5, about 30 minutes, with the story switched off.

Zenon's global working rules (stages, simplify instead of patching, strict typing, decisions log) apply here too. Read `docs/decisions.md` before changing a rule, a data shape or the structure.

## Working on it
- `npm install`, then `npm run dev` to play, `npm test` for the rules, the balance and a five-night run through the real screen, and `npm run build` for `dist/`.
- `src/types.ts` holds every data shape. `src/content.ts` holds everything that exists and every figure. `src/moments.ts` says when things appear and what leaves salt. `src/engine.ts` is the only place the state changes. `src/village.ts` answers questions about it. `src/ui/` only draws.
- After changing a figure in `src/content.ts`, run the tests: `test/balance.test.ts` plays five nights with simulated players.
- Bump the cache name in `public/sw.js` when a build goes live, so installed copies update.
- This repository is public. Keep story plans and spoilers out of it.

## Feel
- Every user action gets an immediate visible response, even if the real work takes longer (pressed state, spinner, optimistic update).
- Rewarding moments (success, completion, progress) get sound, color or animation, and haptics where the platform supports them.
- Routine actions get subtle feedback only, so the rewarding moments stand out.
- Sound and haptics can each be turned off, and the interface still reads clearly without them.

## Checking feel
- You can't judge how this feels. After building anything interactive, give me a short list of what to try and ask for my reaction before polishing further.
