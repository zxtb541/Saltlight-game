// @vitest-environment happy-dom
/** Plays five nights by pressing the buttons on the screen, the way a person would. */
import { describe, expect, it } from 'vitest';
import { handWork, newGame, step } from '../src/engine';
import type { Game } from '../src/types';
import { mount, type App } from '../src/ui/app';

function open(game: Game): { root: HTMLElement; app: App; draw: () => void } {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const draw = (): void => { const cues = game.cues.splice(0); app.update(game.state); app.react(cues); };
  const app = mount(root, {
    act: action => { action(game); draw(); },
    want: (stock, held) => { if (held) handWork(game, stock); },
    restart: () => undefined, prefs: { sound: false, haptics: false }, setPref: () => undefined
  });
  draw();
  return { root, app, draw };
}
const visible = (el: Element): boolean => !el.closest('[hidden]');
const buttons = (root: Element, selector: string): HTMLButtonElement[] =>
  [...root.querySelectorAll<HTMLButtonElement>(selector)].filter(b => visible(b) && !b.disabled);

describe('the screen', () => {
  it('starts with one button', () => {
    const { root } = open(newGame(1));
    expect(buttons(root, 'button').filter(b => !b.matches('.gear, .log')).map(b => b.querySelector('.name')?.textContent)).toEqual(['Press oil']);
  });

  it('can be played to the end of the fifth night with the buttons alone', () => {
    const game = newGame(7);
    const { root, draw } = open(game);
    const press = (selector: string, pick = 0): void => { buttons(root, selector)[pick]?.click(); };
    const seen = new Set<string>();
    for (let tick = 0; tick < 40000 && game.state.history.length < 5; tick++) {
      const s = game.state;
      if (s.phase === 'tide') { for (const h2 of root.querySelectorAll('h2')) if (visible(h2)) seen.add(h2.textContent ?? ''); press('.keep'); press('.go'); continue; }
      const hand = buttons(root, '.hand');
      hand[tick % Math.max(1, hand.length)]?.dispatchEvent(new Event('pointerdown'));
      press('.lamp-bar .primary');
      if (tick % 20 === 0) press(s.stock.oil > 25 ? '.level.bright, .level.low' : '.level.low');
      if (tick % 8 === 0) press('.work.ready:not(.next)', (tick / 8) % 3);
      if (tick % 25 === 0) press('.step.more');
      if (tick % 45 === 0 && s.people.length > 8 && !s.people.some(p => p.job === 'counter')) { press('.step:not(.more)'); buttons(root, '.step.more').at(-1)?.click(); }
      press('.ship-card .primary');
      if (s.night === 5 && tick % 100 === 0) { press('.tab', 1); press(".rule:not(.next)"); press(".rule:not(.next)"); press('.crew .segments button', 1); press('.tab', 0); }
      step(game, 0.2);
      step(game, 0.2);
      draw();
      if (tick % 10 === 0) for (const h2 of root.querySelectorAll('h2')) if (visible(h2)) seen.add(h2.textContent ?? '');
    }
    for (const h2 of root.querySelectorAll('h2')) if (visible(h2)) seen.add(h2.textContent ?? '');
    expect(game.state.history).toHaveLength(5);
    expect(root.querySelector('h1')?.textContent).toBe('The prototype ends here');
    expect(root.querySelectorAll('.night-row')).toHaveLength(5);
    expect(game.state.metCrews.length).toBeGreaterThan(0);
    for (const part of ['Works', 'Who to keep', 'How the people were split']) expect([...seen]).toContain(part);
    expect(game.state.firsts).toContain('rule');
    expect(root.textContent).not.toMatch(/undefined|NaN|Infinity/);
  }, 30_000);
});
