# Saltlight

An incremental game for phones about keeping a lamp lit. This branch is the first prototype of the rework: five nights, about 30 minutes.

```
npm install
npm run dev     # play it locally
npm test        # rules, balance, and a five-night run through the screen
npm run build   # writes dist/, which runs from any folder
```

The game that is live at https://zxtb541.github.io/saltlight-game/ is served from the root of `main` with no build step. This branch needs one, so the site has to be pointed at `dist/` before this can replace it.

`docs/decisions.md` records why things are the way they are.
