/** Puts the screen together: the picture, what he says, the farm, and the hand work under the thumb. */
import { LINES } from '#lines';
import { TUNING } from '../content';
import { startAgain } from '../engine';
import { has, short, waiting } from '../farm';
import type { Prefs } from '../save';
import type { Cue, State } from '../types';
import { attr, button, fill, flag, h, pulse, show, text, wipeButton, type Do, type View } from './dom';
import { barn, fields, mill, pageOf, stores, thoughts, tractor, visitor, type Page } from './farm';
import { scene } from './scene';

export interface Actions {
  act: Do;
  /** The hand mill's button is held down, or let go. */
  grind: (held: boolean) => void;
  /** Answers a tap that did nothing. */
  miss: () => void;
  wipe: () => void;
  prefs: Prefs;
  setPref: (key: keyof Prefs, on: boolean) => void;
}
/** Cues that come too often to draw the eye to what he says. */
const QUIET: Cue[] = ['hand', 'tap', 'plant', 'reap', 'pass', 'give'];
export interface App { update(s: State): void; react(cues: Cue[]): void }

function handButton(hold: Actions['grind']): { el: HTMLButtonElement; label: HTMLElement; bar: HTMLElement } {
  const label = h('span', '');
  const bar = h('div', 'fill');
  const el = h('button', 'hand', bar, label);
  el.type = 'button';
  el.addEventListener('pointerdown', e => { if (e.button === 0) hold(true); });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave'] as const) el.addEventListener(end, () => hold(false));
  // A click with no pointer behind it comes from a keyboard or a screen reader.
  el.addEventListener('click', e => { if (e.detail === 0) { hold(true); hold(false); } });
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

  const pages: Record<Page, View[]> = {
    fields: [tractor(), fields(a.act, a.miss), mill(a.act), thoughts(a.act, 'fields')],
    barn: [barn(a.act), thoughts(a.act, 'barn')]
  };
  const shared = [visitor(a.act), stores()];
  const views = [...shared, ...pages.fields, ...pages.barn];
  const sheets = { fields: h('div', 'page', ...pages.fields.map(v => v.el)), barn: h('div', 'page', ...pages.barn.map(v => v.el)) };
  const main = h('main', '', ...shared.map(v => v.el), sheets.fields, sheets.barn);

  let page: Page = 'fields';
  const turn = (to: Page): void => {
    page = to;
    main.scrollTop = 0;
    a.act(() => undefined);
  };
  const tabs = ([['fields', 'Fields'], ['barn', 'Cows']] as const).map(([to, name]) => ({ to, el: button('tab', () => turn(to), name) }));
  const bar = h('nav', 'tabs', ...tabs.map(t => t.el));

  const grind = handButton(a.grind);
  const again = button('primary', () => a.act(startAgain), LINES.again);
  const more = button('more', () => { main.scrollTop = main.scrollHeight; }, 'There is more below');
  const foot = h('footer', '', more, grind.el, again, bar);

  const end = h('div', 'sheet end', h('div', 'panel', h('h2', '', LINES.end.heading), h('p', '', LINES.end.body), button('primary', a.wipe, 'Play it from the start')));
  root.append(top, h('div', 'telling', log, all), main, foot, end, options.el);

  return {
    update(s) {
      picture.update(s);
      said.forEach((el, i) => text(el, s.log[i] ?? ''));
      if (!all.hidden) text(all, s.log.join('\n\n'));
      for (const v of views) v.update(s);
      attr(root, 'data-run', String(s.run));

      if (!has(s, 'barn')) page = 'fields';
      show(sheets.fields, page === 'fields');
      show(sheets.barn, page === 'barn');
      show(bar, has(s, 'barn'));
      const open = waiting(s);
      for (const t of tabs) {
        attr(t.el, 'aria-current', String(t.to === page));
        flag(t.el, 'calls', t.to !== page && open.some(p => pageOf(p) === t.to && short(s, p).length === 0));
      }
      show(grind.el, has(s, 'grind') && !has(s, 'mill'));
      text(grind.label, LINES.grind[s.run]);
      flag(grind.el, 'dull', s.stock.grain < 1);
      fill(grind.bar, s.busy / TUNING.handSeconds);
      show(more, open.some(p => pageOf(p) === page) && main.scrollHeight - main.scrollTop - main.clientHeight > 40);
      show(again, s.phase === 'stuck' && s.unsaid.length === 0);
      show(end, s.phase === 'end');
    },
    react(cues) {
      if (cues.some(c => !QUIET.includes(c))) pulse(log, 'news');
      if (cues.includes('built') || cues.includes('animal')) pulse(top, 'mended-now');
      if (cues.includes('paid') || cues.includes('relief')) pulse(main, 'lighter');
      if (cues.includes('visit')) main.scrollTop = 0;
      if (cues.includes('again')) { main.scrollTop = 0; pulse(root, 'again'); }
    }
  };
}
