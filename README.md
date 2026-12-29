# Saltlight

An incremental game for phones about bringing an old farm back to life. This branch is a prototype of its first two runs, about 20 minutes.

```
npm install
npm run dev     # play it locally
npm test        # rules, balance, and the screen
npm run build   # writes dist/, which runs from any folder
```

The game that is live at https://zxtb541.github.io/saltlight-game/ is served from the root of `main` with no build step. This branch needs one, so the site has to be pointed at `dist/` before this can replace it.

The words the game is written with are not in this repository, because the story is meant to be discovered. Without them it uses the plain ones in `src/lines.plain.ts`. To build with them, put the file at `src/lines.story.ts`, which git ignores.

`docs/decisions.md` records why things are the way they are.
