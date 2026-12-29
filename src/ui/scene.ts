/** The picture at the top: the farm, coming back to life piece by piece. */
import { TUNING } from '../content';
import { has } from '../farm';
import type { Growing, State } from '../types';
import { attr, h, type View } from './dom';

const PLOTS = Array.from({ length: 6 }, (_, i) => ({ x: 14 + (i % 3) * 124, y: i < 3 ? 104 : 128 }));

const plots = PLOTS.map(({ x, y }) => `<g class="patch" transform="translate(${x} ${y})">
  <path d="M6 0h102l8 15H-2z" class="soil"/>
  <g class="weeds" stroke="#3d4431" stroke-width="1.5" fill="none"><path d="M18 12q-3-6-6-7M18 12q1-7 4-9M52 13q-2-6-5-8M52 13q2-7 5-8M88 12q-3-7-6-7M88 12q1-6 5-8"/></g>
  ${Array.from({ length: TUNING.plots }, (_, n) => `<rect class="strip" x="${6 + n * 26}" y="1" width="23" height="12" rx="1.5" visibility="hidden"/>`).join('')}
</g>`).join('');

const cow = (x: number): string => `<g class="cow" transform="translate(${x} 88)" visibility="hidden"><path d="M0 0h13v6h-2v4h-2v-4H4v4H2V6H0z" fill="#a98f72"/><path d="M12-2h5v5h-5z" fill="#8a7259"/></g>`;

const ART = `
<path d="M-200 150V84Q-60 58 60 76T260 66T600 80V150z" fill="#1c2418"/>
<path d="M-200 150V98Q0 84 150 93T420 90T600 96V150z" fill="#232c1d"/>
<g class="house"><path d="M34 90V70l17-13 17 13v20z" fill="#5b5140"/><path d="M29 72l22-17 22 17z" fill="#40392d"/><rect x="45" y="75" width="9" height="9" class="window"/><path d="M60 62v-9h5v13z" fill="#4a4234"/></g>
<g class="barn"><path d="M150 92V72l20-12 20 12v20z" class="wall"/><path d="M145 74l25-16 25 16-3 3-22-14-22 14z" class="roof"/><path d="M163 92V77h14v15z" fill="#171a13"/></g>
<path d="M296 150q6-28-4-60l10 0q12 30 8 60z" fill="#27404a"/>
<g class="mill"><path d="M312 92V60h32v32z" class="wall"/><path d="M307 62l21-17 21 17z" class="roof"/><rect x="323" y="68" width="8" height="8" class="window"/>
<g transform="translate(306 80)"><g class="wheel" fill="none" stroke="#7a6a4c" stroke-width="2"><circle r="13"/><path d="M-13 0h26M0-13v26M-9-9l18 18M9-9l-18 18"/></g></g></g>
${[204, 226, 248].map(cow).join('')}
${plots}
<g class="rig" visibility="hidden"><g transform="translate(0 107)"><path d="M2 2h9v-7h7v7h9v7H2z" fill="#a4502f"/><path d="M22 2v-5h2v5z" fill="#2b2a21"/><circle cx="8" cy="8" r="6" fill="#1b1d15" stroke="#6b5c42"/><circle cx="24" cy="10" r="4" fill="#1b1d15" stroke="#6b5c42"/></g></g>`;

const mix = (from: number[], to: number[], at: number): string =>
  `rgb(${from.map((c, i) => Math.round(c + ((to[i] ?? c) - c) * at)).join(' ')})`;
/** Brown earth, then green, then gold. Hay stops at green. */
function colour(crop: Growing['crop'], at: number): string {
  const earth = [74, 58, 38], green = [104, 134, 66], gold = [227, 181, 90];
  if (crop === 'hay') return mix([70, 92, 48], [138, 160, 84], at);
  return at < 0.5 ? mix(earth, green, at * 2) : mix(green, gold, at * 2 - 1);
}

export function scene(): View {
  const el = h('div', 'scene');
  el.innerHTML = `<svg viewBox="0 0 390 146" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${ART}</svg>`;
  const all = (sel: string): Element[] => [...el.querySelectorAll(sel)];
  const cows = all('.cow');
  const fields = all('.patch').map(p => ({ el: p, strips: [...p.querySelectorAll('.strip')] }));
  const cls = (sel: string, name: string): ((on: boolean) => void) => { const e = all(sel)[0]; return on => { if (e) attr(e, 'class', on ? `${name} mended` : name); }; };
  const tractor = all('.rig')[0];
  const barn = cls('.barn', 'barn'), mill = cls('.mill', 'mill');

  return {
    el,
    update(s: State) {
      barn(has(s, 'barn'));
      mill(has(s, 'mill'));
      attr(el, 'data-turning', String(has(s, 'mill') && s.grinding));
      if (tractor) {
        attr(tractor, 'visibility', has(s, 'tractor') ? 'visible' : 'hidden');
        attr(tractor, 'transform', `translate(${(s.tractor * 430 - 34).toFixed(1)} 0)`);
      }
      cows.forEach((e, i) => attr(e, 'visibility', i < s.cows ? 'visible' : 'hidden'));
      fields.forEach((plot, i) => {
        const f = s.fields[i];
        attr(plot.el, 'class', !f ? 'patch wild' : f.crop === 'rest' ? 'patch resting' : 'patch');
        plot.strips.forEach((e, n) => {
          const x = f?.plots[n] ?? null;
          attr(e, 'visibility', x ? 'visible' : 'hidden');
          if (!x) return;
          // Whole steps, so a strip is only redrawn when it looks different.
          const step = Math.floor(x.at * 12) / 12;
          const tall = 3 + step * 10;
          attr(e, 'y', (13 - tall).toFixed(1));
          attr(e, 'height', tall.toFixed(1));
          attr(e, 'fill', colour(x.crop, step));
        });
      });
    }
  };
}
