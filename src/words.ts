/** How quantities read. Exact figures are earned by putting people to counting. */
import { BURNS, CREW_INFO, JOB_INFO, STOCK_NAMES, TUNING, WORK_INFO } from './content';
import { STOCKS, WORKS, type Amounts, type Crew, type State, type Stock, type Work } from './types';
import { builtCount, burning, cap, clarity, costKey, deal, flows, hireChoice, hiresNow, lacking, net, outgrown, shows, tideHeight, workCost } from './village';

const whole = (n: number): string => String(Math.floor(n + 1e-6));
export const lower = (stock: Stock): string => STOCK_NAMES[stock].toLowerCase();

export function list(parts: string[]): string {
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Always truthful and always in this order, so the game can be played before anyone counts. */
export function fullness(s: State, stock: Stock): string {
  const share = s.stock[stock] / cap(s, stock);
  if (s.stock[stock] < 1) return 'none';
  if (share < 0.2) return 'a little';
  if (share < 0.45) return 'some';
  if (share < 0.75) return 'plenty';
  return share < 1 ? 'nearly full' : 'full';
}

export const amount = (s: State, stock: Stock): string =>
  clarity(s) >= 1 ? `${whole(s.stock[stock])} / ${cap(s, stock)}` : fullness(s, stock);

export function rate(s: State, stock: Stock): string {
  const change = net(s, stock);
  return `${change < -0.005 ? '−' : '+'}${Math.abs(change).toFixed(1)}/s`;
}

export function forecast(s: State, stock: Stock): string {
  const change = net(s, stock);
  if (change > 0.02) {
    const left = cap(s, stock) - s.stock[stock];
    return left <= 0 ? 'full' : `full ${clock(left / change)}`;
  }
  if (change < -0.02) return s.stock[stock] <= 0 ? 'none left' : `out ${clock(s.stock[stock] / -change)}`;
  return 'steady';
}

const TIDE_WORDS = [
  [0.03, 'The water is a long way out'], [0.25, 'The water is over the rocks'], [0.5, 'The water is on the lower path'],
  [0.75, 'The water is on the upper path'], [0.87, 'The water is at the doors'], [0.95, 'The water is on the stairs']
] as const;

export function tideLine(s: State): string {
  const share = s.tide / tideHeight(s);
  if (clarity(s) < 3) return TIDE_WORDS.find(([upTo]) => share < upTo)?.[1] ?? 'The water is nearly at the lamp';
  const measured = `Tide ${Math.floor(share * 100)}%`;
  const lamp = burning(s);
  if (clarity(s) < 4 || lamp === 'banked') return measured;
  return `${measured}, ${clock((tideHeight(s) - s.tide) / BURNS[lamp].tide)} left like this`;
}

export const costWords = (cost: Amounts): string =>
  STOCKS.filter(k => cost[k] !== undefined).map(k => `${cost[k]} ${lower(k)}`).join(', ');

/** What stands between the player and a work, no more exactly than they have earned. */
export function workNeeds(s: State, work: Work): string {
  const short = lacking(s, work);
  const cost = workCost(s, work);
  const small = outgrown(s, work)[0];
  if (small) {
    const store = WORKS.find(w => WORK_INFO[w].holds === small);
    if (!store || !shows(s, WORK_INFO[store].panel)) return 'Needs a bigger store';
    return `Needs ${builtCount(s, store) > 0 ? 'another' : 'a'} ${WORK_INFO[store].name.toLowerCase()}`;
  }
  if (!s.knownCosts.includes(costKey(s, work))) return `Needs ${short.map(lower).join(', ')}`;
  if (short.length > 0 && clarity(s) >= 4) {
    const f = flows(s);
    const wait = Math.max(...short.map(k => ((cost[k] ?? 0) - s.stock[k]) / Math.max(0, f[k].made - f[k].used)));
    return `${costWords(cost)}, ${Number.isFinite(wait) ? clock(wait) : 'never'}`;
  }
  return costWords(cost);
}

const roughly = (share: number): string => (share < 0.3 ? 'a little' : share < 0.7 ? 'a good deal of' : 'a whole store of');

export function dealLine(s: State, crew: Crew): string {
  const { gives, wants } = CREW_INFO[crew];
  const { give, take, ready } = deal(s, crew);
  if (!ready) return `Wants more ${lower(wants)} than there is${clarity(s) >= 1 ? ` (${take})` : ''}`;
  if (clarity(s) < 1) return `${roughly(give / cap(s, gives))} ${lower(gives)} for ${roughly(take / cap(s, wants))} ${lower(wants)}`.replace(/^a/, 'A');
  const space = cap(s, gives) - s.stock[gives];
  return `${whole(give)} ${lower(gives)} for ${whole(take)} ${lower(wants)}${give > space + 1 ? `. There is room for ${whole(space)}` : ''}`;
}

export function hireLine(s: State, crew: Crew): string | null {
  const job = hiresNow(s, crew);
  if (!job) return null;
  if (!s.knownHirers.includes(crew)) return 'She pays well. She looks short of hands';
  const leaver = hireChoice(s, job);
  return leaver ? `She will leave with ${leaver.kept?.name ?? (leaver.job === job ? `a ${JOB_INFO[job].one}` : 'someone')}` : null;
}

/** What the counters can tell so far, and what one more would add. */
export function countLine(s: State, counters: number): string {
  const adds = ['exactly what is in store', 'how fast it changes', 'the height of the tide', 'how long things will take'];
  const known = clarity(s);
  const reach = Math.min(TUNING.countMax, counters);
  if (known < reach) return `Working out ${adds[known]}`;
  if (known >= TUNING.countMax) return 'Everything that can be counted is counted';
  return known === 0 ? `One person can tell ${adds[0]}` : `One more could tell ${adds[known]}`;
}
