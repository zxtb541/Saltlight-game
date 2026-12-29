import './style.css';
import { handWork, newGame, passDark, step } from './engine';
import { Feel } from './feel';
import { loadGame, loadPrefs, saveGame, savePrefs } from './save';
import type { Game, Stock } from './types';
import { mount, type App } from './ui/app';

const STEP = 0.1;

const root = document.getElementById('app');
if (!root) throw new Error('The page has no #app element');

const feel = new Feel(loadPrefs());
const saved = loadGame();
let game: Game = saved ? { state: saved.state, cues: [] } : newGame(Date.now() | 0);
if (saved) passDark(game, (Date.now() - saved.at) / 1000);

/** The hand work the player is asking for. A tap while busy waits its turn, and holding keeps going. */
let wanted: { stock: Stock; held: boolean } | null = null;

function draw(): void {
  const cues = game.cues.splice(0);
  for (const cue of new Set(cues)) feel.play(cue);
  app.update(game.state);
  if (cues.length > 0) app.react(cues);
}
function useHands(): void {
  if (!wanted || handWork(game, wanted.stock) === 0) return;
  if (!wanted.held) wanted = null;
}

const app: App = mount(root, {
  prefs: feel.prefs,
  act(action) { action(game); draw(); },
  want(stock, held) {
    if (held) wanted = { stock, held };
    else if (wanted?.stock === stock) wanted.held = false;
    useHands();
    if (held) draw();
  },
  restart() { game = newGame(Date.now() | 0); saveGame(game.state); location.reload(); },
  setPref(key, on) { feel.prefs[key] = on; savePrefs(feel.prefs); feel.wake(); if (on) feel.play(key === 'sound' ? 'built' : 'tap'); }
});

let last = performance.now();
let owed = 0;
let sinceSave = 0;
function frame(now: number): void {
  owed += Math.min(1, (now - last) / 1000);
  last = now;
  let moved = false;
  for (; owed >= STEP; owed -= STEP) { useHands(); step(game, STEP); sinceSave += STEP; moved = true; }
  if (moved) draw();
  if (sinceSave > 3) { sinceSave = 0; saveGame(game.state); }
  requestAnimationFrame(frame);
}

let leftAt: number | null = null;
/** Leaving banks the lamp. Coming back lets the village catch up, never past full stores. */
function leave(): void {
  if (leftAt !== null) return;
  leftAt = Date.now();
  wanted = null;
  passDark(game, 0);
  saveGame(game.state);
  feel.rest();
}
function comeBack(): void {
  if (leftAt === null) return;
  passDark(game, (Date.now() - leftAt) / 1000);
  leftAt = null;
  last = performance.now();
  draw();
}
document.addEventListener('visibilitychange', () => (document.hidden ? leave() : comeBack()));
window.addEventListener('pagehide', leave);
window.addEventListener('pageshow', comeBack);
// A finger going down does not count as permission for sound on iPhones, but lifting it does.
for (const touch of ['pointerdown', 'pointerup'] as const) document.addEventListener(touch, () => feel.wake(), { capture: true });
// iPhones only show pressed buttons when something listens for touches.
document.addEventListener('touchstart', () => undefined, { passive: true });

if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js').catch(() => undefined);

draw();
requestAnimationFrame(frame);
