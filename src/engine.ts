/** The only place the state changes. */
import { LINES } from '#lines';
import { PROJECT_INFO, TUNING } from './content';
import {
  CROSSES_MIND, cost, counted, growSeconds, has, hayWanted, isDry, nextVisit, owed, restGoal, short, spare, speed, toLeaveOut, yieldOf
} from './farm';
import { CROPS, PROJECTS, STOCKS, type Crop, type Cue, type Field, type Game, type Project, type Run, type State } from './types';

const newField = (): Field => ({ crop: 'wheat', strips: Array.from({ length: TUNING.strips }, () => null), tally: 0, uncounted: false });

function newState(run: Run): State {
  return {
    version: 3, run, phase: 'play', time: 0,
    stock: { grain: TUNING.startGrain[run], flour: 0, bread: 0, hay: 0, milk: 0 },
    fields: [newField()], cows: 0, strength: 1, grinding: true, busy: 0, sown: 0,
    offered: [], done: [], settled: 0, visit: null, season: 0,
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

/** Puts one handful in the ground, if there is a bare wheat strip and seed for it. */
function sowOne(s: State, field: Field): boolean {
  const bare = field.crop === 'wheat' ? field.strips.indexOf(null) : -1;
  if (bare < 0 || s.stock.grain < TUNING.handful) return false;
  s.stock.grain -= TUNING.handful;
  field.strips[bare] = { crop: 'wheat', at: 0 };
  s.sown++;
  return true;
}

export type HandWork = 'fields' | 'grind';

/** One turn of hand work. Returns whether anything was done. */
export function handWork(g: Game, work: HandWork): boolean {
  const s = g.state;
  if (s.phase === 'end' || s.busy > 0) return false;
  if (work === 'grind') {
    const n = Math.min(TUNING.handful, s.stock.grain);
    if (!has(s, 'grind') || has(s, 'mill') || n < 1) return false;
    s.stock.grain -= n;
    s.stock.flour += n;
  } else if (has(s, 'seed')) growAll(g, TUNING.tendSeconds);
  else if (!s.fields.some(f => sowOne(s, f))) return false;
  s.busy = TUNING.handSeconds;
  cue(g, 'hand');
  return true;
}

export const cropsOpen = (s: State): Crop[] =>
  CROPS.filter(c => c === 'wheat' || (c === 'hay' ? has(s, 'cow1') : has(s, 'rest')));

/** Changes what a field is planted with next. Wheat in the ground ripens first, so nothing is lost by changing. */
export function setCrop(g: Game, index: number, crop: Crop): void {
  const s = g.state;
  const f = s.fields[index];
  if (!f || f.crop === crop || !cropsOpen(s).includes(crop)) return;
  f.crop = crop;
  f.strips = f.strips.map(x => (x?.crop === 'wheat' ? x : null));
}

export function takeOn(g: Game, p: Project): void {
  const s = g.state;
  if (s.phase === 'end' || has(s, p) || !s.offered.includes(p) || short(s, p).length > 0) return;
  const price = cost(s, p);
  for (const k of STOCKS) s.stock[k] -= price[k] ?? 0;
  s.done.push(p);
  const { field, cow } = PROJECT_INFO[p];
  if (field) s.fields.push(newField());
  if (cow) s.cows++;
  const words = LINES.projects[s.run][p];
  // Wondering about it makes no sense once it is done.
  s.unsaid = s.unsaid.filter(line => line !== words.thought);
  say(s, words.after);
  cue(g, cow ? 'animal' : 'built');
}

export function setGrinding(g: Game, on: boolean): void { g.state.grinding = on; }

/** While this is on, everything the farm can spare goes to the collector before the mill. */
export function setGiving(g: Game, on: boolean): void {
  if (!g.state.visit) return;
  g.state.visit.giving = on;
  if (on) cue(g, 'give');
}

/** Moves what is spare over to him, and sees him off once the bill is met. */
function pay(g: Game): void {
  const s = g.state;
  if (!s.visit) return;
  if (s.visit.giving) {
    const n = Math.min(owed(s) ?? Infinity, spare(s));
    s.stock.grain -= n;
    s.visit.paid += n;
  }
  if (owed(s) !== 0) return;
  say(s, LINES.settled[s.run][s.settled]);
  s.visit = null;
  s.season = 0;
  s.settled++;
  cue(g, 'paid');
}

/** Leaves a wheat field out of the count, along with what it has given so far. He closes his book on the rest. */
export function leaveOut(g: Game): void {
  const s = g.state;
  const f = toLeaveOut(s);
  if (!f || !s.visit) return;
  const before = counted(s);
  f.uncounted = true;
  closeBook(s, before > 0 ? counted(s) / before : 0);
  sayOnce(s, 'leaveOut', LINES.leaveOut.after);
  cue(g, 'relief');
}
/** Fixes the bill at his share of the count he came for, and starts the next count from nothing. */
function closeBook(s: State, seen = 1): void {
  const info = nextVisit(s);
  if (!s.visit || !info) return;
  s.visit.due = Math.ceil(info.after * info.share * seen);
  // Anything given beyond that comes back.
  s.stock.grain += Math.max(0, s.visit.paid - s.visit.due);
  s.visit.paid = Math.min(s.visit.paid, s.visit.due);
  for (const f of s.fields) f.tally = 0;
}

/** Starting over, with everything quicker. */
export function startAgain(g: Game): void {
  const s = g.state;
  if (s.phase !== 'stuck') return;
  if (s.run === 2) { s.phase = 'end'; return; }
  g.state = newState(2);
  cue(g, 'again');
}

function growAll(g: Game, seconds: number): void {
  const s = g.state;
  // He can always find one more handful, so the farm never stops for good. It goes straight into the ground.
  if (s.stock.grain < TUNING.handful && !s.fields.some(f => f.strips.some(x => x?.crop === 'wheat'))) {
    const field = s.fields.find(f => f.crop === 'wheat');
    if (field) field.strips[0] = { crop: 'wheat', at: 0 };
  }
  let brought = 0;
  for (const f of s.fields) brought += grow(s, f, seconds / growSeconds(s));
  if (brought === 0) return;
  cue(g, 'harvest');
  sayOnce(s, 'harvest', LINES.firstHarvest[s.run]);
}

/** Moves one field on by a share of a full crop, and returns the grain it brought in. */
function grow(s: State, f: Field, share: number): number {
  let brought = 0;
  f.strips = f.strips.map(x => {
    if (!x) return f.crop === 'hay' ? { crop: 'hay', at: 0 } : null;
    const at = x.at + share;
    if (at < 1) return { ...x, at };
    if (x.crop === 'hay') { s.stock.hay += TUNING.hayPerStrip; return { ...x, at: at - 1 }; }
    brought += TUNING.handful * yieldOf(s);
    return null;
  });
  s.stock.grain += brought;
  f.tally += brought;
  if (has(s, 'seed')) while (sowOne(s, f)) { /* seed is kept back for every bare strip */ }
  return brought;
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

  growAll(g, dt);
  pay(g);

  const pace = speed(s) * dt;
  if (has(s, 'mill') && s.grinding) {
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
  if (!line || !settledIn || s.visit || s.unsaid.length > 0) return;
  if (s.time > TUNING.asideSeconds * (told + 1) * (s.run === 1 ? 3 : 1.5)) sayOnce(s, `aside${told}`, line);
}

function collector(g: Game, dt: number): void {
  const s = g.state;
  const info = nextVisit(s);
  if (!info || !has(s, 'mill')) return;
  s.season += dt;
  if (isDry(s)) sayOnce(s, 'dry', LINES.dry);
  if (!s.visit) {
    const early = s.season < TUNING.quietSeconds / speed(s) + (info.dry ? TUNING.drySeconds : 0);
    // Only the last bill of a run comes whatever the fields have done, so that a run can always end.
    const enough = counted(s) >= info.after || (info.wall && s.season >= TUNING.seasonSeconds);
    if (early || !enough) return;
    s.visit = { due: null, paid: 0, giving: false, waited: 0 };
    if (!info.open) closeBook(s);
    say(s, LINES.arrives[s.run][s.settled]);
    cue(g, 'visit');
  }
  s.visit.waited += dt;
  if (info.wall && s.phase === 'play' && s.visit.waited > TUNING.stuckSeconds) {
    s.phase = 'stuck';
    say(s, LINES.stuck[s.run]);
    cue(g, 'stuck');
  }
}
