/** Every data shape in the game. */
export const CROPS = ['wheat', 'hay', 'rest'] as const;
export type Crop = (typeof CROPS)[number];

export const STOCKS = ['grain', 'flour', 'bread', 'hay', 'milk'] as const;
export type Stock = (typeof STOCKS)[number];
export type Amounts = Partial<Record<Stock, number>>;

export const PROJECTS = [
  'hideFields', 'hideCows', 'grind', 'field2', 'mill', 'tractor', 'barn', 'drill', 'cow1', 'field3', 'cow2', 'field4',
  'rest', 'manure', 'sundays', 'field5', 'cow3', 'field6'
] as const;
export type Project = (typeof PROJECTS)[number];

/** What is growing in one plot, from 0 (just sown) up to 1 (ripe). Ripe crops wait until they are cut. */
export interface Growing { crop: Exclude<Crop, 'rest'>; at: number }
export interface Field {
  /** What each plot is planted with next. Wheat already in the ground is left to ripen. */
  crop: Crop;
  plots: (Growing | null)[];
}

/** `stuck` offers the restart. `end` is where this build stops. */
export type Phase = 'play' | 'stuck' | 'end';
export type Run = 1 | 2;

export interface State {
  version: 5;
  run: Run;
  phase: Phase;
  time: number;
  stock: Record<Stock, number>;
  fields: Field[];
  cows: number;
  /** How rested the wheat land is, 0 to 1. */
  strength: number;
  /** Seconds until more can be ground by hand. */
  busy: number;
  /** How far the tractor is towards its next pass, 0 to 1. */
  tractor: number;
  sown: number;
  /** Offered so far. An offer never goes away. */
  offered: Project[];
  done: Project[];
  /** The collector has been, and his cut is in every price since. */
  met: boolean;
  /** He has taken something to make up what the farm owed. The run stops there. */
  taken: boolean;
  /** Seconds since the last thing was taken on. */
  season: number;
  /** Things said once, so they are not said again. */
  said: string[];
  /** Newest first. */
  log: string[];
  /** Lines waiting until the one before has been up long enough to read. */
  unsaid: string[];
  /** Seconds before the next line. */
  hush: number;
}

export type Cue = 'hand' | 'tap' | 'plant' | 'reap' | 'pass' | 'reveal' | 'built' | 'animal' | 'visit' | 'relief' | 'stuck' | 'again';
export interface Game { state: State; cues: Cue[] }

/** Everything the player reads that belongs to the story. The public copy is plain; see vite.config.ts. */
export interface ProjectWords {
  label: string;
  /** Said when it comes to mind, and when it is done. */
  thought: string;
  after: string;
}
export interface Lines {
  title: string;
  opening: Record<Run, string>;
  grind: Record<Run, string>;
  firstHarvest: Record<Run, string>;
  projects: Record<Run, Record<Project, ProjectWords>>;
  /** Said now and then, in order, once each. */
  asides: Record<Run, string[]>;
  /** His first visit, then what is said as his cut grows, by how many things are in his book. */
  met: Record<Run, string>;
  book: Record<Run, Partial<Record<number, string>>>;
  /** What he takes in the end, in the order it is said. */
  taken: Record<Run, string[]>;
  again: string;
  end: { heading: string; body: string };
}
