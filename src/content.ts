/** What exists in the game and what it is worth. All tuning lives here. */
import type { Amounts, Burn, Crew, Job, Panel, Rule, Stock, Work } from './types';

export const LAST_NIGHT = 5;

export const TUNING = {
  /** Lit seconds at a low burn before the tide reaches the lamp, night by night. Later nights hold more, so they last longer. */
  tideHeights: [270, 370, 470, 540, 620],
  /** Lit seconds at a low burn for one person to find their way here. */
  arrivalSeconds: 42,
  /** Someone is already on the way when the night begins. */
  arrivalHead: 0.7,
  darkPace: 0.5,
  hungryPace: 0.6,
  handSeconds: 1.3,
  handYield: 1,
  eats: 0.07,
  baseRoom: 2,
  baseCap: 60,
  storeCap: 60,
  startOil: 12,
  startFood: 12,
  skill: 2,
  countSeconds: 8,
  countMax: 4,
  keepCost: 3,
  habitSeconds: 0.7,
  habitShare: 0.5,
  shipEvery: 26,
  shipFirst: 12,
  shipPatience: 26,
  shipLight: 5,
  hireNight: 5,
  countSaving: 0.3,
  carefulBonus: 0.25
} as const;

export const BURNS: Record<Burn, { name: string; oil: number; tide: number; draw: number; guide: number; note: string }> = {
  low:     { name: 'Low',     oil: 0.35, tide: 1,   draw: 1,   guide: 0, note: 'Few people find their way here. The water comes slowly.' },
  bright:  { name: 'Bright',  oil: 1.1,  tide: 1.7, draw: 2.5, guide: 1, note: 'More people come. So does the water.' },
  blazing: { name: 'Blazing', oil: 3.2,  tide: 2.8, draw: 5.2, guide: 2, note: 'People come quickly. The water comes faster still.' }
};

export const STOCK_NAMES: Record<Stock, string> = { oil: 'Oil', timber: 'Driftwood', food: 'Food' };

interface JobInfo { name: string; one: string; makes: { stock: Stock; rate: number } | null; panel: Panel }
export const JOB_INFO: Record<Job, JobInfo> = {
  presser:  { name: 'Pressing oil',  one: 'presser',  makes: { stock: 'oil', rate: 0.25 },    panel: 'people' },
  gatherer: { name: 'Gathering',     one: 'gatherer', makes: { stock: 'timber', rate: 0.25 }, panel: 'timber' },
  fisher:   { name: 'Fishing',       one: 'fisher',   makes: { stock: 'food', rate: 0.3 },   panel: 'food' },
  counter:  { name: 'Counting',      one: 'counter',  makes: null,                           panel: 'counters' }
};

/** What the keeper can do with their own hands. */
export const HAND_WORK: Record<Stock, { name: string; panel: Panel | null }> = {
  oil:    { name: 'Press oil', panel: null },
  timber: { name: 'Gather', panel: 'timber' },
  food:   { name: 'Fish', panel: 'food' }
};

interface WorkInfo {
  name: string;
  does: string;
  cost: Amounts;
  /** Each one after the first costs this much more. Absent: it is built once a night. */
  grows?: number;
  seconds: number;
  panel: Panel;
  room?: number;
  holds?: Stock;
  speeds?: Stock;
}
/** Each press-house, sledge road or net loft adds this much to the pace of its work. */
export const SPEED_UP = 0.5;
export const WORK_INFO: Record<Work, WorkInfo> = {
  hut:       { name: 'Hut',         does: 'Room for two more',        cost: { timber: 12 },            grows: 1.2, seconds: 7,  panel: 'works', room: 2 },
  press:     { name: 'Press-house', does: 'Faster pressing',            cost: { timber: 55 },            grows: 2, seconds: 12, panel: 'improvements', speeds: 'oil' },
  sledge:    { name: 'Sledge road', does: 'Faster gathering',        cost: { oil: 55, timber: 15 },   grows: 2, seconds: 12, panel: 'improvements', speeds: 'timber' },
  nets:      { name: 'Net loft',    does: 'Faster fishing',              cost: { food: 50, timber: 20 },  grows: 2, seconds: 12, panel: 'stores', speeds: 'food' },
  casks:     { name: 'Cask cellar', does: 'Holds more oil',                  cost: { timber: 50 },            grows: 1.5, seconds: 9, panel: 'stores', holds: 'oil' },
  yard:      { name: 'Timber yard', does: 'Holds more driftwood',            cost: { timber: 45, oil: 30 },            grows: 1.5, seconds: 9, panel: 'stores', holds: 'timber' },
  larder:    { name: 'Larder',      does: 'Holds more food',                 cost: { food: 45, timber: 25 },            grows: 1.5, seconds: 9, panel: 'stores', holds: 'food' },
  jetty:     { name: 'Jetty',       does: 'Ships can land',     cost: { timber: 60 },            seconds: 10, panel: 'jetty' },
  longhouse: { name: 'Long house',  does: 'Room for eight more',      cost: { timber: 160, food: 110, oil: 100 }, seconds: 20, panel: 'longhouse', room: 8 }
};

interface CrewInfo {
  name: string;
  night: number;
  gives: Stock;
  /** Share of your store for that stock. */
  pays: number;
  wants: Stock;
  asks: number;
  /** From the fifth night she leaves with someone who does this job. */
  hires: Job | null;
}
export const CREW_INFO: Record<Crew, CrewInfo> = {
  petrel:    { name: 'Petrel',    night: 4, gives: 'food',   pays: 0.6,  wants: 'timber', asks: 0.1,  hires: null },
  gannet:    { name: 'Gannet',    night: 4, gives: 'timber', pays: 0.6,  wants: 'food',   asks: 0.1,  hires: null },
  marigold:  { name: 'Marigold',  night: 4, gives: 'oil',    pays: 0.6, wants: 'food',   asks: 0.1,  hires: null },
  sovereign: { name: 'Sovereign', night: 4, gives: 'oil',    pays: 0.8, wants: 'timber', asks: 0.1, hires: 'presser' },
  albion:    { name: 'Albion',    night: 5, gives: 'timber', pays: 0.8, wants: 'oil',    asks: 0.1, hires: 'gatherer' }
};

export const RULE_INFO: Record<Rule, { name: string; gain: string; cost: string }> = {
  count:   { name: 'Count first, then burn.',      gain: 'Oil burns 30% slower while someone is counting', cost: 'The lamp stays low when nobody is' },
  careful: { name: 'I owe light to the careful.',  gain: 'Crews in good standing pay a quarter more',            cost: 'Every other crew stops calling' }
};

export const NAMES = ['Mara', 'Tobit', 'Ines', 'Fenn', 'Oona', 'Joss', 'Edda', 'Corin', 'Wren', 'Hale', 'Brisa', 'Osk'];
