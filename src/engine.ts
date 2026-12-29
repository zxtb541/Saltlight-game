/** Everything that changes the state. No drawing, no sound, no clock of its own. */
import { BURNS, CREW_INFO, FIRSTS, JOB_INFO, LAST_NIGHT, NAMES, PANEL_INFO, TUNING, WORK_INFO } from './content';
import {
  CREWS, JOBS, PANELS, STOCKS, WORKS,
  type Burn, type Crew, type Cue, type Game, type Job, type Lamp, type NightRecord, type Order, type Rule, type State, type Stock, type Work
} from './types';
import {
  burning, cap, clarity, costKey, deal, each, flows, hiresNow, idle, isSkilled, keepCost, kept, lacking, openWorks,
  room, shortestJob, shows, speed, strength, tideHeight, workCost, working
} from './village';

const freshRecord = (night: number): NightRecord => ({
  night, litSeconds: 0, seconds: 0, mostPeople: 0, works: 0, salt: 0, ships: 0, hired: 0, split: each(JOBS, () => 0)
});

export function newGame(seed: number): Game {
  const state: State = {
    version: 1, seed, phase: 'night', night: 1, tide: 0, lamp: 'banked', lastBurn: 'low',
    stock: { oil: 0, timber: 0, food: 0 }, people: [], nextId: 1, arrival: TUNING.arrivalHead, hands: 0,
    built: [], site: null, next: null, habits: [], habitClock: 0, count: 0,
    ship: null, shipClock: 0, callers: [], orders: each(CREWS, () => 'ask'), standing: each(CREWS, () => false),
    metCrews: [], knownHirers: [], rules: [], salt: 0, firsts: [], firstsTonight: [], panels: [], knownCosts: [],
    log: [], tonight: freshRecord(1), history: []
  };
  return { state, cues: [] };
}

function tell(g: Game, cue: Cue, text?: string): void {
  g.cues.push(cue);
  if (text === undefined) return;
  g.state.log.unshift(text);
  g.state.log.length = Math.min(g.state.log.length, 40);
}

function random(s: State): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const put = (s: State, stock: Stock, amount: number): void => {
  s.stock[stock] = Math.max(0, Math.min(cap(s, stock), s.stock[stock] + amount));
};

/* ---------- what the player does ---------- */

/** One go with the keeper's own hands. Returns what was gathered, or 0 if they are still busy. */
export function handWork(g: Game, stock: Stock): number {
  const s = g.state;
  if (s.phase !== 'night' || s.hands > 0) return 0;
  const amount = TUNING.handYield * speed(s, stock);
  s.hands = TUNING.handSeconds;
  put(s, stock, amount);
  tell(g, 'hand');
  return amount;
}

export function setLamp(g: Game, lamp: Lamp): void {
  const s = g.state;
  if (s.phase !== 'night' || s.lamp === lamp || (lamp !== 'banked' && s.stock.oil <= 0)) return;
  s.lamp = lamp;
  if (lamp !== 'banked') s.lastBurn = lamp;
  tell(g, lamp === 'banked' ? 'out' : 'lamp');
}

/** Puts one waiting person on a job, or takes one off it. Skilled people stay at what they are good at for as long as possible. */
export function moveOne(g: Game, job: Job, by: 1 | -1): void {
  const s = g.state;
  if (!shows(s, JOB_INFO[job].panel)) return;
  const pool = by === 1 ? idle(s) : working(s, job);
  const person = by === 1
    ? pool.find(p => p.kept?.skill === job) ?? pool.find(p => p.kept === null) ?? pool[0]
    : pool.find(p => !isSkilled(p)) ?? pool[0];
  if (!person) return;
  person.job = by === 1 ? job : null;
  tell(g, 'tap');
}

/** Marks a work as the next one to build. It starts by itself when the site is free and the stores allow it. */
export function chooseWork(g: Game, work: Work): void {
  const s = g.state;
  if (s.phase !== 'night' || !openWorks(s).includes(work) || (s.site?.work === work && WORK_INFO[work].grows === undefined)) return;
  s.next = s.next === work ? null : work;
  tell(g, 'tap');
  startNext(g);
}

export function answerShip(g: Game, burn: boolean): void {
  const s = g.state;
  if (!s.ship) return;
  if (!burn) { passShip(g); return; }
  s.ship.answered = true;
  if (s.lamp === 'banked') setLamp(g, 'low');
  else tell(g, 'lamp');
}

export function setOrder(g: Game, crew: Crew, order: Order): void {
  g.state.orders[crew] = order;
  tell(g, 'tap');
}

/** A rule stands until the tide comes in. */
export function adoptRule(g: Game, rule: Rule): void {
  const s = g.state;
  if (s.phase !== 'night' || !shows(s, 'rules') || s.rules.includes(rule)) return;
  s.rules.push(rule);
  tell(g, 'reveal');
}

/** Spends salt so that someone who does this job is here again after the tide. */
export function keep(g: Game, job: Job): string | null {
  const s = g.state;
  const person = working(s, job).find(p => p.kept === null);
  if (s.phase !== 'tide' || !person || s.salt < keepCost(s)) return null;
  s.salt -= keepCost(s);
  const taken = kept(s).map(p => p.kept?.name);
  const name = NAMES.find(n => !taken.includes(n)) ?? `Number ${person.id}`;
  person.kept = { name, skill: job };
  tell(g, 'keep');
  return name;
}

export function startNight(g: Game): void {
  const s = g.state;
  if (s.phase !== 'tide') return;
  const night = s.night + 1;
  const people = kept(s).map(p => ({ ...p, job: p.kept?.skill ?? null }));
  Object.assign(s, {
    phase: 'night', night, tide: 0, lamp: 'banked', stock: { oil: TUNING.startOil, timber: 0, food: TUNING.startFood },
    people, arrival: TUNING.arrivalHead, hands: 0,
    habits: s.built.slice(0, Math.ceil(s.built.length * TUNING.habitShare)), habitClock: 0,
    built: [], site: null, next: null, count: 0, ship: null, shipClock: TUNING.shipEvery - TUNING.shipFirst,
    rules: [], firstsTonight: [], tonight: freshRecord(night), log: []
  } satisfies Partial<State>);
  lookAround(g);
}

/* ---------- what happens by itself ---------- */

function startNext(g: Game): void {
  const s = g.state;
  if (s.site || !s.next || s.habits.length > 0 || lacking(s, s.next).length > 0) return;
  const cost = workCost(s, s.next);
  for (const stock of STOCKS) put(s, stock, -(cost[stock] ?? 0));
  s.site = { work: s.next, progress: 0 };
  s.next = null;
}

function finish(g: Game, work: Work, cue: Cue): void {
  const s = g.state;
  s.built.push(work);
  s.tonight.works++;
  if (s.next === work && !openWorks(s).includes(work)) s.next = null;
  tell(g, cue, cue === 'habit' ? undefined : `${WORK_INFO[work].name} finished. ${WORK_INFO[work].does}.`);
}

function arrive(g: Game): void {
  const s = g.state;
  const job = shortestJob(s);
  s.people.push({ id: s.nextId++, job, kept: null });
  s.tonight.mostPeople = Math.max(s.tonight.mostPeople, s.people.length);
  tell(g, 'arrive', `Someone came to the light and started ${JOB_INFO[job].name.toLowerCase()}.`);
}

function callShip(g: Game): void {
  const s = g.state;
  if (s.callers.length === 0) {
    s.callers = CREWS.filter(c => CREW_INFO[c].night <= s.night)
      .map(crew => ({ crew, at: random(s) })).sort((a, b) => a.at - b.at).map(c => c.crew);
  }
  const crew = s.callers.shift();
  if (!crew) return;
  const name = CREW_INFO[crew].name;
  if (s.rules.includes('careful') && !s.standing[crew]) {
    tell(g, 'passed', `The ${name} went by without calling.`);
    return;
  }
  s.ship = { crew, patience: TUNING.shipPatience, guided: 0, answered: s.orders[crew] === 'burn' };
  if (s.orders[crew] === 'leave') passShip(g);
  else tell(g, 'ship', `The ${name} is out there, looking for the light.`);
}

function passShip(g: Game): void {
  const s = g.state;
  if (!s.ship) return;
  s.standing[s.ship.crew] = false;
  tell(g, 'passed', `The ${CREW_INFO[s.ship.crew].name} went by.`);
  s.ship = null;
}

function landShip(g: Game): void {
  const s = g.state;
  if (!s.ship) return;
  const crew = s.ship.crew;
  const { name, gives, wants } = CREW_INFO[crew];
  const { give, take } = deal(s, crew);
  put(s, wants, -take);
  put(s, gives, give);
  s.ship = null;
  s.standing[crew] = true;
  s.tonight.ships++;
  if (!s.metCrews.includes(crew)) s.metCrews.push(crew);
  tell(g, 'trade', `The ${name} came in and traded.`);
  const job = hiresNow(s, crew);
  if (!job) return;
  const wanted = working(s, job);
  const leaver = wanted.find(isSkilled) ?? wanted[0];
  if (!s.knownHirers.includes(crew)) s.knownHirers.push(crew);
  if (!leaver) return;
  s.people = s.people.filter(p => p !== leaver);
  s.tonight.hired++;
  tell(g, 'hired', leaver.kept
    ? `${leaver.kept.name} left on the ${name}.`
    : `One of the ${JOB_INFO[job].one}s left on the ${name}.`);
}

function sail(g: Game, dt: number): void {
  const s = g.state;
  if (!shows(s, 'ships') || !s.built.includes('jetty')) return;
  if (!s.ship) {
    s.shipClock += dt;
    if (s.shipClock >= TUNING.shipEvery) { s.shipClock = 0; callShip(g); }
    return;
  }
  const lamp = burning(s);
  if (lamp !== 'banked') s.ship.guided += BURNS[lamp].guide * dt;
  s.ship.patience -= dt;
  if (s.ship.guided >= TUNING.shipLight) landShip(g);
  else if (s.ship.patience <= 0) passShip(g);
}

/** Notes what is new: requirements reached, parts of the game coming into view, and firsts that leave salt. */
function lookAround(g: Game): void {
  const s = g.state;
  for (const work of WORKS) {
    if (shows(s, WORK_INFO[work].panel) && lacking(s, work).length === 0 && !s.knownCosts.includes(costKey(s, work))) {
      s.knownCosts.push(costKey(s, work));
    }
  }
  for (const panel of PANELS) {
    const info = PANEL_INFO[panel];
    if (s.panels.includes(panel) || s.night < info.night || !info.when(s)) continue;
    s.panels.push(panel);
    tell(g, 'reveal', info.says ?? undefined);
  }
  if (s.lamp === 'banked') return;
  for (const first of FIRSTS) {
    if (s.firsts.includes(first.id) || !first.when(s)) continue;
    s.firsts.push(first.id);
    s.firstsTonight.push(first.id);
    s.salt++;
    s.tonight.salt++;
    tell(g, 'first');
  }
}

function endNight(g: Game): void {
  const s = g.state;
  s.phase = 'tide';
  s.lamp = 'banked';
  s.ship = null;
  s.history.push(s.tonight);
  tell(g, 'tide');
}

function shine(g: Game, burn: Burn, dt: number): void {
  const s = g.state;
  s.tonight.litSeconds += dt;
  s.tide += BURNS[burn].tide * dt;
  s.arrival = Math.min(1, s.arrival + (BURNS[burn].draw / TUNING.arrivalSeconds) * dt);
  if (s.arrival >= 1 && s.people.length < room(s)) { s.arrival = 0; arrive(g); }
  if (s.site) {
    s.site.progress += dt / WORK_INFO[s.site.work].seconds;
    if (s.site.progress >= 1) { const { work } = s.site; s.site = null; finish(g, work, 'built'); }
  }
  sail(g, dt);
}

function repeatHabits(g: Game, dt: number): void {
  const s = g.state;
  if (s.habits.length === 0) return;
  s.habitClock += dt;
  if (s.habitClock < TUNING.habitSeconds) return;
  s.habitClock = 0;
  const work = s.habits.shift();
  if (work) finish(g, work, 'habit');
}

/** Moves the game on by a small step. The hours only pass while the lamp is lit. */
export function step(g: Game, dt: number): void {
  const s = g.state;
  if (s.phase !== 'night') return;
  s.tonight.seconds += dt;
  s.hands = Math.max(0, s.hands - dt);
  repeatHabits(g, dt);

  const flow = flows(s);
  for (const stock of STOCKS) {
    const before = s.stock[stock];
    put(s, stock, (flow[stock].made - flow[stock].used) * dt);
    if (before < cap(s, stock) && s.stock[stock] >= cap(s, stock)) tell(g, 'full');
  }
  for (const job of JOBS) s.tonight.split[job] += working(s, job).length * dt;

  const reach = Math.min(TUNING.countMax, strength(s, 'counter'));
  const counted = clarity(s);
  s.count = Math.min(reach, s.count + dt / TUNING.countSeconds);
  if (clarity(s) > counted) tell(g, 'count');

  const lamp = burning(s);
  if (lamp !== 'banked') {
    shine(g, lamp, dt);
    if (s.stock.oil <= 0) { s.lamp = 'banked'; tell(g, 'out', 'The oil ran out and the lamp went dark.'); }
  }
  startNext(g);
  lookAround(g);
  if (s.tide >= tideHeight(s)) endNight(g);
}

/** Time away from the game: the lamp is banked and the village works until its stores are full. */
export function passDark(g: Game, seconds: number): void {
  const s = g.state;
  if (s.phase !== 'night') return;
  s.lamp = 'banked';
  const longest = Math.min(seconds, 3600);
  for (let t = 0; t < longest; t += 0.5) step(g, 0.5);
  s.tonight.seconds -= longest;
  g.cues.length = 0;
}

export const isOver = (s: State): boolean => s.phase === 'tide' && s.night >= LAST_NIGHT;
