/** Simulated players. They only use the same actions a real player has. */
import { cropsOpen, grindSome, leaveOut, moveField, newGame, setGiving, step, takeOn, workPlot } from '../src/engine';
import { cost, count, has, short, toLeaveOut, waiting } from '../src/farm';
import type { Crop, Game, Project, Run, State } from '../src/types';

export interface Player {
  /** Share of the time the hands are busy. */
  hands: number;
  /** Fields wanted under each crop. What is left over grows wheat. */
  plan: (s: State) => Partial<Record<Crop, number>>;
  leavesOut: boolean;
  /** Steps this player never takes. */
  skips: Project[];
  /** Seconds between looks at the screen. */
  every: number;
}

export const balanced = (s: State): Partial<Record<Crop, number>> => ({
  hay: s.cows === 0 ? 0 : wantsMilk(s) ? Math.min(s.cows, Math.floor(s.fields.length / 2)) : 1,
  rest: has(s, 'rest') && s.fields.length > 3 ? 1 : 0
});
/** Whether milk is what holds up the next step. */
function wantsMilk(s: State): boolean {
  const next = waiting(s).map(p => cost(s, p)).find(c => (c.milk ?? 0) > s.stock.milk);
  return next !== undefined && s.stock.milk / (next.milk ?? 1) < s.stock.bread / (next.bread ?? 1);
}
export const good: Player = { hands: 0.7, plan: balanced, leavesOut: true, skips: [], every: 2 };

export interface Beat { t: number; what: string }

function look(g: Game, p: Player, beats: Beat[]): void {
  const s = g.state;
  const note = (what: string): void => { beats.push({ t: Math.round(s.time), what }); };
  for (const x of waiting(s)) {
    if (short(s, x).length > 0 || p.skips.includes(x)) continue;
    takeOn(g, x);
    note(x);
  }
  const plan = p.plan(s);
  const open = cropsOpen(s);
  for (const crop of ['hay', 'rest'] as const) {
    if (!open.includes(crop)) continue;
    const want = plan[crop] ?? 0;
    while (count(s, crop) < want && count(s, 'wheat') > 0) moveField(g, 'wheat', crop);
    while (count(s, crop) > want) moveField(g, crop, 'wheat');
  }
  if (s.visit) {
    if (p.leavesOut && toLeaveOut(s)) { leaveOut(g); note('leaves a field out'); }
    if (s.visit && !s.visit.giving) setGiving(g, true);
  }
}

/** Seconds between taps. */
const TAP = 0.35;
/** Cuts something ripe if there is any, or plants something bare. */
function tapOne(g: Game): boolean {
  for (const ripe of [true, false]) {
    for (const [i, f] of g.state.fields.entries()) {
      for (const [n, x] of f.plots.entries()) if ((ripe ? x?.at === 1 : x === null) && workPlot(g, i, n)) return true;
    }
  }
  return false;
}

export interface Played { game: Game; beats: Beat[]; seconds: number }
/** Plays one run until the story stops, or gives up after `limit` seconds. */
export function play(p: Player, run: Run, limit = 7200): Played {
  const game = newGame(run);
  const beats: Beat[] = [];
  let next = 0;
  let tap = 0;
  let seen: Project[] = [];
  while (game.state.phase === 'play' && game.state.time < limit) {
    const s = game.state;
    if (s.time % 10 < p.hands * 10) {
      if (s.stock.grain >= s.fields.length * 20) grindSome(game);
      if (s.time >= tap && tapOne(game)) tap = s.time + TAP;
    }
    if (s.time >= next) { look(game, p, beats); next = s.time + p.every; }
    const visit = s.visit;
    step(game, 0.1);
    if (visit && !s.visit) beats.push({ t: Math.round(s.time), what: `paid ${s.settled}` });
    if (!visit && s.visit) beats.push({ t: Math.round(s.time), what: `collector ${s.settled + 1}` });
    const fresh = s.offered.filter(x => !seen.includes(x));
    if (fresh.length > 0) seen = [...s.offered];
  }
  return { game, beats, seconds: game.state.time };
}
