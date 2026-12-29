/** Keeps the game on this phone. Playing without storage still works; it just does not last. */
import type { State } from './types';

const GAME = 'saltlight-rework';
const PREFS = 'saltlight-rework-prefs';

export interface Prefs { sound: boolean; haptics: boolean }

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function write(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off: carry on without it */ }
}

const isSave = (v: unknown): v is { state: State; at: number } =>
  typeof v === 'object' && v !== null && 'at' in v && 'state' in v
  && typeof v.state === 'object' && v.state !== null && 'version' in v.state && v.state.version === 1;

export function loadGame(): { state: State; at: number } | null {
  const saved = read(GAME);
  return isSave(saved) ? saved : null;
}
export const saveGame = (state: State): void => write(GAME, { state, at: Date.now() });

export function loadPrefs(): Prefs {
  const saved = read(PREFS);
  const on = (key: string): boolean =>
    !(typeof saved === 'object' && saved !== null && key in saved && (saved as Record<string, unknown>)[key] === false);
  return { sound: on('sound'), haptics: on('haptics') };
}
export const savePrefs = (prefs: Prefs): void => write(PREFS, prefs);
