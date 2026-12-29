/** The farm under the picture: what there is, what each field grows, and what he is thinking about. */
import { LINES } from '#lines';
import { CROP_NAMES, STOCK_NAMES, TUNING } from '../content';
import { cropsOpen, leaveOut, moveField, setCrop, setGiving, setGrinding, takeOn, workPlot } from '../engine';
import { canSow, count, exact, flows, has, nearness, nextVisit, owed, short, spareShare, takenShare, toLeaveOut, waiting } from '../farm';
import { PROJECTS, STOCKS, type Game, type Project } from '../types';
import { amount, balance, fieldLine, hayLine, herdLine, needs, rate, whole } from '../words';
import { attr, button, fill, flag, h, pulse, rise, show, text, type Do, type View } from './dom';

export function stores(): View {
  const items = STOCKS.map(k => {
    const value = h('b', 'value');
    const change = h('span', 'note');
    return { k, value, change, el: h('div', 'stock', h('span', 'note', STOCK_NAMES[k]), value, change) };
  });
  const el = h('section', 'stores', ...items.map(i => i.el));
  return {
    el,
    update(s) {
      const now = flows(s);
      for (const i of items) {
        show(i.el, i.k === 'grain' || (i.k === 'flour' || i.k === 'bread' ? has(s, 'grind') : has(s, 'cow1')));
        text(i.value, amount(s, i.k));
        text(i.change, exact(s) && has(s, 'drill') ? rate(now[i.k]) : '');
        flag(i.change, 'bad', now[i.k] < -0.05);
      }
    }
  };
}

export function mill(act: Do): View {
  const state = h('b', '');
  let on = true;
  const press = button('mill-switch', () => act(g => setGrinding(g, !on)), h('span', '', 'The mill'), state);
  const el = h('section', '', press);
  return {
    el,
    update(s) {
      show(el, has(s, 'mill'));
      on = s.grinding;
      text(state, s.visit?.giving ? 'Waiting, he gets the grain first' : !on ? 'Stopped, so the grain piles up' : 'Grinding the spare grain');
      flag(press, 'off', !on);
      attr(press, 'aria-pressed', String(on));
    }
  };
}

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];

/** Every plot of every field. A tap plants or cuts, and a finger drawn across several does them all. */
export function fields(act: Do, miss: () => void): View {
  let exactly = false;
  const tiles = ORDINAL.map((name, i) => {
    const crop = h('b', '');
    const line = h('span', 'note');
    const title = h('span', 'note');
    const next = (g: Game): void => {
      const open = cropsOpen(g.state);
      const f = g.state.fields[i];
      const to = f && open[(open.indexOf(f.crop) + 1) % open.length];
      if (to) setCrop(g, i, to);
    };
    const head = button('crop-switch', () => act(next), h('span', 'which', title, line), crop);
    const plots = Array.from({ length: TUNING.plots }, (_, n) => {
      const grown = h('span', 'grown');
      const label = h('span', 'label');
      const gain = h('span', 'gain');
      const el = h('button', 'plot', grown, label, gain);
      el.type = 'button';
      const work = (): void => {
        const before = { cut: false, done: false, grain: 0 };
        act(g => {
          before.cut = g.state.fields[i]?.plots[n]?.at === 1;
          before.grain = g.state.stock.grain;
          before.done = workPlot(g, i, n);
          before.grain = g.state.stock.grain - before.grain;
        });
        if (!before.done) { miss(); return; }
        if (before.cut) text(gain, before.grain > 0 && exactly ? `+${whole(before.grain)}` : '');
        el.classList.remove('cut', 'sown');
        pulse(el, before.cut ? 'cut' : 'sown');
      };
      // A click with no pointer behind it comes from a keyboard or a screen reader.
      el.addEventListener('click', e => { if (e.detail === 0) work(); });
      return { el, grown, label, work };
    });
    return { el: h('div', 'field', head, h('div', 'plots', ...plots.map(p => p.el))), name, title, crop, line, head, plots };
  });

  const grid = h('div', 'grid', ...tiles.map(t => t.el));
  const works = new Map(tiles.flatMap(t => t.plots.map(p => [p.el as Element, p.work] as const)));
  /** What each finger has been over since it went down. */
  const strokes = new Map<number, Set<Element>>();
  const touch = (finger: number, at: Element | null): void => {
    const el = at?.closest('.plot');
    const over = strokes.get(finger);
    if (!el || !over || over.has(el)) return;
    over.add(el);
    works.get(el)?.();
  };
  grid.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !(e.target instanceof Element)) return;
    strokes.set(e.pointerId, new Set());
    touch(e.pointerId, e.target);
  });
  grid.addEventListener('pointermove', e => { if (strokes.has(e.pointerId)) touch(e.pointerId, document.elementFromPoint(e.clientX, e.clientY)); });
  for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, e => strokes.delete(e.pointerId));
  grid.addEventListener('contextmenu', e => e.preventDefault());

  const top = h('p', 'note', 'Tap Wheat on a field to grow hay there instead');
  const el = h('section', '', top, grid);
  return {
    el,
    update(s) {
      exactly = exact(s);
      const choice = cropsOpen(s).length > 1;
      const byHand = !has(s, 'drill');
      show(top, choice && s.fields.every(f => f.crop === 'wheat'));
      flag(grid, 'one', s.fields.length === 1);
      flag(grid, 'sown', !byHand);
      tiles.forEach((t, i) => {
        const f = s.fields[i];
        show(t.el, f !== undefined);
        if (!f) return;
        show(t.head, s.fields.length > 1);
        t.head.disabled = !choice;
        text(t.crop, CROP_NAMES[f.crop]);
        text(t.line, fieldLine(s, f));
        text(t.title, f.uncounted ? 'Not counted' : t.name);
        flag(t.title, 'mark', f.uncounted);
        attr(t.el, 'data-crop', f.crop);
        t.plots.forEach((p, n) => {
          const x = f.plots[n] ?? null;
          const ripe = x?.at === 1;
          const bare = x === null && f.crop === 'wheat';
          const state = ripe ? 'ripe' : x ? 'growing' : 'bare';
          rise(p.grown, x?.at ?? 0);
          attr(p.el, 'data-state', state);
          attr(p.el, 'data-crop', x?.crop ?? 'none');
          text(p.label, !byHand ? '' : ripe ? 'Harvest' : bare && canSow(s) ? 'Plant' : '');
          attr(p.el, 'aria-label', `${t.name} field, plot ${n + 1}, ${state}`);
        });
      });
    }
  };
}

const TRACTOR = '<svg viewBox="0 0 30 18" aria-hidden="true"><path d="M2 6h9V0h7v6h9v7H2z" fill="#c9673f"/><path d="M22 6V1h2v5z" fill="#8d8a76"/><circle cx="8" cy="12" r="6" fill="#12140f" stroke="#a5a890"/><circle cx="24" cy="14" r="4" fill="#12140f" stroke="#a5a890"/></svg>';

/** The one thing on a clock: it reaches the end, the work is done, and it sets off again. */
export function tractor(): View {
  const machine = h('div', 'machine');
  machine.innerHTML = TRACTOR;
  const lane = h('div', 'lane', machine);
  const does = h('span', 'note');
  const el = h('section', 'tractor', lane, does);
  return {
    el,
    update(s) {
      show(el, has(s, 'tractor'));
      text(does, has(s, 'drill') ? 'Harvests and plants' : 'Harvests what is ripe');
      const to = `translateX(${(s.tractor * 100).toFixed(1)}%)`;
      if (machine.style.transform !== to) machine.style.transform = to;
    }
  };
}

const COW = '<svg viewBox="0 0 44 30" aria-hidden="true"><path d="M4 7h27v13h-3v8h-4v-8H11v8H7v-8H4z" fill="#a98f72"/><path d="M30 3h10v9h-6l-4-2z" fill="#8a7259"/><path d="M12 7h9v7h-7z" fill="#e8e5d8"/><path d="M4 8L1 17h1l3-7z" fill="#8a7259"/></svg>';

/** The cows' own page: who is in the barn, and how many fields it takes to feed them. */
export function barn(act: Do): View {
  const stalls = Array.from({ length: 3 }, () => {
    const cow = h('div', 'cow-art');
    cow.innerHTML = COW;
    const empty = h('span', 'note', 'Empty stall');
    return { cow, empty, el: h('div', 'stall', cow, empty) };
  });
  const eat = h('p', '');
  const make = h('p', 'note');
  const fieldsOfHay = h('b', 'value');
  const less = button('step', () => act(g => moveField(g, 'hay', 'wheat')), '−');
  const more = button('step', () => act(g => moveField(g, 'wheat', 'hay')), '+');
  less.ariaLabel = 'One less field of hay';
  more.ariaLabel = 'One more field of hay';
  const feed = h('div', 'feed', h('div', '', h('b', '', 'Fields of hay'), make), h('div', 'steps', less, fieldsOfHay, more));
  const el = h('section', 'barn-page', h('h2', '', 'The barn'), h('div', 'stalls', ...stalls.map(x => x.el)), eat, feed);
  return {
    el,
    update(s) {
      stalls.forEach((x, i) => { show(x.cow, i < s.cows); show(x.empty, i >= s.cows); flag(x.el, 'taken', i < s.cows); });
      show(eat, s.cows > 0);
      show(feed, s.cows > 0);
      text(eat, herdLine(s));
      text(make, hayLine(s));
      text(fieldsOfHay, String(count(s, 'hay')));
      less.disabled = count(s, 'hay') === 0;
      more.disabled = count(s, 'wheat') === 0;
    }
  };
}

/** Which of the things on his mind belong on the cows' page. */
const IN_THE_BARN: Project[] = ['cow1', 'cow2', 'cow3', 'manure'];
export type Page = 'fields' | 'barn';
export const pageOf = (p: Project): Page => (IN_THE_BARN.includes(p) ? 'barn' : 'fields');

export function thoughts(act: Do, page: Page): View {
  const items = PROJECTS.filter(p => pageOf(p) === page).map(p => {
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
      show(el, items.some(i => open.includes(i.p)));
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
  // It turns up where a plot may just have been, so a tap already on its way must not press it.
  let since = 0;
  const skip = button('skip', () => { if (performance.now() - since > 1200) act(leaveOut); }, h('div', 'name', LINES.leaveOut.label), h('div', 'does', LINES.leaveOut.thought));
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
      const offered = toLeaveOut(s) !== null;
      if (offered && skip.hidden) since = performance.now();
      show(skip, offered);
    }
  };
}
