/** The farm under the picture: what there is, what each field grows, and what he is thinking about. */
import { LINES } from '#lines';
import { CROP_NAMES, STOCK_NAMES, TUNING } from '../content';
import { cropsOpen, leaveOut, setCrop, setGiving, setGrinding, takeOn } from '../engine';
import { exact, flows, has, nearness, nextVisit, owed, short, spareShare, takenShare, toLeaveOut, waiting } from '../farm';
import { PROJECTS, STOCKS, type Game } from '../types';
import { amount, balance, fieldLine, needs, rate, whole } from '../words';
import { attr, button, fill, flag, h, show, text, type Do, type View } from './dom';

export function stores(act: Do): View {
  const items = STOCKS.map(k => {
    const value = h('b', 'value');
    const change = h('span', 'note');
    return { k, value, change, el: h('div', 'stock', h('span', 'note', STOCK_NAMES[k]), value, change) };
  });
  const state = h('b', '');
  let on = true;
  const mill = button('mill-switch', () => act(g => setGrinding(g, !on)), h('span', '', 'The mill'), state);
  const el = h('section', 'stores', h('div', 'stocks', ...items.map(i => i.el)), mill);
  return {
    el,
    update(s) {
      show(el, s.sown > 0);
      const now = flows(s);
      for (const i of items) {
        show(i.el, i.k === 'grain' || (i.k === 'flour' || i.k === 'bread' ? has(s, 'grind') : has(s, 'cow1')));
        text(i.value, amount(s, i.k));
        text(i.change, exact(s) && has(s, 'seed') ? rate(now[i.k]) : '');
        flag(i.change, 'bad', now[i.k] < -0.05);
      }
      show(mill, has(s, 'mill'));
      on = s.grinding;
      text(state, s.visit?.giving ? 'Waiting, he gets the grain first' : !on ? 'Stopped, so the grain piles up' : 'Grinding the spare grain');
      flag(mill, 'off', !on);
      attr(mill, 'aria-pressed', String(on));
    }
  };
}

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];

export function fields(act: Do): View {
  const tiles = ORDINAL.map((name, i) => {
    const crop = h('b', '');
    const line = h('span', 'note');
    const title = h('span', 'note');
    const strips = Array.from({ length: TUNING.strips }, () => h('i', 'fill'));
    const next = (g: Game): void => {
      const open = cropsOpen(g.state);
      const f = g.state.fields[i];
      const to = f && open[(open.indexOf(f.crop) + 1) % open.length];
      if (to) setCrop(g, i, to);
    };
    const el = button('field', () => act(next), title, crop, line,
      h('div', 'strips', ...strips.map(s => h('div', 'bar', s))));
    return { el, name, title, crop, line, strips };
  });
  const hint = h('span', 'note', 'Tap one to change what it grows');
  const el = h('section', '', h('div', 'head', h('h2', '', 'Fields'), hint), h('div', 'grid', ...tiles.map(t => t.el)));
  return {
    el,
    update(s) {
      show(el, s.fields.length > 1);
      const choice = cropsOpen(s).length > 1;
      show(hint, choice);
      tiles.forEach((t, i) => {
        const f = s.fields[i];
        show(t.el, f !== undefined);
        if (!f) return;
        t.el.disabled = !choice;
        text(t.crop, CROP_NAMES[f.crop]);
        text(t.line, fieldLine(s, f));
        text(t.title, f.uncounted ? 'Not counted' : `${t.name} field`);
        flag(t.title, 'mark', f.uncounted);
        attr(t.el, 'data-crop', f.crop);
        t.strips.forEach((e, n) => { fill(e, f.strips[n]?.at ?? 0); flag(e, 'hay', f.strips[n]?.crop === 'hay'); });
      });
    }
  };
}

export function thoughts(act: Do): View {
  const items = PROJECTS.map(p => {
    const label = h('div', 'name');
    const need = h('div', 'needs');
    const bar = h('div', 'fill');
    const el = button('thought', () => act(g => takeOn(g, p)), bar, label, need);
    return { p, el, label, need, bar };
  });
  const el = h('section', 'thoughts', ...items.map(i => i.el));
  return {
    el,
    update(s) {
      const open = waiting(s);
      show(el, open.length > 0);
      for (const i of items) {
        const on = open.includes(i.p);
        show(i.el, on);
        if (!on) continue;
        text(i.label, LINES.projects[s.run][i.p].label);
        const ready = short(s, i.p).length === 0;
        flag(i.el, 'ready', ready);
        i.el.disabled = !ready;
        fill(i.bar, ready ? 0 : nearness(s, i.p));
        text(i.need, needs(s, i.p));
      }
    }
  };
}

/** The bill, and the one way round it. */
export function visitor(act: Do): View {
  const title = h('h2', '');
  const left = h('p', '');
  const sum = h('p', 'note');
  const bar = h('div', 'fill');
  const paid = h('div', 'bar', bar);
  let giving = false;
  const pay = button('give', () => act(g => setGiving(g, !giving)));
  const skip = button('skip', () => act(leaveOut), h('div', 'name', LINES.leaveOut.label), h('div', 'does', LINES.leaveOut.thought));
  const el = h('section', 'visitor', title, left, paid, sum, skip, pay);
  return {
    el,
    update(s) {
      show(el, s.visit !== null);
      const info = nextVisit(s);
      if (!s.visit || !info) return;
      const due = owed(s);
      text(title, `He wants ${info.share === 0.5 ? 'half' : `${info.share * 10} in every 10`} of the grain`);
      text(left, due === null ? 'It comes out of every harvest, so there\'s no end to it.' : `${whole(due)} still to give`);
      show(paid, due !== null);
      fill(bar, due === null ? 0 : s.visit.paid / (s.visit.paid + due));
      show(sum, due === null && takenShare(s) > spareShare(s));
      text(sum, balance(s));
      giving = s.visit.giving;
      text(pay, giving ? 'Giving him whatever is spare' : 'Give him what we can spare');
      flag(pay, 'primary', !giving);
      attr(pay, 'aria-pressed', String(giving));
      show(skip, toLeaveOut(s) !== null);
    }
  };
}
