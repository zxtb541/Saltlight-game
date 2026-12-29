/** The only place the state changes. */
import { LINES } from '#lines';
import { PROJECT_INFO, TUNING } from './content';
import {
  CROSSES_MIND, canSow, cost, drilled, growSeconds, has, hayWanted, inBook, passSeconds, restGoal, short, spare, speed, waiting, yieldOf, running
} from './farm';
import { CROPS, PROJECTS, STOCKS, type Crop, type Cue, type Field, type Game, type Project, type Run, type State } from './types';

const newField = (): Field => ({ crop: 'wheat', plots: Array.from({ length: TUNING.plots }, () => null) });

function newState(run: Run): State {
  return {
    version: 5, run, phase: 'play', time: 0,
    stock: { grain: TUNING.startGrain[run], flour: 0, bread: 0, hay: 0, milk: 0 },
    fields: [newField()], cows: 0, strength: 1, busy: 0, tractor: 0, sown: 0,
    offered: [], done: [], met: false, taken: false, season: 0,
    said: [], log: [LINES.opening[run]], unsaid: [], hush: readTime(LINES.opening[run])
  };
}
export const newGame = (run: Run = 1): Game => ({ state: newState(run), cues: [] });

const cue = (g: Game, c: Cue): void => { g.cues.push(c); };

function readTime(line: string): number { return TUNING.readSeconds + line.length * TUNING.readPerLetter; }
function say(s: State, line: string | undefined): void { if (line) s.unsaid.push(line); }
function sayOnce(s: State, key: string, line: string): void {
  if (s.said.includes(key)) return;
  s.said.push(key);
  say(s, line);
}
/** Lets the next line through once the last one has been up long enough to read. */
function speak(s: State, dt: number): void {
  s.hush -= dt;
  if (s.hush > 0) return;
  const line = s.unsaid.shift();
  if (line === undefined) return;
  s.log.unshift(line);
  s.log.length = Math.min(s.log.length, 60);
  s.hush = readTime(line);
}

/** Puts one handful in the ground, if the plot is bare and there is seed for it. */
function sow(s: State, f: Field, plot: number): boolean {
  if (f.crop !== 'wheat' || f.plots[plot] !== null) return false;
  if (!canSow(s)) return false;
  // Short of a whole handful, this is the last one he could find. It costs nothing, so the farm never stops for good.
  if (s.stock.grain >= TUNING.handful) s.stock.grain -= TUNING.handful;
  f.plots[plot] = { crop: 'wheat', at: 0 };
  s.sown++;
  return true;
}
/** Brings in what one plot has grown. Hay comes up again by itself. */
function reap(s: State, f: Field, plot: number): boolean {
  const ripe = f.plots[plot];
  if (!ripe || ripe.at < 1) return false;
  f.plots[plot] = null;
  if (ripe.crop === 'hay') s.stock.hay += TUNING.hayPerPlot;
  else {
    s.stock.grain += TUNING.handful * yieldOf(s);
    sayOnce(s, 'harvest', LINES.firstHarvest[s.run]);
  }
  return true;
}

/** What a tap on a plot does: cuts it if it is ripe, plants it if it is bare. With the drill on, a cut plot is planted again at once. */
export function workPlot(g: Game, field: number, plot: number): boolean {
  const s = g.state;
  const f = s.fields[field];
  if (!f || s.phase === 'end') return false;
  const cut = reap(s, f, plot);
  const sown = (!cut || drilled(s)) && sow(s, f, plot);
  if (!cut && !sown) return false;
  cue(g, cut ? 'reap' : 'plant');
  return true;
}

/** One turn of the hand mill. Returns whether anything was ground. */
export function grindSome(g: Game): boolean {
  const s = g.state;
  const n = Math.min(TUNING.handful, s.stock.grain);
  if (s.phase === 'end' || s.busy > 0 || !has(s, 'grind') || has(s, 'mill') || n < 1) return false;
  s.stock.grain -= n;
  s.stock.flour += n;
  s.busy = TUNING.handSeconds;
  cue(g, 'hand');
  return true;
}

export const cropsOpen = (s: State): Crop[] =>
  CROPS.filter(c => c === 'wheat' || (c === 'hay' ? has(s, 'cow1') : has(s, 'rest')));

/** Changes what a field is planted with next. Wheat in the ground ripens first and ripe hay is brought in, so little is lost by changing. */
export function setCrop(g: Game, index: number, crop: Crop): void {
  const s = g.state;
  const f = s.fields[index];
  if (!f || f.crop === crop || !cropsOpen(s).includes(crop)) return;
  f.plots.forEach((x, i) => { if (x?.crop === 'hay') reap(s, f, i); });
  f.crop = crop;
  f.plots = f.plots.map(x => (x?.crop === 'wheat' ? x : null));
}

/** Moves one field from one crop to another. */
export function moveField(g: Game, from: Crop, to: Crop): void {
  setCrop(g, g.state.fields.map(f => f.crop).lastIndexOf(from), to);
}

export function takeOn(g: Game, p: Project): void {
  const s = g.state;
  if (s.phase !== 'play' || has(s, p) || !s.offered.includes(p) || short(s, p).length > 0) return;
  const price = cost(s, p);
  for (const k of STOCKS) s.stock[k] -= price[k] ?? 0;
  s.done.push(p);
  const { field, cow } = PROJECT_INFO[p];
  if (field) s.fields.push(newField());
  if (cow) s.cows++;
  s.season = 0;
  const words = LINES.projects[s.run][p];
  // Wondering about it makes no sense once it is done.
  s.unsaid = s.unsaid.filter(line => line !== words.thought);
  say(s, words.after);
  cue(g, p === 'hideFields' || p === 'hideCows' ? 'relief' : cow ? 'animal' : 'built');
}

/** Starting over. What has been told already costs far less this time. */
export function startAgain(g: Game): void {
  const s = g.state;
  if (s.phase !== 'stuck') return;
  if (s.run === 2) { s.phase = 'end'; return; }
  g.state = newState(2);
  cue(g, 'again');
}

function grow(s: State, seconds: number): void {
  const share = seconds / growSeconds(s);
  for (const f of s.fields) {
    f.plots = f.plots.map(x => {
      if (x) return { ...x, at: Math.min(1, x.at + share) };
      return f.crop === 'hay' ? { crop: 'hay', at: 0 } : null;
    });
  }
}

/** The tractor goes round on its own clock. Each pass cuts what is ripe, and with the drill on it also plants what is bare. */
function drive(g: Game, dt: number): void {
  const s = g.state;
  if (!running(s)) return;
  s.tractor += dt / passSeconds(s);
  if (s.tractor < 1) return;
  s.tractor -= 1;
  let worked = 0;
  for (const f of s.fields) {
    for (let i = 0; i < f.plots.length; i++) {
      if (reap(s, f, i)) worked++;
      if (drilled(s) && sow(s, f, i)) worked++;
    }
  }
  if (worked > 0) cue(g, 'pass');
}

export function step(g: Game, dt: number): void {
  const s = g.state;
  if (s.phase === 'end') return;
  s.time += dt;
  s.busy = Math.max(0, s.busy - dt);
  speak(s, dt);

  const goal = restGoal(s);
  const drift = dt / TUNING.tireSeconds;
  s.strength = goal > s.strength ? Math.min(goal, s.strength + drift) : Math.max(goal, s.strength - drift);

  grow(s, dt);
  drive(g, dt);

  const pace = speed(s) * dt;
  if (has(s, 'mill')) {
    const n = Math.min(TUNING.millGrain * pace, spare(s));
    s.stock.grain -= n;
    s.stock.flour += n;
  }
  const baked = Math.min(TUNING.bakeFlour * pace, s.stock.flour);
  s.stock.flour -= baked;
  s.stock.bread += baked;
  const eaten = Math.min(hayWanted(s) * dt, s.stock.hay);
  s.stock.hay -= eaten;
  s.stock.milk += eaten * TUNING.milkPerHay;

  for (const p of PROJECTS) {
    if (s.offered.includes(p) || PROJECT_INFO[p].run > s.run || !CROSSES_MIND[p](s)) continue;
    s.offered.push(p);
    say(s, LINES.projects[s.run][p].thought);
    cue(g, 'reveal');
  }
  aside(s);
  collector(g, dt);
}

/** Now and then, when nothing else is being said, something that has nothing to do with the farm. */
function aside(s: State): void {
  const told = s.said.filter(k => k.startsWith('aside')).length;
  const line = LINES.asides[s.run][told];
  const settledIn = s.run === 1 ? has(s, 'mill') : s.cows > 0;
  if (!line || !settledIn || s.unsaid.length > 0) return;
  if (s.time > TUNING.asideSeconds * (told + 1) * (s.run === 1 ? 3 : 1.5)) sayOnce(s, `aside${told}`, line);
}

/** He turns up once, and from then on he is only ever a part of what things cost. Then, when there is no more to be got, he comes for the rest. */
function collector(g: Game, dt: number): void {
  const s = g.state;
  s.season += dt;
  if (!s.met) {
    // He never turns up in between the player affording something and getting it.
    const ready = waiting(s).some(p => Object.keys(cost(s, p)).length > 0 && short(s, p).length === 0);
    if (!has(s, 'drill') || s.season < TUNING.metAfter || ready) return;
    s.met = true;
    say(s, LINES.met[s.run]);
    cue(g, 'visit');
  }
  const line = LINES.book[s.run][inBook(s)];
  if (line) sayOnce(s, `book${inBook(s)}`, line);
  if (s.taken || !settledUp(s)) return;
  s.taken = true;
  s.phase = 'stuck';
  if (s.run === 1) s.cows--;
  for (const said of LINES.taken[s.run]) say(s, said);
  cue(g, 'stuck');
}
/** Whether every field and cow of this run is there, and there has been a while to enjoy them. */
function settledUp(s: State): boolean {
  const farm = PROJECTS.filter(p => {
    const { run, field, cow, reach } = PROJECT_INFO[p];
    return (field || cow) && run <= s.run && !(s.run === 1 && reach);
  });
  return s.season >= TUNING.endsAfter && farm.every(p => has(s, p));
}
