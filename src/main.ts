import './style.css';
import { grindSome, newGame, step } from './engine';
import { Feel } from './feel';
import { loadGame, loadPrefs, saveGame, savePrefs } from './save';
import type { Game } from './types';
import { mount, type App } from './ui/app';

const STEP = 0.1;

const root = document.getElementById('app');
if (!root) throw new Error('The page has no #app element');

const feel = new Feel(loadPrefs());
const saved = loadGame();
let game: Game = saved ? { state: saved, cues: [] } : newGame();

/** Someone is at the hand mill. Holding keeps going, and a tap while it is still turning waits its turn. */
let wanted: { held: boolean; done: boolean } | null = null;

function draw(): void {
  const cues = game.cues.splice(0);
  for (const cue of new Set(cues)) feel.play(cue);
  app.update(game.state);
  if (cues.length > 0) app.react(cues);
}
function useHands(): void {
  if (!wanted || !grindSome(game)) return;
  if (wanted.held) wanted.done = true;
  else wanted = null;
}

const app: App = mount(root, {
  prefs: feel.prefs,
  act(action) { action(game); draw(); },
  miss() { feel.play('tap'); },
  grind(held) {
    if (held) {
      wanted = { held, done: false };
      useHands();
      if (!wanted.done) feel.play('tap');
      draw();
    } else if (wanted) {
      if (wanted.done) wanted = null;
      else wanted.held = false;
    }
  },
  wipe() { game = newGame(); saveGame(game.state); draw(); },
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

/** Nothing moves while the app is closed or out of sight. */
function leave(): void {
  wanted = null;
  saveGame(game.state);
  feel.rest();
}
function comeBack(): void { last = performance.now(); }
document.addEventListener('visibilitychange', () => (document.hidden ? leave() : comeBack()));
window.addEventListener('pagehide', leave);
window.addEventListener('pageshow', comeBack);
// A finger going down does not count as permission for sound on iPhones, but lifting it does.
for (const touch of ['pointerdown', 'pointerup'] as const) document.addEventListener(touch, () => feel.wake(), { capture: true });
// iPhones only show pressed buttons when something listens for touches.
document.addEventListener('touchstart', () => undefined, { passive: true });
// Every button answers a tap. The hand mill and the plots answer sooner, when the finger goes down.
document.addEventListener('click', e => { if (e.target instanceof Element && e.target.closest('button:not(.hand, .plot)')) feel.play('tap'); }, { capture: true });

draw();
requestAnimationFrame(frame);

if (import.meta.env.PROD) {
  // Even asking for the service worker throws in a sandboxed frame.
  try { void navigator.serviceWorker.register('./sw.js').catch(() => undefined); } catch { /* no offline copy here */ }
}
