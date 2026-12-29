/** Puts the screen together: the picture, what he says, the farm, and the hand work under the thumb. */
import { LINES } from '#lines';
import { TUNING } from '../content';
import { startAgain, type HandWork } from '../engine';
import { has, waiting } from '../farm';
import type { Prefs } from '../save';
import type { Cue, State } from '../types';
import { attr, button, fill, flag, h, pulse, show, text, wipeButton, type Do } from './dom';
import { fields, stores, thoughts, visitor } from './farm';
import { scene } from './scene';

export interface Actions {
  act: Do;
  want: (work: HandWork, held: boolean) => void;
  wipe: () => void;
  prefs: Prefs;
  setPref: (key: keyof Prefs, on: boolean) => void;
}
export interface App { update(s: State): void; react(cues: Cue[]): void }

function handButton(work: HandWork, want: Actions['want']): { el: HTMLButtonElement; label: HTMLElement; bar: HTMLElement } {
  const label = h('span', '');
  const bar = h('div', 'fill');
  const el = h('button', 'hand', bar, label);
  el.type = 'button';
  el.addEventListener('pointerdown', e => { if (e.button === 0) want(work, true); });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(end, () => want(work, false));
  // A click with no pointer behind it comes from a keyboard or a screen reader.
  el.addEventListener('click', e => { if (e.detail === 0) { want(work, true); want(work, false); } });
  el.addEventListener('contextmenu', e => e.preventDefault());
  return { el, label, bar };
}

function settings(a: Actions): { el: HTMLElement; toggle: () => void } {
  const switches = ([['sound', 'Sound'], ['haptics', 'Vibration']] as const).map(([key, name]) => {
    const state = h('b', '');
    const el = button('setting', () => { a.setPref(key, !a.prefs[key]); text(state, a.prefs[key] ? 'On' : 'Off'); }, h('span', '', name), state);
    text(state, a.prefs[key] ? 'On' : 'Off');
    return el;
  });
  const wipe = wipeButton('setting', () => { toggle(); a.wipe(); });
  const el = h('div', 'sheet', h('div', 'panel', h('h2', '', 'Settings'), ...switches, wipe, button('primary', () => toggle(), 'Done')));
  el.hidden = true;
  const toggle = (): void => { el.hidden = !el.hidden; };
  return { el, toggle };
}

export function mount(root: HTMLElement, a: Actions): App {
  const picture = scene();
  const options = settings(a);
  const gear = button('gear', options.toggle, '⚙');
  gear.ariaLabel = 'Settings';
  const top = h('header', '', picture.el, gear);

  const said = Array.from({ length: 3 }, (_, i) => h('p', `said s${i}`));
  const all = h('div', 'all');
  all.hidden = true;
  const log = button('log', () => { all.hidden = !all.hidden; all.scrollTop = 0; a.act(() => undefined); }, ...said);
  attr(log, 'aria-live', 'polite');

  const views = [visitor(a.act), stores(a.act), fields(a.act), thoughts(a.act)];
  const main = h('main', '', ...views.map(v => v.el));

  const field = handButton('fields', a.want);
  const grind = handButton('grind', a.want);
  const again = button('primary', () => a.act(startAgain), LINES.again);
  const more = button('more', () => { main.scrollTop = main.scrollHeight; }, 'There is more below');
  const foot = h('footer', '', more, h('div', 'hands', field.el, grind.el), again);

  const end = h('div', 'sheet end', h('div', 'panel', h('h2', '', LINES.end.heading), h('p', '', LINES.end.body), button('primary', a.wipe, 'Play it from the start')));
  root.append(top, h('div', 'telling', log, all), main, foot, end, options.el);

  return {
    update(s) {
      picture.update(s);
      said.forEach((el, i) => text(el, s.log[i] ?? ''));
      if (!all.hidden) text(all, s.log.join('\n\n'));
      for (const v of views) v.update(s);
      attr(root, 'data-run', String(s.run));

      const owns = has(s, 'seed');
      text(field.label, owns ? LINES.tend[s.run] : LINES.sow[s.run]);
      const canSow = owns || (s.stock.grain >= TUNING.handful && s.fields.some(f => f.crop === 'wheat' && f.strips.includes(null)));
      flag(field.el, 'dull', !canSow);
      show(grind.el, has(s, 'grind') && !has(s, 'mill'));
      text(grind.label, LINES.grind[s.run]);
      flag(grind.el, 'dull', s.stock.grain < 1);
      for (const b of [field, grind]) fill(b.bar, s.busy / TUNING.handSeconds);
      show(more, waiting(s).length > 0 && main.scrollHeight - main.scrollTop - main.clientHeight > 40);
      show(again, s.phase === 'stuck' && s.unsaid.length === 0);
      show(end, s.phase === 'end');
    },
    react(cues) {
      if (cues.some(c => c !== 'hand' && c !== 'tap' && c !== 'harvest' && c !== 'give')) pulse(log, 'news');
      if (cues.includes('built') || cues.includes('animal')) pulse(top, 'mended-now');
      if (cues.includes('paid') || cues.includes('relief')) pulse(main, 'lighter');
      if (cues.includes('visit')) main.scrollTop = 0;
      if (cues.includes('again')) { main.scrollTop = 0; pulse(root, 'again'); }
    }
  };
}
