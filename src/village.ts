/** Read-only questions about the state. The engine, the interface and the simulated players all ask these. */
import { BURNS, CREW_INFO, JOB_INFO, SPEED_UP, TUNING, WORK_INFO } from './content';
import { STOCKS, WORKS, type Amounts, type Burn, type Crew, type Job, type Lamp, type Person, type State, type Stock, type Work } from './types';

const each = <K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V> =>
  Object.fromEntries(keys.map(k => [k, value(k)])) as Record<K, V>;
export { each };

export const builtCount = (s: State, work: Work): number => s.built.filter(w => w === work).length;
export const shows = (s: State, panel: State['panels'][number]): boolean => s.panels.includes(panel);

export const tideHeight = (s: State): number =>
  TUNING.tideHeights[Math.min(s.night, TUNING.tideHeights.length) - 1] ?? Infinity;

export const room = (s: State): number =>
  TUNING.baseRoom + s.built.reduce((sum, w) => sum + (WORK_INFO[w].room ?? 0), 0);

export const cap = (s: State, stock: Stock): number =>
  TUNING.baseCap + TUNING.storeCap * s.built.filter(w => WORK_INFO[w].holds === stock).length;

export const speed = (s: State, stock: Stock): number =>
  1 + SPEED_UP * s.built.filter(w => WORK_INFO[w].speeds === stock).length;

export const isSkilled = (p: Person): boolean => p.kept !== null && p.kept.skill === p.job;

/** How many ordinary people's worth of work a job is getting. */
export const strength = (s: State, job: Job): number =>
  s.people.reduce((sum, p) => sum + (p.job === job ? (isSkilled(p) ? TUNING.skill : 1) : 0), 0);

export const working = (s: State, job: Job): Person[] => s.people.filter(p => p.job === job);
export const idle = (s: State): Person[] => s.people.filter(p => p.job === null);
export const kept = (s: State): Person[] => s.people.filter(p => p.kept !== null);

/** Whether the rule about counting is holding the lamp down. */
export const heldLow = (s: State): boolean => s.rules.includes('count') && strength(s, 'counter') === 0;

/** Whether the ship in sight is being brought in. Once she has started, the light holds until she lands or passes. */
export const comingIn = (s: State): boolean =>
  s.ship !== null && s.ship.answered && (s.ship.guided > 0 || deal(s, s.ship.crew).ready);

/** What the lamp is really doing, after a ship's call and the standing rules. */
export function burning(s: State): Lamp {
  if (s.lamp === 'banked') return 'banked';
  if (heldLow(s)) return 'low';
  return s.lamp === 'low' && comingIn(s) ? 'bright' : s.lamp;
}

export const oilBurn = (s: State, at: Burn): number =>
  BURNS[at].oil * (s.rules.includes('count') && strength(s, 'counter') > 0 ? 1 - TUNING.countSaving : 1);

export const hungry = (s: State): boolean => shows(s, 'food') && s.stock.food <= 0 && s.people.length > 0;

/** Everything made and used each second, ignoring whether the stores have room. */
export function flows(s: State): Record<Stock, { made: number; used: number }> {
  const lamp = burning(s);
  const pace = lamp === 'banked' ? TUNING.darkPace : 1;
  const work = pace * (hungry(s) ? TUNING.hungryPace : 1);
  const out = each(STOCKS, () => ({ made: 0, used: 0 }));
  for (const job of Object.keys(JOB_INFO) as Job[]) {
    const makes = JOB_INFO[job].makes;
    if (makes) out[makes.stock].made += strength(s, job) * makes.rate * speed(s, makes.stock) * work;
  }
  if (lamp !== 'banked') out.oil.used += oilBurn(s, lamp);
  if (shows(s, 'food')) out.food.used += s.people.length * TUNING.eats * pace;
  return out;
}

export const net = (s: State, stock: Stock): number => {
  const f = flows(s)[stock];
  return f.made - f.used;
};

export function workCost(s: State, work: Work): Amounts {
  const info = WORK_INFO[work];
  const factor = (info.grows ?? 1) ** builtCount(s, work);
  const cost: Amounts = {};
  for (const stock of STOCKS) {
    const amount = info.cost[stock];
    if (amount !== undefined) cost[stock] = Math.round(amount * factor);
  }
  return cost;
}
export const costKey = (s: State, work: Work): string => `${work}:${builtCount(s, work)}`;

export const lacking = (s: State, work: Work): Stock[] => {
  const cost = workCost(s, work);
  return STOCKS.filter(k => s.stock[k] < (cost[k] ?? 0));
};
/** Stores that could never hold what this work needs, however long you wait. */
export const outgrown = (s: State, work: Work): Stock[] => {
  const cost = workCost(s, work);
  return STOCKS.filter(k => cap(s, k) < (cost[k] ?? 0));
};

export const openWorks = (s: State): Work[] =>
  WORKS.filter(w => shows(s, WORK_INFO[w].panel) && (WORK_INFO[w].grows !== undefined || builtCount(s, w) === 0));

/** What a crew hands over and takes, and whether the village has what she wants. */
export function deal(s: State, crew: Crew): { give: number; take: number; ready: boolean } {
  const info = CREW_INFO[crew];
  const take = Math.round(info.asks * cap(s, info.wants));
  const bonus = s.rules.includes('careful') && s.standing[crew] ? 1 + TUNING.carefulBonus : 1;
  return { give: Math.round(info.pays * cap(s, info.gives) * bonus), take, ready: s.stock[info.wants] >= take };
}

/** Who a hiring crew wants: whoever is best at the job, then whoever is doing it, then anyone. Between equals, not someone who was kept. */
export function hireChoice(s: State, job: Job): Person | undefined {
  const fit = (p: Person): number => (p.kept?.skill === job ? 4 : 0) + (p.job === job ? 2 : 0) + (p.kept ? 0 : 1);
  return [...s.people].sort((a, b) => fit(b) - fit(a))[0];
}
export const hiresNow = (s: State, crew: Crew): Job | null => (s.night >= TUNING.hireNight ? CREW_INFO[crew].hires : null);

/** What habit will rebuild tomorrow: the first half of tonight's works. */
export const habitsFrom = (s: State): Work[] => s.built.slice(0, Math.ceil(s.built.length * TUNING.habitShare));

export const clarity = (s: State): number => Math.floor(s.count);
export const keepCost = (s: State): number => TUNING.keepCost + kept(s).length;

/** The production job that is running shortest, looking a little ahead. Newcomers take it. */
export function shortestJob(s: State): Job {
  const f = flows(s);
  let best: Job = 'presser';
  let least = Infinity;
  for (const job of Object.keys(JOB_INFO) as Job[]) {
    const { makes, panel } = JOB_INFO[job];
    if (!makes || !shows(s, panel)) continue;
    const { made, used } = f[makes.stock];
    const outlook = (s.stock[makes.stock] + (made - used) * 20) / cap(s, makes.stock);
    if (outlook < least) { least = outlook; best = job; }
  }
  return best;
}
