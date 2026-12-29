/** Questions about the farm. Nothing here changes it. */
import { PROJECT_INFO, TUNING, VISITS, type VisitInfo } from './content';
import { STOCKS, type Amounts, type Crop, type Field, type Project, type State, type Stock } from './types';

export const has = (s: State, p: Project): boolean => s.done.includes(p);
export const count = (s: State, crop: Crop): number => s.fields.filter(f => f.crop === crop).length;

export const nextVisit = (s: State): VisitInfo | undefined => VISITS[s.run][s.settled];
export const isDry = (s: State): boolean => nextVisit(s)?.dry === true && s.season >= TUNING.drySeconds;

/** Exact figures start with the collector: he writes things down, so the farmer does too. */
export const exact = (s: State): boolean => s.run > 1 || s.settled > 0 || s.visit !== null;

export const speed = (s: State): number => TUNING.pace[s.run] * (has(s, 'sundays') ? TUNING.sundays : 1);
export const growSeconds = (s: State): number => TUNING.growSeconds / speed(s);
export const passSeconds = (s: State): number => TUNING.passSeconds / speed(s);
/** From one cut to the next when the tractor does the work: ripe crops wait for its next pass. */
const roundSeconds = (s: State): number => Math.ceil(TUNING.growSeconds / TUNING.passSeconds) * passSeconds(s);

/** The most the cows would get through each second. */
export const hayWanted = (s: State): number => s.cows * TUNING.cowEats * speed(s);
export const hayPerField = (s: State): number => (TUNING.plots * TUNING.hayPerPlot) / roundSeconds(s);
export const hayMade = (s: State): number => count(s, 'hay') * hayPerField(s);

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
  return rested + TUNING.yieldManure * manured(s) + (isDry(s) ? TUNING.yieldDry : 0);
}

/** Grain the mill leaves for wheat plots that are still bare. */
export const seedKept = (s: State): number =>
  has(s, 'mill') ? s.fields.reduce((n, f) => n + (f.crop === 'wheat' ? f.plots.filter(x => x === null).length : 0), 0) * TUNING.handful : 0;
/** Whether a bare plot could be planted now. With nothing left and nothing growing, one last handful always turns up. */
export const canSow = (s: State): boolean =>
  s.stock.grain >= TUNING.handful || !s.fields.some(f => f.plots.some(p => p?.crop === 'wheat'));
export const spare = (s: State): number => Math.max(0, s.stock.grain - seedKept(s));

/** Grain the collector can count that he has not asked about yet. */
export const counted = (s: State): number => s.fields.reduce((sum, f) => sum + (f.uncounted ? 0 : f.tally), 0);
/** What is left to pay, or null when there is no end to it. */
export const owed = (s: State): number | null => (s.visit?.due == null ? null : Math.max(0, Math.ceil(s.visit.due - s.visit.paid)));

export function cost(s: State, p: Project): Amounts {
  const { cost: full, run } = PROJECT_INFO[p];
  if (run === s.run) return full;
  const out: Amounts = {};
  for (const k of STOCKS) { const n = full[k]; if (n !== undefined) out[k] = Math.max(1, Math.round(n * TUNING.remembered)); }
  return out;
}
export const short = (s: State, p: Project): Stock[] => { const c = cost(s, p); return STOCKS.filter(k => s.stock[k] < (c[k] ?? 0)); };
export const waiting = (s: State): Project[] => s.offered.filter(p => !has(s, p));

/** How close the farm is to affording this, 0 to 1. */
export function nearness(s: State, p: Project): number {
  const c = cost(s, p);
  return Math.min(1, ...STOCKS.map(k => (c[k] ? s.stock[k] / c[k] : 1)));
}

/** The field that has given most, if one can be left out. Only once, and it is no help at a wall. */
export function toLeaveOut(s: State): Field | null {
  const info = nextVisit(s);
  if (s.run === 1 || !s.visit || !info?.open || info.wall || s.fields.length < 2 || s.fields.some(f => f.uncounted)) return null;
  return [...s.fields].sort((a, b) => b.tally - a.tally)[0] ?? null;
}

/** What the farm makes and uses each second as it is set up now. */
export function flows(s: State): Record<Stock, number> {
  const pace = speed(s);
  const perField = (TUNING.plots * TUNING.handful) / roundSeconds(s);
  const left = has(s, 'drill') ? count(s, 'wheat') * perField * (yieldOf(s) - 1) : 0;
  const giving = s.visit?.giving === true;
  // Less than one full harvest in store is only the last one passing through.
  const harvest = count(s, 'wheat') * TUNING.plots * TUNING.handful * yieldOf(s);
  const mown = count(s, 'hay') * TUNING.plots * TUNING.hayPerPlot;
  const milled = has(s, 'mill') && s.grinding && !giving ? Math.min(TUNING.millGrain * pace, spare(s) > harvest ? Infinity : Math.max(0, left)) : 0;
  const baked = Math.min(TUNING.bakeFlour * pace, s.stock.flour > 5 ? Infinity : milled);
  const eats = Math.min(hayWanted(s), s.stock.hay > mown ? Infinity : hayMade(s));
  return {
    grain: giving ? 0 : left - milled, flour: milled - baked, bread: baked, hay: hayMade(s) - eats,
    milk: eats * TUNING.milkPerHay
  };
}
/** The part of a wheat harvest that can be given away with every field still sown again. */
export function spareShare(s: State): number {
  return Math.max(0, 1 - 1 / yieldOf(s));
}
/** The part of all the wheat now growing that a bill of this share would take. */
export function takenShare(s: State): number {
  const wheat = s.fields.filter(f => f.crop === 'wheat');
  const seen = wheat.filter(f => !f.uncounted).length / Math.max(1, wheat.length);
  return (nextVisit(s)?.share ?? 0) * seen;
}

/** Whether each thing has come to mind yet. */
export const CROSSES_MIND: Record<Project, (s: State) => boolean> = {
  grind:   s => s.stock.grain >= 18 && s.sown >= 6,
  field2:  s => s.stock.bread >= 7,
  mill:    s => has(s, 'field2') && s.stock.bread >= 12,
  tractor: s => has(s, 'mill') && s.stock.bread >= 10,
  barn:    s => has(s, 'tractor') && s.stock.bread >= 15,
  drill:   s => has(s, 'barn'),
  cow1:    s => has(s, 'barn'),
  field3:  s => has(s, 'mill') && (s.settled >= 1 || s.run === 2),
  cow2:    s => s.cows >= 1 && has(s, 'field3') && s.stock.milk >= 12,
  field4:  s => s.cows >= 1 && has(s, 'field3') && s.settled >= (s.run === 1 ? 2 : 1) && s.stock.milk >= 8,
  rest:    s => s.run === 2 && has(s, 'field2') && s.strength < 0.75,
  manure:  s => s.run === 2 && s.cows >= 1 && has(s, 'rest') && s.stock.milk >= 20,
  sundays: s => s.run === 2 && has(s, 'mill'),
  field5:  s => s.run === 2 && has(s, 'field4') && s.settled >= 1,
  cow3:    s => s.run === 2 && has(s, 'field5') && has(s, 'cow2'),
  field6:  s => s.run === 2 && has(s, 'field5') && s.settled >= 2
};
