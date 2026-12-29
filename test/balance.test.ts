/** Plays all five nights with simulated players. Guards the length of the prototype and that choices are worth making. */
import { describe, expect, it } from 'vitest';
import { FIRSTS } from '../src/content';
import type { State } from '../src/types';
import { kept } from '../src/village';
import { drifting, focused, playAll, sensible, type Player } from './players';

const SEEDS = [1, 2, 3, 4, 5, 6];
const mean = (p: Player, of: (s: State) => number): number =>
  SEEDS.reduce((sum, seed) => sum + of(playAll(p, seed).state), 0) / SEEDS.length;
const minutes = (s: State): number => s.history.reduce((sum, n) => sum + n.seconds, 0) / 60;

describe('five nights', () => {
  it('take 18 to 32 minutes of play, not counting time spent reading', () => {
    for (const p of [focused, sensible, drifting]) {
      const m = mean(p, minutes);
      expect(m).toBeGreaterThan(18);
      expect(m).toBeLessThan(32);
    }
  });

  it('reward steering people towards what the next work needs', () => {
    expect(mean(focused, s => s.firsts.length)).toBeGreaterThan(mean(drifting, s => s.firsts.length) + 1.5);
  });

  it('are never exhausted by an ordinary player', () => {
    expect(mean(sensible, s => s.firsts.length)).toBeLessThan(FIRSTS.length - 1);
  });

  it('cost skilled people when every ship is let in', () => {
    expect(mean({ ...focused, ship: () => true }, s => kept(s).length)).toBeLessThan(mean(focused, s => kept(s).length) - 1);
  });

  it('let every part of the game be seen', () => {
    const s = playAll(sensible, 2).state;
    expect(s.panels).toHaveLength(15);
  });
});
