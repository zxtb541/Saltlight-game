/** What exists in the game and what it is worth. All tuning lives here. */
import { CREWS, type Amounts, type Burn, type Crew, type Job, type Panel, type Rule, type State, type Stock, type Work } from './types';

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
  handSeconds: 1,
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
  carefulBonus: 0.5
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
  longhouse: { name: 'Long house',  does: 'Room for eight more',      cost: { timber: 150, food: 100, oil: 50 }, seconds: 20, panel: 'longhouse', room: 8 }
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
  petrel:    { name: 'Petrel',    night: 4, gives: 'food',   pays: 0.6,  wants: 'timber', asks: 0.2,  hires: null },
  gannet:    { name: 'Gannet',    night: 4, gives: 'timber', pays: 0.6,  wants: 'food',   asks: 0.2,  hires: null },
  marigold:  { name: 'Marigold',  night: 4, gives: 'oil',    pays: 0.65, wants: 'food',   asks: 0.2,  hires: null },
  sovereign: { name: 'Sovereign', night: 4, gives: 'oil',    pays: 1, wants: 'timber', asks: 0.1, hires: 'presser' },
  albion:    { name: 'Albion',    night: 5, gives: 'timber', pays: 1, wants: 'oil',    asks: 0.1, hires: 'gatherer' }
};

export const RULE_INFO: Record<Rule, { name: string; gain: string; cost: string }> = {
  count:   { name: 'Count first, then burn.',      gain: 'Oil burns 30% slower while someone is counting', cost: 'The lamp stays low when nobody is' },
  careful: { name: 'I owe light to the careful.',  gain: 'Crews in good standing pay half as much again',            cost: 'Every other crew stops calling' }
};

const working = (s: State, job: Job): number => s.people.filter(p => p.job === job).length;
const built = (s: State, work: Work): number => s.built.filter(w => w === work).length;
const STORES = ['casks', 'yard', 'larder'] as const;
const IMPROVEMENTS = ['press', 'sledge', 'nets'] as const;

/** When each part of the game comes into view. It then stays for good. */
export const PANEL_INFO: Record<Panel, { night: number; when: (s: State) => boolean; says: string | null }> = {
  lamp:         { night: 1, when: s => s.stock.oil >= 4, says: null },
  people:       { night: 1, when: s => s.people.length >= 1, says: null },
  timber:       { night: 1, when: s => s.tonight.litSeconds >= 16, says: 'There is driftwood all along the shore.' },
  works:        { night: 1, when: s => s.stock.timber >= 5, says: 'There is enough driftwood to think about a hut.' },
  bright:       { night: 1, when: s => s.people.length >= 3, says: 'The lamp can burn brighter than this.' },
  blazing:      { night: 1, when: s => s.people.length >= 5, says: 'The lamp can be opened all the way.' },
  improvements: { night: 2, when: s => s.tonight.litSeconds >= 12, says: 'The work here could be done better.' },
  food:         { night: 3, when: () => true, says: 'People here need to eat.' },
  stores:       { night: 3, when: s => s.tonight.litSeconds >= 25, says: 'What does not fit in a store is lost. The stores could be bigger.' },
  counters:     { night: 3, when: s => s.tonight.litSeconds >= 55, says: 'Nobody knows exactly how much there is. Someone could count it.' },
  jetty:        { night: 4, when: () => true, says: 'Ships pass out there. They have nowhere to land.' },
  ships:        { night: 4, when: s => built(s, 'jetty') >= 1, says: 'Ships will come in now, if the lamp is bright enough.' },
  longhouse:    { night: 5, when: () => true, says: null },
  lampList:     { night: 5, when: s => s.metCrews.length >= 3 && s.tonight.ships >= 1, says: 'The lamp can answer some crews and not others.' },
  rules:        { night: 5, when: s => s.tonight.litSeconds >= 20, says: 'It would help to have a few rules.' }
};

/** What a first is about, so the tide screen can hint at what is still out there. */
export type FirstKind = 'light' | 'people' | 'works' | 'stores' | 'sea' | 'rules';

/** Things that leave one salt behind the first time they happen by lamplight. */
export const FIRSTS: { id: string; night: number; kind: FirstKind; says: string; when: (s: State) => boolean }[] = [
  { id: 'lit',       night: 1, kind: 'light',  says: 'The lamp was lit',                  when: () => true },
  { id: 'person',    night: 1, kind: 'people', says: 'Someone came to the light',         when: s => s.people.length >= 1 },
  { id: 'hut',       night: 1, kind: 'works',  says: 'A hut was built',                   when: s => built(s, 'hut') >= 1 },
  { id: 'bright',    night: 1, kind: 'light',  says: 'The lamp burned bright',            when: s => s.lamp === 'bright' },
  { id: 'five',      night: 1, kind: 'people', says: 'Five people were here at once',     when: s => s.people.length >= 5 },
  { id: 'blazing',   night: 1, kind: 'light',  says: 'The lamp was opened all the way',   when: s => s.lamp === 'blazing' },
  { id: 'nine',      night: 1, kind: 'people', says: 'Nine people were here at once',     when: s => s.people.length >= 9 },
  { id: 'press',     night: 2, kind: 'works',  says: 'A press-house was built',           when: s => built(s, 'press') >= 1 },
  { id: 'sledge',    night: 2, kind: 'works',  says: 'A sledge road was laid',            when: s => built(s, 'sledge') >= 1 },
  { id: 'thirteen',  night: 2, kind: 'people', says: 'Thirteen people were here at once', when: s => s.people.length >= 13 },
  { id: 'fish',      night: 3, kind: 'works',  says: 'Someone went fishing',              when: s => working(s, 'fisher') >= 1 },
  { id: 'nets',      night: 3, kind: 'works',  says: 'A net loft was built',              when: s => built(s, 'nets') >= 1 },
  { id: 'store',     night: 3, kind: 'stores', says: 'A store was made bigger',           when: s => STORES.some(w => built(s, w) >= 1) },
  { id: 'counted',   night: 3, kind: 'stores', says: 'The stores were counted',           when: s => s.count >= 1 },
  { id: 'allStores', night: 3, kind: 'stores', says: 'Every store was made bigger',       when: s => STORES.every(w => built(s, w) >= 1) },
  { id: 'twice',     night: 3, kind: 'works',  says: 'The same work was improved twice',  when: s => IMPROVEMENTS.some(w => built(s, w) >= 2) },
  { id: 'eighteen',  night: 3, kind: 'people', says: 'Eighteen people were here at once', when: s => s.people.length >= 18 },
  { id: 'measured',  night: 3, kind: 'stores', says: 'The tide was measured',             when: s => s.count >= 3 },
  { id: 'jetty',     night: 4, kind: 'works',  says: 'A jetty was built',                 when: s => built(s, 'jetty') >= 1 },
  { id: 'ship',      night: 4, kind: 'sea',    says: 'A ship came in',                    when: s => s.metCrews.length >= 1 },
  { id: 'crews',     night: 4, kind: 'sea',    says: 'Four different crews came in',      when: s => s.metCrews.length >= 4 },
  { id: 'allTwice',  night: 4, kind: 'works',  says: 'Every kind of work was improved twice', when: s => IMPROVEMENTS.every(w => built(s, w) >= 2) },
  { id: 'twentyfour', night: 4, kind: 'people', says: 'Twenty-four people were here at once', when: s => s.people.length >= 24 },
  { id: 'rule',      night: 5, kind: 'rules',  says: 'A rule was kept',                   when: s => s.rules.length >= 1 },
  { id: 'longhouse', night: 5, kind: 'works',  says: 'A long house was built',            when: s => built(s, 'longhouse') >= 1 },
  { id: 'albion',    night: 5, kind: 'sea',    says: 'Every crew has been in',            when: s => s.metCrews.length >= CREWS.length },
  { id: 'thirty',    night: 5, kind: 'people', says: 'Thirty people were here at once',   when: s => s.people.length >= 30 }
];

export const NAMES = ['Mara', 'Tobit', 'Ines', 'Fenn', 'Oona', 'Joss', 'Edda', 'Corin', 'Wren', 'Hale', 'Brisa', 'Osk'];
