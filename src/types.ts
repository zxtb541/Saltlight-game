/** Every data shape in the game. Defined here once and imported everywhere else. */

export const STOCKS = ['oil', 'timber', 'food'] as const;
export type Stock = (typeof STOCKS)[number];
export type Amounts = Partial<Record<Stock, number>>;

export const JOBS = ['presser', 'gatherer', 'fisher', 'counter'] as const;
export type Job = (typeof JOBS)[number];

export const LAMPS = ['banked', 'low', 'bright', 'blazing'] as const;
export type Lamp = (typeof LAMPS)[number];
export type Burn = Exclude<Lamp, 'banked'>;

export const WORKS = ['hut', 'press', 'sledge', 'nets', 'casks', 'yard', 'larder', 'jetty', 'longhouse'] as const;
export type Work = (typeof WORKS)[number];

export const CREWS = ['petrel', 'gannet', 'marigold', 'sovereign', 'albion'] as const;
export type Crew = (typeof CREWS)[number];
export const ORDERS = ['ask', 'burn', 'leave'] as const;
export type Order = (typeof ORDERS)[number];

export const RULES = ['count', 'careful'] as const;
export type Rule = (typeof RULES)[number];

/** Parts of the game that stay out of sight until their moment. */
export const PANELS = [
  'lamp', 'people', 'timber', 'works', 'bright', 'blazing', 'improvements',
  'food', 'stores', 'counters', 'jetty', 'ships', 'longhouse', 'lampList', 'rules'
] as const;
export type Panel = (typeof PANELS)[number];

export interface Person {
  id: number;
  job: Job | null;
  /** Set when salt has kept this person: their name, and the job they are twice as good at. */
  kept: { name: string; skill: Job } | null;
}

export interface Ship {
  crew: Crew;
  /** Lit seconds left before she gives up and passes. */
  patience: number;
  /** Bright seconds she has had so far. */
  guided: number;
  /** The player has said to burn for her, so the lamp is at least bright until she is in. */
  answered: boolean;
}

export interface NightRecord {
  night: number;
  litSeconds: number;
  seconds: number;
  mostPeople: number;
  works: number;
  /** Stock put into works, all kinds together. */
  spent: number;
  salt: number;
  ships: number;
  hired: number;
  /** Person-seconds spent in each job. */
  split: Record<Job, number>;
}

export interface State {
  version: 1;
  seed: number;
  phase: 'night' | 'tide';
  night: number;
  tide: number;
  lamp: Lamp;
  /** The last level the lamp was lit at, so one tap brings it back. */
  lastBurn: Burn;
  stock: Record<Stock, number>;
  people: Person[];
  nextId: number;
  /** Progress towards the next arrival, 0 to 1. */
  arrival: number;
  /** Seconds until the keeper's own hands are free again. */
  hands: number;
  /** Works finished tonight, in order. The first half is repeated tomorrow by habit. */
  built: Work[];
  site: { work: Work; progress: number } | null;
  next: Work | null;
  habits: Work[];
  habitClock: number;
  /** How far the counters have got, 0 to 4. */
  count: number;
  ship: Ship | null;
  shipClock: number;
  callers: Crew[];
  orders: Record<Crew, Order>;
  /** Crews that were brought in the last time they called. */
  standing: Record<Crew, boolean>;
  metCrews: Crew[];
  knownHirers: Crew[];
  rules: Rule[];
  salt: number;
  firsts: string[];
  firstsTonight: string[];
  panels: Panel[];
  /** Requirements that have been reached at least once, as `work:number`. */
  knownCosts: string[];
  log: string[];
  tonight: NightRecord;
  history: NightRecord[];
}

/** Moments the interface answers with sound, haptics or colour. */
export type Cue =
  | 'hand' | 'tap' | 'arrive' | 'built' | 'first' | 'reveal' | 'habit' | 'lamp' | 'out'
  | 'ship' | 'trade' | 'hired' | 'passed' | 'keep' | 'tide' | 'count' | 'full';

export interface Game {
  state: State;
  /** Cues since the interface last looked. */
  cues: Cue[];
}
