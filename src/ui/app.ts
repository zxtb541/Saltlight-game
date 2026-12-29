/** Puts the screen together: picture, the news, the page for tonight, and the lamp under the thumb. */
import { BURNS } from '../content';
import { setLamp } from '../engine';
import type { Prefs } from '../save';
import { LAMPS, type Cue, type Lamp, type State, type Stock } from '../types';
import { burning, heldLow, shows, tideHeight } from '../village';
import { tideLine } from '../words';
import { attr, button, flag, h, pulse, show, text, type Do, type View } from './dom';
import { scene } from './scene';
import { lampList, rulesPanel, shipCard } from './sea';
import { tideScreen } from './tide';
import { people, works } from './village';

export interface Actions {
  act: Do;
  want: (stock: Stock, held: boolean) => void;
  restart: () => void;
  prefs: Prefs;
  setPref: (key: keyof Prefs, on: boolean) => void;
}
export interface App { update(s: State): void; react(cues: Cue[]): void }

function lampBar(act: Do): View {
  const note = h('div', 'note');
  const first = button('primary', () => act(g => setLamp(g, 'low')), 'Light the lamp');
  const names: Record<Lamp, string> = { banked: 'Banked', low: BURNS.low.name, bright: BURNS.bright.name, blazing: BURNS.blazing.name };
  const levels = LAMPS.map(lamp => ({ lamp, el: button(`level ${lamp}`, () => act(g => setLamp(g, lamp)), names[lamp]) }));
  const segments = h('div', 'segments', ...levels.map(l => l.el));
  const el = h('footer', 'lamp-bar', note, first, segments);
  return {
    el,
    update(s) {
      show(el, shows(s, 'lamp'));
      const begun = s.firsts.length > 0;
      show(first, !begun);
      show(segments, begun);
      const lamp = burning(s);
      text(note, !begun ? 'There is enough oil to light it.'
        : lamp === 'banked' ? 'Banked. The night waits, and people work at half pace.'
        : heldLow(s) ? 'Held low by the rule, until someone is counting.'
        : lamp !== s.lamp ? 'Bright until she is in.' : BURNS[lamp].note);
      for (const l of levels) {
        show(l.el, l.lamp === 'banked' || l.lamp === 'low' || shows(s, l.lamp));
        flag(l.el, 'on', s.lamp === l.lamp);
        flag(l.el, 'last', s.lamp === 'banked' && s.lastBurn === l.lamp);
        flag(l.el, 'raised', lamp !== s.lamp && lamp === l.lamp);
        l.el.disabled = l.lamp !== 'banked' && s.stock.oil <= 0;
        attr(l.el, 'aria-pressed', String(s.lamp === l.lamp));
      }
    }
  };
}

function settings(a: Actions): { el: HTMLElement; toggle: () => void } {
  const switches = ([['sound', 'Sound'], ['haptics', 'Vibration']] as const).map(([key, name]) => {
    const state = h('b', '');
    const el = button('setting', () => { a.setPref(key, !a.prefs[key]); text(state, a.prefs[key] ? 'On' : 'Off'); }, h('span', '', name), state);
    text(state, a.prefs[key] ? 'On' : 'Off');
    return el;
  });
  const sure = h('span', '', 'Start again from the first night');
  let asked = false;
  const again = button('setting', () => {
    if (asked) { toggle(); a.restart(); return; }
    asked = true;
    text(sure, 'This clears your nights. Tap again to start over');
  }, sure);
  const el = h('div', 'sheet', h('div', 'panel', h('h2', '', 'Settings'), ...switches, again, button('primary', () => toggle(), 'Done')));
  el.hidden = true;
  const toggle = (): void => { asked = false; text(sure, 'Start again from the first night'); el.hidden = !el.hidden; };
  return { el, toggle };
}

export function mount(root: HTMLElement, a: Actions): App {
  const picture = scene();
  const night = h('b', 'night');
  const tide = h('span', 'tide');
  const salt = h('span', 'salt');
  const options = settings(a);
  const gear = button('gear', options.toggle, '⚙');
  gear.ariaLabel = 'Settings';
  const top = h('header', '', picture.el, h('div', 'over-picture', h('div', 'words', h('div', 'title', night, salt), tide), gear));

  const logLine = h('span', 'line');
  const logAll = h('div', 'all');
  const log = button('log', () => { logAll.hidden = !logAll.hidden; }, logLine, logAll);
  logAll.hidden = true;
  log.ariaLabel = 'What has happened tonight';

  const pages: { name: string; el: HTMLElement; views: View[] }[] = [
    { name: 'Village', el: h('div', 'page'), views: [people(a.act, a.want), works(a.act)] },
    { name: 'Rules and crews', el: h('div', 'page'), views: [rulesPanel(a.act), lampList(a.act)] }
  ];
  for (const p of pages) p.el.append(...p.views.map(v => v.el));
  let open = 0;
  let unseen = false;
  const tabs = pages.map((p, i) => button('tab', () => { open = i; unseen &&= i !== 1; main.scrollTop = 0; a.act(() => undefined); }, p.name));
  const nav = h('nav', '', ...tabs);
  const ship = shipCard(a.act);
  const main = h('main', '', ...pages.map(p => p.el));
  const lamp = lampBar(a.act);
  const tideEnd = tideScreen(a.act, a.restart);
  root.append(top, log, nav, main, ship.el, lamp.el, tideEnd.el, options.el);
  const views = [picture, ship, ...pages.flatMap(p => p.views), lamp, tideEnd];

  return {
    update(s) {
      attr(root, 'data-burn', burning(s));
      const begun = shows(s, 'lamp');
      show(night, begun);
      text(night, `Night ${s.night}`);
      show(tide, begun);
      text(tide, tideLine(s));
      flag(tide, 'near', s.tide / tideHeight(s) > 0.85);
      show(salt, s.night > 1);
      text(salt, `${s.salt} salt`);
      const latest = s.log[0] ?? (s.night === 1 && !begun ? 'It is dark. There is a lamp here, and an oil press.' : '');
      text(logLine, latest);
      if (!logAll.hidden) text(logAll, s.log.slice(1, 7).join('\n'));
      const both = shows(s, 'rules') || shows(s, 'lampList');
      if (!both) open = 0;
      show(nav, both);
      pages.forEach((p, i) => show(p.el, i === open));
      tabs.forEach((t, i) => { flag(t, 'on', i === open); flag(t, 'new', i === 1 && unseen); });
      for (const v of views) v.update(s);
    },
    react(cues) {
      if (cues.includes('reveal') && open === 0) unseen = true;
      if (cues.includes('first')) pulse(top, 'found-first');
      if (cues.some(c => c === 'arrive' || c === 'built' || c === 'trade')) pulse(log, 'news');
      if (cues.includes('hired')) pulse(log, 'loss');
      if (cues.includes('count')) pulse(main, 'counted');
    }
  };
}
