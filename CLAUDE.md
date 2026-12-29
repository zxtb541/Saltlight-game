# Saltlight

An incremental game for the phone, in portrait, opened from the Home Screen and playable offline. The core is deciding what each field grows. This branch holds the first two runs of a new design: an old farm, a mill and a tax collector, about 20 minutes.

Zenon's global working rules (stages, simplify instead of patching, strict typing, decisions log) apply here too. Read `docs/decisions.md` before changing a rule, a data shape or the structure.

## Working on it
- `npm install`, then `npm run dev` to play, `npm test` for the rules, the balance and the screen, and `npm run build` for `dist/`.
- `src/types.ts` holds every data shape. `src/content.ts` holds everything that exists and every figure. `src/farm.ts` answers questions about the farm and says when things come to mind. `src/engine.ts` is the only place the state changes. `src/words.ts` says how amounts read. `src/ui/` only draws.
- Everything the player reads as story is in `src/lines.plain.ts`, with the real words in a file git ignores (see README.md).
- After changing a figure in `src/content.ts`, run the tests: `test/balance.test.ts` plays both runs with simulated players.
- Bump the cache name in `public/sw.js` when a build goes live, so installed copies update.
- This repository is public. Keep story plans and spoilers out of it.

## Feel
- Every user action gets an immediate visible response, even if the real work takes longer (pressed state, spinner, optimistic update).
- Rewarding moments (success, completion, progress) get sound, color or animation, and haptics where the platform supports them.
- Routine actions get subtle feedback only, so the rewarding moments stand out.
- Sound and haptics can each be turned off, and the interface still reads clearly without them.

## Checking feel
- You can't judge how this feels. After building anything interactive, give me a short list of what to try and ask for my reaction before polishing further.
