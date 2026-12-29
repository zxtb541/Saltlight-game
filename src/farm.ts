/** Questions about the farm. Nothing here changes it. */
import { PROJECT_INFO, TUNING } from './content';
import { STOCKS, type Amounts, type Crop, type Project, type State, type Stock } from './types';

export const has = (s: State, p: Project): boolean => s.done.includes(p);
export const count = (s: State, crop: Crop): number => s.fields.filter(f => f.crop === crop).length;

/** Exact figures start with the collector: he writes things down, so the farmer does too. */
export const exact = (s: State): boolean => s.run > 1 || s.met;

export const speed = (s: State): number => (has(s, 'sundays') ? TUNING.sundays : 1);
export const growSeconds = (s: State): number => TUNING.growSeconds / speed(s);
export const passSeconds = (s: State): number => TUNING.passSeconds / speed(s);
/** From one cut to the next when the tractor does the work: ripe crops wait for its next pass. */
const roundSeconds = (s: State): number => Math.ceil(TUNING.growSeconds / TUNING.passSeconds) * passSeconds(s);

/** The most the cows would get through each second. */
export const hayWanted = (s: State): number => s.cows * TUNING.cowEats * speed(s);
export const hayPerField = (s: State): number => (TUNING.plots * TUNING.hayPerPlot) / roundSeconds(s);
export const hayMade = (s: State): number => (running(s) ? count(s, 'hay') * hayPerField(s) : 0);

/** Fields with nothing left in the ground. */
const resting = (s: State): number => s.fields.filter(f => f.crop === 'rest' && f.plots.every(x => x === null)).length;
/** How rested the wheat land ends up if the fields stay as they are. The first year's ground does not tire. */
export function restGoal(s: State): number {
  const wheat = count(s, 'wheat');
  return s.run === 1 || wheat === 0 ? 1 : Math.min(1, (resting(s) * TUNING.restCovers) / wheat);
}

/** The part of the wheat fields that the cows keep manured. */
export function manured(s: State): number {
  const wheat = count(s, 'wheat');
  if (!has(s, 'manure') || wheat === 0 || (count(s, 'hay') === 0 && s.stock.hay <= 0)) return 0;
  return Math.min(1, (s.cows * TUNING.cowCovers) / wheat);
}

/** Grain back for each seed sown. */
export function yieldOf(s: State): number {
  const rested = TUNING.yieldTired + (TUNING.yieldRested - TUNING.yieldTired) * s.strength;
  return rested + TUNING.yieldManure * manured(s);
}

/** Grain the mill leaves for wheat plots that are still bare. */
export const seedKept = (s: State): number =>
  has(s, 'mill') ? s.fields.reduce((n, f) => n + (f.crop === 'wheat' ? f.plots.filter(x => x === null).length : 0), 0) * TUNING.handful : 0;
/** Whether a bare plot could be planted now. With nothing left and nothing growing, one last handful always turns up. */
export const canSow = (s: State): boolean =>
  s.stock.grain >= TUNING.handful || !s.fields.some(f => f.plots.some(p => p?.crop === 'wheat'));
export const spare = (s: State): number => Math.max(0, s.stock.grain - seedKept(s));

/** Whether the tractor is still there to do its rounds. */
export const running = (s: State): boolean => has(s, 'tractor') && !(s.taken && s.run === 2);
export const drilled = (s: State): boolean => running(s) && has(s, 'drill');

/** Fields and cows the collector knows of. */
export const fieldsSeen = (s: State): number => (has(s, 'hideFields') ? 1 : s.fields.length);
export const cowsSeen = (s: State): number => (has(s, 'hideCows') ? Math.min(1, s.cows) : s.cows);
/** What his cut goes by: everything he has written down after the first field. */
export const inBook = (s: State): number => (s.met ? fieldsSeen(s) - 1 + cowsSeen(s) : 0);

/** What a step takes by itself. Steps already told in an earlier run take far less. */
function worth(s: State, p: Project): Amounts {
  const { cost: full, run } = PROJECT_INFO[p];
  if (run === s.run) return full;
  const out: Amounts = {};
  for (const k of STOCKS) { const n = full[k]; if (n !== undefined) out[k] = Math.max(1, Math.round(n * TUNING.remembered)); }
  return out;
}
/** The part of a price that goes to him. */
export function cutOf(s: State, p: Project): Amounts {
  const own = worth(s, p);
  const out: Amounts = {};
  for (const k of STOCKS) { const n = own[k]; if (n !== undefined) out[k] = Math.round(n * TUNING.cutEach * inBook(s)); }
  return out;
}
/** The whole price, his cut included. */
export function cost(s: State, p: Project): Amounts {
  const own = worth(s, p);
  const his = cutOf(s, p);
  const out: Amounts = {};
  for (const k of STOCKS) { const n = own[k]; if (n !== undefined) out[k] = n + (his[k] ?? 0); }
  return out;
}
export const short = (s: State, p: Project): Stock[] => { const c = cost(s, p); return STOCKS.filter(k => s.stock[k] < (c[k] ?? 0)); };
export const waiting = (s: State): Project[] => (s.taken ? [] : s.offered.filter(p => !has(s, p)));

/** How close the farm is to affording this, 0 to 1. */
export function nearness(s: State, p: Project): number {
  const c = cost(s, p);
  return Math.min(1, ...STOCKS.map(k => (c[k] ? s.stock[k] / c[k] : 1)));
}

/** What the farm makes and uses each second as it is set up now. */
export function flows(s: State): Record<Stock, number> {
  const pace = speed(s);
  const perField = (TUNING.plots * TUNING.handful) / roundSeconds(s);
  const left = drilled(s) ? count(s, 'wheat') * perField * (yieldOf(s) - 1) : 0;
  // Less than one full harvest in store is only the last one passing through.
  const harvest = count(s, 'wheat') * TUNING.plots * TUNING.handful * yieldOf(s);
  const mown = count(s, 'hay') * TUNING.plots * TUNING.hayPerPlot;
  const milled = has(s, 'mill') ? Math.min(TUNING.millGrain * pace, spare(s) > harvest ? Infinity : Math.max(0, left)) : 0;
  const baked = Math.min(TUNING.bakeFlour * pace, s.stock.flour > 5 ? Infinity : milled);
  const eats = Math.min(hayWanted(s), s.stock.hay > mown ? Infinity : hayMade(s));
  return {
    grain: left - milled, flour: milled - baked, bread: baked, hay: hayMade(s) - eats,
    milk: eats * TUNING.milkPerHay
  };
}
/** Whether each thing has come to mind yet. Steps of a later run are never asked about. */
export const CROSSES_MIND: Record<Project, (s: State) => boolean> = {
  grind:   s => s.stock.grain >= 18 && s.sown >= 6,
  field2:  s => s.stock.bread >= 7,
  mill:    s => has(s, 'field2') && s.stock.bread >= 12,
  tractor: s => has(s, 'mill') && s.stock.bread >= 10,
  barn:    s => has(s, 'tractor') && s.stock.bread >= 15,
  drill:   s => has(s, 'barn'),
  cow1:    s => has(s, 'barn'),
  field3:  s => has(s, 'mill') && s.met,
  cow2:    s => s.cows >= 1 && has(s, 'field3') && s.stock.milk >= 12,
  field4:  s => has(s, 'field3') && s.stock.milk >= 8,
  rest:    s => has(s, 'field2') && s.strength < 0.75,
  manure:  s => s.cows >= 1 && has(s, 'rest') && s.stock.milk >= 20,
  sundays: s => has(s, 'mill'),
  hideFields: s => s.met && has(s, 'cow2'),
  hideCows:   s => has(s, 'hideFields') && has(s, 'field4'),
  field5:  s => has(s, 'field4'),
  cow3:    s => has(s, 'cow2') && has(s, s.run === 1 ? 'field4' : 'field5'),
  field6:  s => has(s, 'field5')
};
