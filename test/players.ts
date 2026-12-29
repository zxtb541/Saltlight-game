/** Simulated players. They only use the same actions a real player has. */
import { LAST_NIGHT } from '../src/content';
import { adoptRule, answerShip, chooseWork, handWork, keep, moveOne, newGame, setLamp, startNight, step } from '../src/engine';
import { JOBS, STOCKS, type Crew, type Game, type Job, type Lamp, type Rule, type State, type Stock, type Work } from '../src/types';
import { builtCount, cap, flows, hiresNow, idle, lacking, openWorks, outgrown, room, shows, speed, workCost, working } from '../src/village';

/** Works that would leave salt if they were finished tonight, cheapest first. */
const aims = (s: State): Work[] => {
  const cheap = (w: Work): number => Object.values(workCost(s, w)).reduce((a, b) => a + b, 0);
  const done = (id: string): boolean => s.firsts.includes(id);
  const n = (w: Work): number => builtCount(s, w);
  const wanted = openWorks(s).filter(w =>
    ((w === 'press' || w === 'sledge' || w === 'nets') && (n(w) === 0 || (n(w) === 1 && (!done('twice') || (s.night >= 4 && !done('allTwice')))))) ||
    ((w === 'casks' || w === 'yard' || w === 'larder') && n(w) < (s.night >= 5 ? 2 : 1)) || w === 'jetty' || w === 'longhouse');
  return wanted.sort((a, b) => cheap(a) - cheap(b));
};

export interface Player {
  /** Share of the time the keeper's own hands are busy. */
  hands: number;
  lamp: (s: State) => Lamp;
  /** The split of people the player steers towards, or null to leave newcomers where they land. */
  split: (s: State) => Partial<Record<Job, number>> | null;
  works: (s: State) => Work | null;
  counters: number;
  ship: (s: State, crew: Crew) => boolean;
  rules: Rule[];
  keep: Job[];
}

/** Goes for the next thing that leaves salt, keeps room ahead of arrivals, and widens a store that is in the way. */
function focusedWorks(s: State): Work | null {
  if (room(s) - s.people.length <= (s.night === 1 ? 2 : 1) && outgrown(s, 'hut').length === 0 && openWorks(s).includes('hut')) return 'hut';
  const aim = aims(s)[0];
  if (!aim) return openWorks(s).includes('hut') ? 'hut' : null;
  const short = outgrown(s, aim)[0];
  if (!short) return aim;
  const store = ({ oil: 'casks', timber: 'yard', food: 'larder' } as const)[short];
  return openWorks(s).includes(store) ? store : 'hut';
}

/** Puts people where the next work is short, after making sure of food and lamp oil. */
function focusedSplit(s: State): Partial<Record<Job, number>> {
  const f = flows(s);
  const want: Partial<Record<Job, number>> = {};
  const work = focusedWorks(s);
  const cost = work ? workCost(s, work) : {};
  for (const [job, stock] of [['presser', 'oil'], ['gatherer', 'timber'], ['fisher', 'food']] as const) {
    if (stock !== 'oil' && !shows(s, stock)) continue;
    const upkeep = stock === 'timber' ? 0 : Math.max(f[stock].used, stock === 'oil' ? 1.1 : 0) * (s.stock[stock] > cap(s, stock) * 0.6 ? 0.3 : 1);
    const each = (job === 'fisher' ? 0.3 : 0.25) * speed(s, stock);
    want[job] = upkeep / each + Math.max(0, (cost[stock] ?? 0) - s.stock[stock] + (stock === 'timber' ? 10 : 0)) / each / 15;
  }
  return want;
}

const order: Work[] = ['jetty', 'press', 'sledge', 'longhouse', 'nets', 'hut', 'yard', 'casks', 'larder'];

/** Builds room when it is short, then improvements, then bigger stores. */
export function sensibleWorks(s: State): Work | null {
  const open = openWorks(s);
  const fits = open.filter(w => outgrown(s, w).length === 0);
  const short = room(s) - s.people.length <= 1;
  if (short) {
    if (fits.includes('longhouse')) return 'longhouse';
    if (fits.includes('hut')) return 'hut';
    if (open.includes('yard') && fits.includes('yard')) return 'yard';
  }
  return order.find(w => fits.includes(w) && (w !== 'hut' || short)) ?? null;
}

/** Weighs each job by what is needed: food to break even, oil to feed the lamp, the rest to driftwood. */
export function balanced(s: State): Partial<Record<Job, number>> {
  const want: Partial<Record<Job, number>> = {};
  const f = flows(s);
  for (const [job, stock] of [['presser', 'oil'], ['fisher', 'food'], ['gatherer', 'timber']] as const) {
    if (stock !== 'oil' && !shows(s, stock === 'food' ? 'food' : 'timber')) continue;
    const fill = s.stock[stock] / cap(s, stock);
    const need = (s.next ? (workCost(s, s.next)[stock] ?? 0) : 0) / cap(s, stock);
    want[job] = Math.max(0.05, 1 - fill + 0.6 * need + (f[stock].used > f[stock].made ? 0.5 : 0));
  }
  return want;
}

export const sensible: Player = {
  hands: 0.5,
  lamp: s => {
    if (s.lamp === 'banked') return s.stock.oil > Math.min(20, cap(s, 'oil') * 0.4) || s.panels.length < 2 ? 'low' : 'banked';
    const spare = s.stock.oil / cap(s, 'oil');
    const roomy = room(s) > s.people.length;
    if (roomy && spare > 0.6 && shows(s, 'blazing')) return 'blazing';
    if (roomy && spare > 0.3 && shows(s, 'bright')) return 'bright';
    return spare < 0.1 ? 'low' : roomy ? s.lamp : 'low';
  },
  split: balanced,
  works: sensibleWorks,
  counters: 1,
  ship: (s, crew) => hiresNow(s, crew) === null && s.stock.oil > 12,
  rules: ['count'],
  keep: ['presser', 'gatherer', 'fisher', 'presser', 'gatherer', 'counter']
};

function steer(g: Game, p: Player): void {
  const s = g.state;
  const counters = shows(s, 'counters') && s.people.length >= 7 ? p.counters : 0;
  if (working(s, 'counter').length !== counters) {
    if (idle(s).length > 0 && working(s, 'counter').length < counters) moveOne(g, 'counter', 1);
    else if (working(s, 'counter').length > counters) moveOne(g, 'counter', -1);
    else moveOne(g, JOBS.filter(j => j !== 'counter').sort((a, b) => working(s, b).length - working(s, a).length)[0] ?? 'presser', -1);
    return;
  }
  const want = p.split(s);
  if (!want) { if (idle(s).length > 0) moveOne(g, 'gatherer', 1); return; }
  const total = Object.values(want).reduce((a, b) => a + b, 0);
  const hands = s.people.length - counters;
  const gap = (job: Job): number => (hands * (want[job] ?? 0)) / total - working(s, job).length;
  const jobs = JOBS.filter(j => want[j] !== undefined).sort((a, b) => gap(b) - gap(a));
  const most = jobs[0], least = jobs[jobs.length - 1];
  if (!most || !least) return;
  if (idle(s).length > 0) moveOne(g, most, 1);
  else if (gap(most) >= 0.7 && gap(least) <= -0.7) moveOne(g, least, -1);
}

function act(g: Game, p: Player, tick: number): void {
  const s = g.state;
  if (s.ship && !s.ship.answered) answerShip(g, p.ship(s, s.ship.crew));
  if (tick % 4 === 0) {
    const lamp = p.lamp(s);
    if (shows(s, 'lamp') && lamp !== s.lamp) setLamp(g, lamp);
  }
  for (const rule of p.rules) adoptRule(g, rule);
  const work = p.works(s);
  if (work && work !== s.next && tick % 4 === 0) chooseWork(g, work);
  if (tick % 6 === 0) steer(g, p);
  if ((tick * 0.61803) % 1 < p.hands) {
    const usable = STOCKS.filter(k => k === 'oil' || shows(s, k === 'timber' ? 'timber' : 'food'));
    const need = s.next ? lacking(s, s.next) : [];
    const fill = (k: Stock): number => s.stock[k] / cap(s, k) - (need.includes(k) ? 0.4 : 0);
    const stock = usable.sort((a, b) => fill(a) - fill(b))[0];
    if (stock) handWork(g, stock);
  }
}

export function playNight(g: Game, p: Player, limit = 3600): void {
  for (let tick = 0; g.state.phase === 'night' && tick < limit * 2; tick++) { act(g, p, tick); step(g, 0.5); }
  g.cues.length = 0;
}

export function between(g: Game, p: Player): void {
  for (const job of p.keep) {
    if (g.state.people.filter(x => x.kept?.skill === job).length < p.keep.filter(j => j === job).length) {
      if (!keep(g, job)) break;
    }
  }
  startNight(g);
}

export function playAll(p: Player, seed = 1, nights = LAST_NIGHT): Game {
  const g = newGame(seed);
  for (let n = 1; n <= nights; n++) { playNight(g, p); if (n < nights) between(g, p); }
  return g;
}

/** Reads the situation: aims for salt, moves people to what the aim needs. */
export const focused: Player = { ...sensible, split: focusedSplit, works: focusedWorks };

/** Never moves anyone and builds whatever it can afford. */
export const drifting: Player = {
  ...sensible, split: () => null, counters: 0, rules: [], ship: () => true,
  works: s => openWorks(s).find(w => lacking(s, w).length === 0) ?? null
};
