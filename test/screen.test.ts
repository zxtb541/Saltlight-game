// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { LINES } from '#lines';
import { newGame, step } from '../src/engine';
import type { Game } from '../src/types';
import { mount } from '../src/ui/app';
import { good, play } from './players';

function screen(game: Game): { root: HTMLElement; draw: () => void } {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const app = mount(root, {
    prefs: { sound: false, haptics: false }, setPref: () => undefined, wipe: () => undefined, miss: () => undefined, grind: () => undefined,
    act: action => { action(game); app.update(game.state); app.react(game.cues.splice(0)); }
  });
  const draw = (): void => { app.update(game.state); app.react(game.cues.splice(0)); };
  draw();
  return { root, draw };
}
const shown = (el: Element): boolean => el.closest('[hidden]') === null;
const buttons = (root: HTMLElement): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>('button')].filter(b => shown(b) && !b.matches('.gear, .log'));
const press = (root: HTMLElement, label: string): void => {
  const b = buttons(root).find(x => x.textContent.startsWith(label));
  if (!b) throw new Error(`No "${label}" on the screen`);
  b.click();
};
const down = (el: HTMLElement): boolean => el.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));

it('opens with one field and nothing else to press', () => {
  const { root } = screen(newGame());
  expect(buttons(root).map(b => b.textContent)).toEqual(['Plant', 'Plant', 'Plant', 'Plant']);
});

it('plants a plot on the way down, and cuts it once it is ripe', () => {
  const game = newGame();
  const { root, draw } = screen(game);
  const plot = (): HTMLElement => buttons(root)[0]!;
  down(plot());
  expect(plot().dataset.state).toBe('growing');
  game.state.fields[0]!.plots[0]!.at = 1;
  draw();
  expect(plot().textContent).toBe('Harvest');
  down(plot());
  expect(plot().dataset.state).toBe('bare');
  expect(game.state.stock.grain).toBeCloseTo(23);
});

it('gives the cows a page of their own, where a field can be turned to hay', () => {
  const { game } = play(good, 1, 400);
  const { root } = screen(game);
  const before = game.state.fields.filter(f => f.crop === 'hay').length;
  press(root, 'Cows');
  expect(root.querySelectorAll('.plot').length).toBeGreaterThan(0);
  expect([...root.querySelectorAll('.plot')].some(shown)).toBe(false);
  press(root, '+');
  expect(game.state.fields.filter(f => f.crop === 'hay').length).toBe(before + 1);
});

it('stays vague until the collector starts counting', () => {
  const game = newGame();
  const { root, draw } = screen(game);
  const grain = (): string => root.querySelector('.stock .value')!.textContent;
  expect(grain()).toBe('some');
  game.state.met = true;
  draw();
  expect(grain()).toBe('20');
});

/** The way to start again only shows once he has said why. */
const finishTalking = (game: Game): void => { while (game.state.unsaid.length > 0) step(game, 0.1); };

it('carries a player from the end of the first run through the restart to the end', () => {
  const { game } = play(good, 1);
  finishTalking(game);
  const { root, draw } = screen(game);
  press(root, LINES.again);
  expect(game.state.run).toBe(2);
  step(game, 0.1);
  draw();
  expect(buttons(root).some(b => b.textContent === LINES.again)).toBe(false);
  const second = play(good, 2).game;
  finishTalking(second);
  const last = screen(second);
  buttons(last.root).find(b => b.textContent === LINES.again)!.click();
  expect(shown(last.root.querySelector('.end')!)).toBe(true);
});
