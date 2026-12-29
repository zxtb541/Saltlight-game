/** Everything that exists and every figure. */
import type { Amounts, Crop, Project, Run, Stock } from './types';

export const TUNING = {
  /** Plots in a field. */
  plots: 4,
  /** Seeds in one plot, and in one turn of the hand mill. */
  handful: 5,
  startGrain: { 1: 20, 2: 30 } satisfies Record<Run, number>,
  growSeconds: 10,
  /** Between one pass of the tractor and the next. Crops that ripen in between wait for it, so hands still beat it. */
  passSeconds: 6,
  handSeconds: 1.3,
  yieldTired: 1.3,
  yieldRested: 1.6,
  yieldManure: 0.25,
  /** Wheat fields that one resting field keeps strong. */
  restCovers: 3,
  /** Wheat fields that one fed cow keeps manured. */
  cowCovers: 2,
  /** Seconds for the land to go from rested to tired, or back. */
  tireSeconds: 60,
  hayPerPlot: 3.5,
  /** The most hay a cow gets through in a second, and the milk that each bit of hay makes. */
  cowEats: 0.8,
  milkPerHay: 0.55,
  millGrain: 6,
  bakeFlour: 7,
  sundays: 1.15,
  /** Steps from the first run cost this share in the second. */
  remembered: 0.35,
  /** The collector's cut on top of every price, for each field and cow in his book after the first field. */
  cutEach: 0.2,
  /** How long the farm runs by itself before he first turns up. */
  metAfter: 25,
  /** He comes for the rest this long after the last step. */
  endsAfter: 60,
  asideSeconds: 75,
  /** Each line stays on top for this long, plus a little for every letter. */
  readSeconds: 1.5,
  readPerLetter: 0.045
} as const;

export const STOCK_NAMES: Record<Stock, string> = { grain: 'Grain', flour: 'Flour', bread: 'Bread', hay: 'Hay', milk: 'Milk' };
export const CROP_NAMES: Record<Crop, string> = { wheat: 'Wheat', hay: 'Hay', rest: 'Resting' };

/** `reach` marks a step that comes to mind in the first run, to be got in the second. */
export interface ProjectInfo { run: Run; cost: Amounts; field?: true; cow?: true; reach?: true }
export const PROJECT_INFO: Record<Project, ProjectInfo> = {
  grind:   { run: 1, cost: { grain: 10 } },
  field2:  { run: 1, cost: { bread: 20 }, field: true },
  mill:    { run: 1, cost: { bread: 60 } },
  tractor: { run: 1, cost: { bread: 60 } },
  barn:    { run: 1, cost: { bread: 60 } },
  drill:   { run: 1, cost: { bread: 50 } },
  cow1:    { run: 1, cost: { bread: 90 }, cow: true },
  field3:  { run: 1, cost: { bread: 120 }, field: true },
  cow2:    { run: 1, cost: { bread: 50, milk: 20 }, cow: true },
  field4:  { run: 1, cost: { bread: 150, milk: 85 }, field: true },
  rest:    { run: 2, cost: { bread: 50 } },
  manure:  { run: 2, cost: { bread: 50, milk: 25 } },
  sundays: { run: 2, cost: {} },
  hideFields: { run: 2, cost: {} },
  hideCows:   { run: 2, cost: {} },
  field5:  { run: 2, cost: { bread: 260, milk: 90 }, field: true },
  cow3:    { run: 1, cost: { bread: 180, milk: 120 }, cow: true, reach: true },
  field6:  { run: 2, cost: { bread: 520, milk: 230 }, field: true }
};
