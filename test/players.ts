/** Simulated players. They only use the same actions a real player has. */
import { cropsOpen, handWork, leaveOut, newGame, setCrop, setGiving, step, takeOn } from '../src/engine';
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
    for (let i = s.fields.length - 1; i >= 0 && count(s, crop) < want; i--) if (s.fields[i]?.crop === 'wheat' && !s.fields[i]?.uncounted) setCrop(g, i, crop);
    for (let i = 0; i < s.fields.length && count(s, crop) > want; i++) if (s.fields[i]?.crop === crop) setCrop(g, i, 'wheat');
  }
  if (s.visit) {
    if (p.leavesOut && toLeaveOut(s)) { leaveOut(g); note('leaves a field out'); }
    if (s.visit && !s.visit.giving) setGiving(g, true);
  }
}

export interface Played { game: Game; beats: Beat[]; seconds: number }
/** Plays one run until the story stops, or gives up after `limit` seconds. */
export function play(p: Player, run: Run, limit = 7200): Played {
  const game = newGame(run);
  const beats: Beat[] = [];
  let next = 0;
  let seen: Project[] = [];
  while (game.state.phase === 'play' && game.state.time < limit) {
    const s = game.state;
    if (s.time % 10 < p.hands * 10) {
      const wantBread = has(s, 'grind') && !has(s, 'mill') && s.stock.grain >= 25;
      if (!(wantBread && handWork(game, 'grind'))) handWork(game, 'fields');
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
