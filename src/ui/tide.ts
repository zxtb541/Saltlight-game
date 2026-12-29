/** What the tide leaves, and who is kept through it. */
import { JOB_INFO, LAST_NIGHT, TUNING, WORK_INFO } from '../content';
import { FIRSTS, type FirstKind } from '../moments';
import { isOver, keep, startNight } from '../engine';
import { JOBS, type NightRecord, type State, type Work } from '../types';
import { habitsFrom, keepCost, kept, working } from '../village';
import { clock, list } from '../words';
import { attr, button, h, show, text, type Do, type View } from './dom';

const HINTS: Record<FirstKind, string> = {
  light: 'other ways to burn the lamp', people: 'more people here at once', works: 'things nobody has built yet',
  stores: 'more to learn about the stores', sea: 'ships that have not been in', rules: 'a rule worth keeping'
};

const times = (works: Work[]): string => {
  const names = [...new Set(works)].map(w => {
    const n = works.filter(x => x === w).length;
    return n > 1 ? `${WORK_INFO[w].name.toLowerCase()} ×${n}` : WORK_INFO[w].name.toLowerCase();
  });
  return list(names);
};

function nightRow(r: NightRecord): HTMLElement {
  const total = JOBS.reduce((sum, j) => sum + r.split[j], 0);
  const bar = h('div', 'split', ...JOBS.filter(j => r.split[j] > 0).map(j => {
    const part = h('i', j);
    part.style.flexGrow = String(r.split[j] / total);
    return part;
  }));
  return h('div', 'night-row',
    h('div', 'name', `Night ${r.night}`),
    h('div', 'note', `${r.mostPeople} people, ${r.works} works${r.night > 3 ? `, ${r.ships} ships` : ''}${r.hired > 0 ? `, ${r.hired} hired away` : ''}, ${clock(r.seconds)}`),
    bar);
}

export function tideScreen(act: Do, restart: () => void): View {
  const title = h('h1', '');
  const lead = h('p', 'lead');
  const found = h('ul', 'found');
  const hint = h('p', 'note');
  const salt = h('b', 'salt');
  const keepRows = JOBS.map(job => {
    const cost = h('b', '');
    const el = button('keep', () => act(g => { keep(g, job); }), h('span', '', `Keep a ${JOB_INFO[job].one}`), cost);
    return { job, el, cost };
  });
  const keepers = h('p', 'keepers');
  const keepNote = h('p', 'note', `Salt keeps a person through the tide. They come back with a name, and do the work of ${TUNING.skill} at the job they had.`);
  const tomorrow = h('p', 'note');
  const nights = h('div', 'nights');
  const legend = h('p', 'note legend', ...JOBS.map(j => h('span', '', h('i', j), JOB_INFO[j].name)));
  const over = h('section', 'over', h('h2', '', 'How the people were split'), nights, legend);
  const go = button('primary go', () => act(startNight));
  const again = button('', restart, 'Start again from the first night');
  const page = h('div', 'inner', title, lead, found, hint, over,
      h('section', 'keeping', h('div', 'head', h('h2', '', 'Who to keep'), salt), keepNote, ...keepRows.map(r => r.el), keepers),
      tomorrow, again);
  const el = h('div', 'tide-screen', page, h('div', 'foot', go));
  let drawn = '';

  return {
    el,
    update(s: State) {
      show(el, s.phase === 'tide');
      if (s.phase !== 'tide') { drawn = ''; return; }
      const key = `${s.night}`;
      if (drawn !== key) {
        drawn = key;
        page.scrollTop = 0;
        found.replaceChildren(...s.firstsTonight.map((id, i) => {
          const row = h('li', '', h('span', '', FIRSTS.find(f => f.id === id)?.says ?? ''), h('b', '', '1 salt'));
          row.style.animationDelay = `${0.5 + i * 0.16}s`;
          return row;
        }));
        nights.replaceChildren(...s.history.map(nightRow));
      }
      const end = isOver(s);
      text(title, s.night === LAST_NIGHT ? 'The prototype ends here' : 'The tide came in');
      text(lead, s.night === LAST_NIGHT ? 'That was the fifth night. You can keep going, but nothing new comes after this.'
        : s.firstsTonight.length > 0 ? 'It took the village and left salt for each new thing.' : 'It took the village. There was nothing new to leave salt for.');
      const kinds = [...new Set(FIRSTS.filter(f => f.night <= s.night && !s.firsts.includes(f.id)).map(f => HINTS[f.kind]))];
      show(hint, kinds.length > 0);
      text(hint, `Still to be found: ${list(kinds)}.`);
      show(over, end);
      show(again, end);
      text(salt, `${s.salt} salt`);
      const cost = keepCost(s);
      for (const row of keepRows) {
        const free = working(s, row.job).filter(p => p.kept === null).length;
        show(row.el, free > 0);
        row.el.disabled = s.salt < cost;
        text(row.cost, `${cost} salt`);
      }
      const names = kept(s).map(p => `${p.kept?.name ?? ''}, ${p.kept ? JOB_INFO[p.kept.skill].one : ''}`);
      show(keepers, names.length > 0);
      text(keepers, `Staying: ${names.join('; ')}.`);
      const habits = habitsFrom(s);
      show(tomorrow, habits.length > 0);
      text(tomorrow, `The first half of tonight's work will be done again by habit: ${times(habits)}.`);
      text(go, `Start night ${s.night + 1}`);
      attr(go, 'data-ready', String(s.salt < cost));
    }
  };
}
