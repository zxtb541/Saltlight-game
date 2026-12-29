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
  /** Everything on the farm runs faster the second time through. */
  pace: { 1: 1, 2: 1.7 } satisfies Record<Run, number>,
  handSeconds: 1.3,
  yieldTired: 1.3,
  yieldRested: 1.6,
  yieldManure: 0.25,
  yieldDry: -0.35,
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
  /** How long he sits at an unpayable bill before the run stops there. */
  stuckSeconds: 40,
  /** He leaves them alone for at least this long. */
  quietSeconds: 60,
  /** How long the good spell lasts before a dry summer. */
  drySeconds: 150,
  /** The last bill of a run comes after this long, even if there is little to count. */
  seasonSeconds: 360,
  asideSeconds: 75,
  /** Each line stays on top for this long, plus a little for every letter. */
  readSeconds: 1.5,
  readPerLetter: 0.045
} as const;

export const STOCK_NAMES: Record<Stock, string> = { grain: 'Grain', flour: 'Flour', bread: 'Bread', hay: 'Hay', milk: 'Milk' };
export const CROP_NAMES: Record<Crop, string> = { wheat: 'Wheat', hay: 'Hay', rest: 'Resting' };

export interface ProjectInfo { run: Run; cost: Amounts; field?: true; cow?: true }
export const PROJECT_INFO: Record<Project, ProjectInfo> = {
  grind:   { run: 1, cost: { grain: 10 } },
  field2:  { run: 1, cost: { bread: 20 }, field: true },
  mill:    { run: 1, cost: { bread: 60 } },
  tractor: { run: 1, cost: { bread: 60 } },
  barn:    { run: 1, cost: { bread: 60 } },
  drill:   { run: 1, cost: { bread: 50 } },
  cow1:    { run: 1, cost: { bread: 90 }, cow: true },
  field3:  { run: 1, cost: { bread: 120 }, field: true },
  cow2:    { run: 1, cost: { bread: 60, milk: 30 }, cow: true },
  field4:  { run: 1, cost: { bread: 180, milk: 200 }, field: true },
  rest:    { run: 2, cost: { bread: 60 } },
  manure:  { run: 2, cost: { bread: 50, milk: 25 } },
  sundays: { run: 2, cost: {} },
  field5:  { run: 2, cost: { bread: 240, milk: 140 }, field: true },
  cow3:    { run: 2, cost: { bread: 80, milk: 50 }, cow: true },
  field6:  { run: 2, cost: { bread: 580, milk: 460 }, field: true }
};

export interface VisitInfo {
  /** He comes once this much grain has been brought in. */
  after: number;
  /** The part of it he asks for. */
  share: number;
  /** A dry summer sets in while this visit is on its way. */
  dry?: true;
  /** He keeps his book open and wants his share of every harvest, so there is no end to it. Other bills are fixed when he comes. */
  open?: true;
  /** There is no way round this one. The run stops here. */
  wall?: true;
}
export const VISITS: Record<Run, VisitInfo[]> = {
  1: [{ after: 400, share: 0.1 }, { after: 450, share: 0.2 }, { after: 700, share: 0.3 }, { after: 1250, share: 0.5, open: true, wall: true }],
  2: [{ after: 400, share: 0.3 }, { after: 800, share: 0.5, open: true }, { after: 2700, share: 0.5, dry: true, open: true, wall: true }]
};
