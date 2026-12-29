/** Stocks, people and works: the page the player spends the night on. */
import { HAND_WORK, JOB_INFO, TUNING, WORK_INFO } from '../content';
import { chooseWork, moveOne } from '../engine';
import { WORKS, type Job, type Person, type State, type Stock, type Work } from '../types';
import { builtCount, cap, clarity, hungry, idle, isSkilled, lacking, net, openWorks, room, shows, strength, working } from '../village';
import { amount, countLine, forecast, rate, workNeeds } from '../words';
import { attr, button, fill, flag, h, pulse, show, text, type Do, type View } from './dom';

type Want = (stock: Stock, held: boolean) => void;

/** A dot for each person on a job. The kept ones glow. */
function pips(): { el: HTMLElement; update: (crew: Person[]) => void } {
  const el = h('span', 'pips');
  let drawn = '';
  return {
    el,
    update(crew) {
      const marks = crew.map(p => (isSkilled(p) ? 'k' : '-')).sort().reverse().join('');
      if (marks === drawn) return;
      drawn = marks;
      el.replaceChildren(...[...marks].map(m => h('i', m === 'k' ? 'pip kept' : 'pip')));
    }
  };
}

/** Takes someone off a job or puts someone on it. */
function steppers(job: Job, act: Do): View {
  const count = h('b', 'count');
  const less = button('step', () => act(g => moveOne(g, job, -1)), '−');
  const more = button('step more', () => act(g => moveOne(g, job, 1)), '+');
  less.ariaLabel = `One fewer: ${JOB_INFO[job].name}`;
  more.ariaLabel = `One more: ${JOB_INFO[job].name}`;
  const el = h('div', 'steppers', less, count, more);
  return {
    el,
    update(s) {
      show(el, shows(s, JOB_INFO[job].panel));
      const n = working(s, job).length;
      text(count, String(n));
      less.disabled = n === 0;
      more.disabled = idle(s).length === 0;
    }
  };
}

/** One stock: the button works it by hand, and shows how much there is and who else is on it. Holding keeps going. */
function stockRow(job: Job, stock: Stock, act: Do, want: Want): View {
  const busy = h('i', 'fill');
  const value = h('b', 'value');
  const dots = pips();
  const change = h('span', 'note');
  const names = h('span', 'note names');
  const level = h('i', 'level-bar');
  const hand = h('button', 'hand', busy, h('span', 'line', h('span', 'name', HAND_WORK[stock].name), value), h('span', 'line', dots.el, change), names, level);
  hand.type = 'button';
  hand.addEventListener('pointerdown', () => want(stock, true));
  for (const end of ['pointerup', 'pointercancel', 'pointerleave'] as const) hand.addEventListener(end, () => want(stock, false));
  hand.addEventListener('click', e => { if (e.detail === 0) { want(stock, true); want(stock, false); } });
  hand.addEventListener('contextmenu', e => e.preventDefault());
  const steps = steppers(job, act);
  const el = h('div', 'row', hand, steps.el);
  let wasFull = false;
  return {
    el,
    update(s) {
      const { panel } = HAND_WORK[stock];
      show(el, panel === null || shows(s, panel));
      const known = clarity(s);
      const crew = working(s, job);
      fill(busy, s.hands / TUNING.handSeconds);
      text(value, amount(s, stock));
      const isFull = s.stock[stock] >= cap(s, stock);
      if (isFull && !wasFull) pulse(hand, 'filled');
      wasFull = isFull;
      flag(value, 'warm', isFull);
      flag(value, 'none', s.stock[stock] < 1);
      dots.update(crew);
      text(change, known >= 4 ? `${rate(s, stock)}, ${forecast(s, stock)}` : known >= 2 ? rate(s, stock) : '');
      flag(change, 'bad', known >= 2 && net(s, stock) < -0.005);
      text(names, crew.filter(isSkilled).map(p => p.kept?.name).join(', '));
      show(level, known >= 1);
      fill(level, s.stock[stock] / cap(s, stock));
      steps.update(s);
    }
  };
}

function countingRow(act: Do): View {
  const dots = pips();
  const note = h('span', 'note');
  const steps = steppers('counter', act);
  const el = h('div', 'row', h('div', 'counting', h('span', 'line', h('span', 'name', JOB_INFO.counter.name), dots.el), note), steps.el);
  return {
    el,
    update(s) {
      show(el, shows(s, JOB_INFO.counter.panel));
      dots.update(working(s, 'counter'));
      text(note, countLine(s, strength(s, 'counter')));
      steps.update(s);
    }
  };
}

export function people(act: Do, want: Want): View {
  const title = h('h2', '');
  const status = h('span', 'status');
  const head = h('div', 'head', title, status);
  const rows = [
    stockRow('presser', 'oil', act, want), stockRow('gatherer', 'timber', act, want),
    stockRow('fisher', 'food', act, want), countingRow(act)
  ];
  const el = h('section', 'people', head, ...rows.map(r => r.el));
  return {
    el,
    update(s) {
      show(head, shows(s, 'people'));
      const waiting = idle(s).length;
      const space = room(s) - s.people.length;
      text(title, `People ${s.people.length}`);
      text(status, hungry(s) ? 'Hungry, so the work is slow'
        : waiting > 0 ? `${waiting} waiting for a job`
        : space <= 0 ? 'No room for more' : `Room for ${space} more`);
      flag(status, 'bad', hungry(s));
      flag(status, 'warm', !hungry(s) && waiting > 0);
      flag(el, 'waiting', waiting > 0);
      for (const row of rows) row.update(s);
    }
  };
}

function workCard(work: Work, act: Do): View {
  const name = h('div', 'name');
  const needs = h('div', 'needs');
  const bar = h('i', 'fill');
  const el = button('work', () => act(g => chooseWork(g, work)), bar, name, h('div', 'does', WORK_INFO[work].does), needs);
  return {
    el,
    update(s: State) {
      show(el, openWorks(s).includes(work) || s.site?.work === work);
      if (el.hidden) return;
      const n = builtCount(s, work);
      const next = s.next === work;
      const building = s.site?.work === work;
      text(name, (next ? 'Next: ' : '') + (n > 0 && WORK_INFO[work].grows !== undefined ? `${WORK_INFO[work].name} ×${n}` : WORK_INFO[work].name));
      text(needs, building && !next ? (s.lamp === 'banked' ? 'Waiting for light' : 'Being built') : workNeeds(s, work));
      fill(bar, building ? (s.site?.progress ?? 0) : 0);
      flag(el, 'next', next);
      flag(el, 'building', building);
      flag(el, 'ready', !next && lacking(s, work).length === 0);
      attr(el, 'aria-pressed', String(next));
    }
  };
}

export function works(act: Do): View {
  const status = h('span', 'status');
  const cards = WORKS.map(work => workCard(work, act));
  const el = h('section', 'works', h('div', 'head', h('h2', '', 'Works'), status), h('div', 'grid', ...cards.map(c => c.el)));
  return {
    el,
    update(s) {
      show(el, shows(s, 'works'));
      text(status, s.habits.length > 0 ? 'Doing what was done last night'
        : s.site ? (s.lamp === 'banked' ? 'Nobody builds in the dark' : `Building: ${WORK_INFO[s.site.work].name.toLowerCase()}`)
        : 'One at a time, by lamplight');
      flag(status, 'warm', s.site !== null && s.lamp === 'banked');
      for (const card of cards) card.update(s);
    }
  };
}
