/** Plays both runs with simulated players, to see that choices matter and nobody gets stuck by accident. */
import { describe, expect, it } from 'vitest';
import { PROJECTS, type Project, type State } from '../src/types';
import { PROJECT_INFO } from '../src/content';
import { balanced, good, play } from './players';

const minutes = (s: number): number => s / 60;

describe('the first run', () => {
  const run = play(good, 1);
  it('gets something new often, and ends when there is no more to get', () => {
    expect(run.game.state.phase).toBe('stuck');
    expect(minutes(run.seconds)).toBeGreaterThan(9);
    expect(minutes(run.seconds)).toBeLessThan(20);
    const times = [0, ...run.beats.map(b => b.t), run.seconds];
    const longest = Math.max(...times.slice(1).map((t, i) => t - (times[i] ?? 0)));
    expect(minutes(longest)).toBeLessThan(2.6);
  });
  it('shows everything it has', () => {
    expect(PROJECTS.filter(p => PROJECT_INFO[p].run === 1 && !PROJECT_INFO[p].reach && !run.game.state.done.includes(p))).toEqual([]);
  });
  it('reaches the same place for someone slow', () => {
    const slow = play({ ...good, hands: 0.4, every: 15 }, 1);
    expect(slow.game.state.phase).toBe('stuck');
    expect(slow.seconds).toBeLessThan(run.seconds * 1.6);
  });
});

describe('the second run', () => {
  const run = play(good, 2);
  const at = (beats: typeof run.beats, what: string): number => beats.find(b => b.what === what)?.t ?? Infinity;
  it('gets through the known steps much sooner', () => {
    const first = play(good, 1);
    expect(at(run.beats, 'field3')).toBeLessThan(at(first.beats, 'field3') * 0.6);
    expect(at(run.beats, 'mill')).toBeLessThan(at(first.beats, 'mill') * 0.65);
  });
  it('ends with the whole farm back', () => {
    expect(run.game.state.phase).toBe('stuck');
    expect(run.game.state.fields).toHaveLength(6);
    expect(run.game.state.cows).toBe(3);
  });
  it('ends for someone who never leaves anything out, only later', () => {
    const honest = play({ ...good, skips: ['hideFields', 'hideCows'] }, 2, 3600);
    expect(honest.game.state.phase).toBe('stuck');
    expect(honest.seconds).toBeGreaterThan(run.seconds * 1.25);
  });
  /** The last field, for whoever splits the fields best without these steps. */
  const soonest = (skips: Project[]): number => Math.min(...[[1, 1, 1], [1, 1, 2], [2, 1, 1], [2, 2, 2]].map(hay => {
    const player = { ...good, skips, plan: (s: State) => ({ ...balanced(s), hay: hay[s.cows - 1] ?? 0 }) };
    return at(play(player, 2, 1500).beats, 'field6');
  }));
  it('makes every cow and every improvement worth its price', () => {
    for (const p of ['cow2', 'cow3', 'manure', 'rest', 'sundays', 'hideFields', 'hideCows'] as const) {
      expect(soonest([p]), p).toBeGreaterThan(soonest([]) + 10);
    }
  });
  it('rewards moving fields between bread and milk over any fixed split', () => {
    for (const hay of [1, 2]) {
      const fixed = play({ ...good, plan: s => ({ ...balanced(s), hay: s.cows > 0 ? hay : 0 }) }, 2, 3600);
      expect(at(fixed.beats, 'field6')).toBeGreaterThan(at(run.beats, 'field6'));
    }
  });
});
