/** How quantities read. They stay vague until there is a reason to count. */
import { STOCK_NAMES } from './content';
import { cost, count, exact, hayMade, hayPerField, hayWanted, short, spareShare, takenShare, yieldOf } from './farm';
import { STOCKS, type Field, type Project, type State, type Stock } from './types';

export const whole = (n: number): string => Math.floor(n + 1e-6).toLocaleString('en-US');
const lower = (k: Stock): string => STOCK_NAMES[k].toLowerCase();

export function list(parts: string[]): string {
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

const VAGUE = [[1, 'none'], [10, 'a little'], [25, 'some'], [60, 'plenty']] as const;
export const amount = (s: State, k: Stock): string =>
  exact(s) ? whole(s.stock[k]) : (VAGUE.find(([below]) => s.stock[k] < below)?.[1] ?? 'more than enough');

export const rate = (n: number): string => (Math.abs(n) < 0.05 ? '' : `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}/s`);

export function needs(s: State, p: Project): string {
  const c = cost(s, p);
  const wanted = STOCKS.filter(k => c[k] !== undefined);
  if (exact(s)) return wanted.map(k => `${c[k]} ${lower(k)}`).join(', ');
  const missing = short(s, p);
  return missing.length > 0 ? `Needs more ${list(missing.map(lower))}` : '';
}

const inTen = (share: number): string => (share * 10).toFixed(1).replace(/\.0$/, '');
const cowsSay = (n: number): string => (n === 1 ? 'One cow eats' : `${n === 2 ? 'Two' : 'Three'} cows eat`);
/** What the herd costs, counted in fields. */
export const herdLine = (s: State): string => `${cowsSay(s.cows)} what ${inTen(hayWanted(s) / hayPerField(s) / 10)} fields of hay can grow.`;
export function hayLine(s: State): string {
  if (count(s, 'hay') === 0) return s.stock.hay > 0 ? 'Living off what is in the loft' : 'No hay, so no milk';
  return hayWanted(s) > hayMade(s) + 0.01 ? 'They would eat more and give more' : 'Enough, and some to spare';
}
/** Sets what he takes beside what the farm can part with, which is the whole problem. */
export const balance = (s: State): string =>
  `He takes ${inTen(takenShare(s))} of every 10 you bring in. You can spare ${inTen(spareShare(s))} and still plant again.`;

export function fieldLine(s: State, f: Field): string {
  if (f.uncounted) return '';
  if (f.crop === 'rest') return '';
  if (f.crop === 'hay') return s.stock.hay < 5 && hayWanted(s) > hayMade(s) + 0.01 ? 'Not enough' : 'For the cows';
  return exact(s) ? `${yieldOf(s).toFixed(2)} for 1` : '';
}
