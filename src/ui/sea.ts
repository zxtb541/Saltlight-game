/** Ships in sight, the lamp list and the rules. */
import { CREW_INFO, RULE_INFO, TUNING } from '../content';
import { adoptRule, answerShip, setOrder } from '../engine';
import { CREWS, ORDERS, RULES, type Order } from '../types';
import { burning, deal, heldLow, shows } from '../village';
import { dealLine, hireLine, list, lower } from '../words';
import { askTwice, attr, button, fill, flag, h, show, text, type Do, type View } from './dom';

export function shipCard(act: Do): View {
  const name = h('h2', '');
  const offer = h('div', 'deal');
  const hires = h('div', 'hires');
  const bar = h('i', 'fill');
  const state = h('div', 'note');
  const burn = button('primary', () => act(g => answerShip(g, true)), 'Burn for her');
  const leave = button('', () => act(g => answerShip(g, false)), 'Let her pass');
  const choices = h('div', 'choices', burn, leave);
  const el = h('section', 'ship-card', name, offer, hires, h('div', 'bar', bar), state, choices);
  return {
    el,
    update(s) {
      show(el, s.ship !== null);
      if (!s.ship) return;
      const { crew, answered, guided, patience } = s.ship;
      text(name, `The ${CREW_INFO[crew].name}`);
      text(offer, dealLine(s, crew));
      const hire = hireLine(s, crew);
      show(hires, hire !== null);
      text(hires, hire ?? '');
      show(burn, !answered);
      flag(el, 'coming', guided > 0 || answered);
      fill(bar, guided > 0 || answered ? guided / TUNING.shipLight : patience / TUNING.shipPatience);
      text(state, burning(s) === 'banked' ? 'Waiting in the dark'
        : guided <= 0 && !deal(s, crew).ready ? `She will not come in without the ${lower(CREW_INFO[crew].wants)}`
        : answered && heldLow(s) ? 'The lamp stays low while nobody is counting'
        : guided > 0 || answered ? 'Coming in by the light'
        : 'She needs a bright lamp, and she will not wait long');
    }
  };
}

const ORDER_NAMES: Record<Order, string> = { ask: 'Ask me', burn: 'Burn', leave: 'Leave' };

export function lampList(act: Do): View {
  const rows = CREWS.map(crew => {
    const info = CREW_INFO[crew];
    const standing = h('span', 'status');
    const about = h('div', 'note');
    const picks = ORDERS.map(order => ({ order, el: button('', () => act(g => setOrder(g, crew, order)), ORDER_NAMES[order]) }));
    const el = h('div', 'crew', h('div', 'head', h('div', 'name', info.name), standing), about, h('div', 'segments', ...picks.map(p => p.el)));
    return { crew, info, standing, about, picks, el };
  });
  const el = h('section', 'lamp-list', h('div', 'head', h('h2', '', 'Lamp list')), h('p', 'note', 'Who the lamp burns up for without being asked.'), ...rows.map(r => r.el));
  return {
    el,
    update(s) {
      show(el, shows(s, 'lampList'));
      for (const r of rows) {
        show(r.el, s.metCrews.includes(r.crew));
        text(r.standing, s.standing[r.crew] ? 'In good standing' : '');
        const takes = s.knownHirers.includes(r.crew) ? '. Leaves with someone' : '';
        text(r.about, `Brings ${lower(r.info.gives)}, wants ${lower(r.info.wants)}${takes}`);
        for (const p of r.picks) {
          flag(p.el, 'on', s.orders[r.crew] === p.order);
          attr(p.el, 'aria-pressed', String(s.orders[r.crew] === p.order));
        }
      }
    }
  };
}

export function rulesPanel(act: Do): View {
  const cards = RULES.map(rule => {
    const info = RULE_INFO[rule];
    const state = h('div', 'needs');
    const card = { rule, asking: false };
    const tap = askTwice(asking => { card.asking = asking; act(() => undefined); }, () => act(g => adoptRule(g, rule)));
    const el = button('work rule', tap, h('div', 'name', info.name), h('div', 'does', `${info.gain}.`), h('div', 'does cost', `${info.cost}.`), state);
    return Object.assign(card, { el, state });
  });
  const el = h('section', 'rules', h('div', 'head', h('h2', '', 'Rules'), h('span', 'status', 'A rule stands until the tide')), ...cards.map(c => c.el));
  return {
    el,
    update(s) {
      show(el, shows(s, 'rules'));
      for (const c of cards) {
        const on = s.rules.includes(c.rule);
        flag(c.el, 'next', on);
        c.el.disabled = on;
        attr(c.el, 'aria-pressed', String(on));
        const good = CREWS.filter(crew => s.standing[crew]).map(crew => CREW_INFO[crew].name);
        const now = c.rule === 'careful' ? `In good standing: ${good.length > 0 ? list(good) : 'nobody yet'}. ` : '';
        text(c.state, on ? 'Standing tonight' : now + (c.asking ? 'Tap again to hold to it until the tide' : 'Tap to hold to this rule'));
      }
    }
  };
}
