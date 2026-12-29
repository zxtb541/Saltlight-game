/** The picture at the top: the lamp, the village, the ships and the water. */
import { WORK_INFO, TUNING } from '../content';
import { builtCount, burning, tideHeight } from '../village';
import { attr, h, type View } from './dom';

const HUT = 'M0 0v-7l6-5 6 5v7z';
const GROUND = 90;
const LAMP = { x: 314, y: 32 };

const huts = Array.from({ length: 22 }, (_, i) => {
  const back = i >= 11;
  return `<g class="hut" transform="translate(${130 + (i % 11) * 15 + (back ? 7 : 0)} ${back ? GROUND - 9 : GROUND})" visibility="hidden" opacity="${back ? 0.6 : 1}"><path d="${HUT}" fill="#35505a"/><rect x="4.5" y="-5.5" width="3" height="3" class="window"/></g>`;
}).reverse().join('');
const people = Array.from({ length: 40 }, (_, i) =>
  `<rect class="soul" x="${124 + (i % 34) * 5.4}" y="${GROUND - 4.5 + (i >= 34 ? 7 : 2)}" width="2.2" height="5.5" rx="1" visibility="hidden"/>`).join('');

/** Drawn wider than the picture, so nothing ends in mid-air on a wide screen. */
const WAVE = `M-147 4 Q-123 0 -98 4 ${Array.from({ length: 13 }, (_, i) => `T${-49 + i * 49} 4`).join(' ')}`;

const ART = `
<defs>
  <radialGradient id="glow"><stop offset="0" stop-color="#ffdf9e" stop-opacity=".9"/><stop offset=".25" stop-color="#f2b25c" stop-opacity=".45"/><stop offset="1" stop-color="#f2b25c" stop-opacity="0"/></radialGradient>
  <linearGradient id="ray" x1="1" x2="0"><stop offset="0" stop-color="#ffdf9e" stop-opacity=".7"/><stop offset="1" stop-color="#f2b25c" stop-opacity="0"/></linearGradient>
</defs>
<g class="light">
  <circle class="halo" cx="${LAMP.x}" cy="${LAMP.y}" r="150" fill="url(#glow)"/>
  <path class="ray" d="M${LAMP.x} ${LAMP.y - 3} L-120 ${LAMP.y - 42} L-120 ${LAMP.y + 46} L${LAMP.x} ${LAMP.y + 3}z" fill="url(#ray)"/>
</g>
<path d="M92 140 L106 118 L120 ${GROUND} L520 ${GROUND} L520 140z" fill="#1a2f37"/>
<path d="M92 140 L106 118 L120 ${GROUND} L152 ${GROUND} L132 114 L126 140z" fill="#223b44"/>
${huts}
<path class="longhouse" d="M252 ${GROUND}v-12l22-8 22 8v12z" fill="#41616b" visibility="hidden"/>
<g class="jetty" visibility="hidden" stroke="#6d5a43" stroke-width="2"><path d="M66 112h42M72 112v28M86 112v28M100 112v28"/></g>
<path d="M306 ${GROUND} L309 39 L319 39 L322 ${GROUND}z" fill="#50717b"/>
<path d="M307.4 62 L320.6 62 L321.2 72 L306.8 72z" fill="#3b5761"/>
<rect x="307" y="26" width="14" height="13" rx="2" class="lamp"/>
<path d="M305 27l9-7 9 7z" fill="#50717b"/>
${people}
<g class="ship" visibility="hidden"><path d="M0 0h30l-5 8H5z" fill="#c9d6d3"/><path d="M14 -2V-22L2 -4zM16 -2V-18l10 14z" fill="#8fa6a6"/></g>
<g class="water"><path d="${WAVE} V240 H-147z" fill="#0f3440" fill-opacity=".88"/><path d="${WAVE}" fill="none" stroke="#4fb3a5" stroke-opacity=".55"/></g>`;

/** The water climbs the shore for most of the night, then the last stretch takes the village and the stairs. */
const waterline = (share: number): number =>
  share < 0.85 ? 128 - (share / 0.85) * (128 - GROUND) : GROUND - ((share - 0.85) / 0.15) * (GROUND - LAMP.y);

export function scene(): View {
  const el = h('div', 'scene');
  el.innerHTML = `<svg viewBox="0 0 390 136" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${ART}</svg>`;
  const all = (sel: string): Element[] => [...el.querySelectorAll(sel)];
  const seen = (e: Element | undefined, on: boolean): void => { if (e) attr(e, 'visibility', on ? 'visible' : 'hidden'); };
  const hutEls = all('.hut').reverse();
  const soulEls = all('.soul');
  const [water] = all('.water'), [ship] = all('.ship'), [longhouse] = all('.longhouse'), [jetty] = all('.jetty');

  return {
    el,
    update(s) {
      attr(el, 'data-burn', burning(s));
      const y = waterline(s.phase === 'tide' ? 1 : Math.min(1, s.tide / tideHeight(s)));
      if (water) attr(water, 'transform', `translate(0 ${y.toFixed(1)})`);
      const count = builtCount(s, 'hut');
      hutEls.forEach((e, i) => seen(e, i < count));
      seen(longhouse, s.built.some(w => w !== 'hut' && WORK_INFO[w].room !== undefined));
      seen(jetty, s.built.includes('jetty'));
      soulEls.forEach((e, i) => {
        seen(e, i < s.people.length);
        attr(e, 'class', s.people[i]?.kept ? 'soul kept' : 'soul');
      });
      seen(ship, s.ship !== null);
      if (ship && s.ship) attr(ship, 'transform', `translate(${(-12 + (s.ship.guided / TUNING.shipLight) * 60).toFixed(1)} ${(y - 5).toFixed(1)})`);
    }
  };
}
