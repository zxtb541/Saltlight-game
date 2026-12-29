// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { LINES } from '#lines';
import { newGame, step, type HandWork } from '../src/engine';
import type { Game } from '../src/types';
import { mount } from '../src/ui/app';
import { good, play } from './players';

function screen(game: Game): { root: HTMLElement; draw: () => void; asked: HandWork[] } {
  const root = document.createElement('div');
  const asked: HandWork[] = [];
  const app = mount(root, {
    prefs: { sound: false, haptics: false }, setPref: () => undefined, wipe: () => undefined,
    act: action => { action(game); app.update(game.state); app.react(game.cues.splice(0)); },
    want: (work, held) => { if (held) asked.push(work); }
  });
  const draw = (): void => { app.update(game.state); app.react(game.cues.splice(0)); };
  draw();
  return { root, draw, asked };
}
const shown = (el: Element): boolean => el.closest('[hidden]') === null;
const buttons = (root: HTMLElement): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>('button')].filter(b => shown(b) && !b.matches('.gear, .log'));

it('opens with one button', () => {
  const { root } = screen(newGame());
  expect(buttons(root).map(b => b.textContent)).toEqual([LINES.sow[1]]);
});

it('asks for hand work when the button is pressed', () => {
  const { root, asked } = screen(newGame());
  buttons(root)[0]!.dispatchEvent(new PointerEvent('pointerdown', { button: 0 }));
  expect(asked).toEqual(['fields']);
});

it('stays vague until the collector starts counting', () => {
  const game = newGame();
  game.state.sown = 1;
  const { root, draw } = screen(game);
  const grain = (): string => root.querySelector('.stock .value')!.textContent;
  expect(grain()).toBe('some');
  game.state.settled = 1;
  draw();
  expect(grain()).toBe('10');
});

/** The way to start again only shows once he has said why. */
const finishTalking = (game: Game): void => { while (game.state.unsaid.length > 0) step(game, 0.1); };

it('carries a player from the stuck bill through the restart to the end', () => {
  const { game } = play(good, 1);
  finishTalking(game);
  const { root, draw } = screen(game);
  const press = (label: string): void => {
    const b = buttons(root).find(x => x.textContent.startsWith(label));
    if (!b) throw new Error(`No "${label}" on the screen`);
    b.click();
  };
  press(LINES.again);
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
