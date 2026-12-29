import { describe, expect, it } from 'vitest';
import { LINES } from '#lines';
import { PROJECT_INFO, TUNING } from '../src/content';
import { cropsOpen, grindSome, moveField, newGame, setCrop, startAgain, step, takeOn, workPlot } from '../src/engine';
import { cost, count, cowsSeen, cutOf, exact, fieldsSeen, flows, running, seedKept, spare, yieldOf } from '../src/farm';
import { PROJECTS, type Field, type Game, type Growing, type Project, type Run } from '../src/types';

const wait = (g: Game, seconds: number): void => { for (let t = 0; t < seconds; t += 0.1) step(g, 0.1); };
/** A farm that is already running, for rules that only show later. */
function farm(run: Run, crops: Field['crop'][], done: Project[]): Game {
  const g = newGame(run);
  const s = g.state;
  s.done.push(...done);
  s.offered.push(...done);
  s.fields = crops.map(crop => ({ crop, plots: [null, null, null, null] }));
  s.stock.grain = 200;
  return g;
}
const RUNNING: Project[] = ['grind', 'field2', 'mill', 'tractor', 'field3', 'barn', 'drill', 'cow1'];

describe('planting', () => {
  it('starts with a bare field, and more comes back than went in', () => {
    const g = newGame();
    expect(g.state.offered).toEqual([]);
    expect(grindSome(g)).toBe(false);
    expect(workPlot(g, 0, 0)).toBe(true);
    expect(g.state.stock.grain).toBe(TUNING.startGrain[1] - TUNING.handful);
    wait(g, TUNING.growSeconds + 0.3);
    expect(workPlot(g, 0, 0)).toBe(true);
    expect(g.state.stock.grain).toBeCloseTo(TUNING.startGrain[1] - TUNING.handful + TUNING.handful * TUNING.yieldRested);
    expect(g.state.fields[0]!.plots[0]).toBeNull();
  });
  it('lets a finger plant as fast as it likes, but not twice or without grain', () => {
    const g = newGame();
    g.state.stock.grain = 10;
    expect([0, 0, 1, 2].map(n => workPlot(g, 0, n))).toEqual([true, false, true, false]);
  });
  it('keeps a ripe crop until it is cut', () => {
    const g = newGame();
    workPlot(g, 0, 0);
    wait(g, 300);
    expect(g.state.fields[0]!.plots[0]?.at).toBe(1);
  });
  it('can never run out for good', () => {
    const g = newGame();
    g.state.stock.grain = 0;
    expect(workPlot(g, 0, 0)).toBe(true);
    expect(workPlot(g, 0, 1)).toBe(false);
    expect(g.state.stock.grain).toBe(0);
  });
  it('makes the hand mill wait after each turn', () => {
    const g = farm(1, ['wheat'], ['grind']);
    expect(grindSome(g)).toBe(true);
    expect(grindSome(g)).toBe(false);
    wait(g, TUNING.handSeconds + 0.1);
    expect(grindSome(g)).toBe(true);
  });
  it('gives nothing away when no wheat is grown', () => {
    const g = farm(1, ['hay', 'hay', 'hay'], RUNNING);
    g.state.stock.grain = 0;
    wait(g, 120);
    expect(g.state.stock.bread + g.state.stock.flour + g.state.stock.grain).toBe(0);
  });
  it('leaves the mill only what the bare plots do not need', () => {
    const g = farm(1, ['wheat', 'wheat'], RUNNING);
    g.state.stock.grain = 30;
    expect(seedKept(g.state)).toBe(40);
    expect(spare(g.state)).toBe(0);
  });
});

describe('the tractor', () => {
  const ripe = (done: Project[]): Game => {
    const g = farm(1, ['wheat', 'hay'], done);
    for (const f of g.state.fields) f.plots = f.plots.map((): Growing => ({ crop: f.crop === 'hay' ? 'hay' : 'wheat', at: 1 }));
    return g;
  };
  it('cuts everything ripe at the end of each pass, and nothing before', () => {
    const g = ripe(['tractor']);
    wait(g, TUNING.passSeconds - 0.3);
    expect(g.state.stock.grain).toBe(200);
    wait(g, 0.4);
    expect(g.state.stock.grain).toBeCloseTo(200 + 4 * TUNING.handful * TUNING.yieldRested);
    expect(g.state.stock.hay).toBeCloseTo(4 * TUNING.hayPerPlot);
    expect(g.state.fields[0]!.plots).toEqual([null, null, null, null]);
  });
  it('plants as well once the drill is on', () => {
    const g = ripe(['tractor', 'drill']);
    wait(g, TUNING.passSeconds + 0.1);
    expect(g.state.fields[0]!.plots.every(x => x?.crop === 'wheat')).toBe(true);
  });
  it('lets a tap cut and plant in one go once the drill is on', () => {
    const g = ripe(['tractor', 'drill']);
    workPlot(g, 0, 0);
    expect(g.state.fields[0]!.plots[0]).toEqual({ crop: 'wheat', at: 0 });
  });
  it('is slower than hands that never miss, so tapping still helps', () => {
    const run = (hands: boolean): number => {
      const g = farm(1, ['wheat'], ['tractor', 'drill']);
      for (let t = 0; t < 240; t += 0.1) { step(g, 0.1); if (hands) for (const n of [0, 1, 2, 3]) if (g.state.fields[0]!.plots[n]?.at === 1) workPlot(g, 0, n); }
      return g.state.stock.grain;
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.05);
  });
  it('keeps the shown rates honest', () => {
    const g = farm(1, ['wheat', 'wheat', 'hay'], RUNNING);
    g.state.cows = 1;
    wait(g, 60);
    const shown = flows(g.state).bread, before = g.state.stock.bread;
    wait(g, 120);
    expect((g.state.stock.bread - before) / 120 / shown).toBeCloseTo(1, 1);
  });
});

describe('fields', () => {
  it('lets wheat in the ground ripen before the field changes over', () => {
    const g = farm(1, ['wheat'], RUNNING);
    g.state.stock.grain = 20;
    for (const n of [0, 1, 2, 3]) workPlot(g, 0, n);
    setCrop(g, 0, 'hay');
    setCrop(g, 0, 'wheat');
    setCrop(g, 0, 'hay');
    expect(g.state.stock.grain).toBe(0);
    wait(g, TUNING.passSeconds * 2 + 0.5);
    expect(g.state.stock.grain + g.state.stock.flour + g.state.stock.bread).toBeCloseTo(32);
    expect(g.state.fields[0]!.plots.every(x => x?.crop === 'hay')).toBe(true);
  });
  it('brings in ripe hay when a field goes back to wheat', () => {
    const g = farm(1, ['hay'], RUNNING);
    g.state.fields[0]!.plots = [{ crop: 'hay', at: 1 }, { crop: 'hay', at: 0.5 }, null, null];
    setCrop(g, 0, 'wheat');
    expect(g.state.stock.hay).toBeCloseTo(TUNING.hayPerPlot);
  });
  it('moves the last field with that crop, and does nothing when there is none', () => {
    const g = farm(2, ['wheat', 'wheat'], RUNNING);
    moveField(g, 'wheat', 'hay');
    expect(g.state.fields.map(f => f.crop)).toEqual(['wheat', 'hay']);
    moveField(g, 'rest', 'hay');
    expect(count(g.state, 'hay')).toBe(1);
  });
  it('only offers crops there is a use for', () => {
    expect(cropsOpen(newGame().state)).toEqual(['wheat']);
    expect(cropsOpen(farm(1, ['wheat'], RUNNING).state)).toEqual(['wheat', 'hay']);
    expect(cropsOpen(farm(2, ['wheat'], [...RUNNING, 'rest']).state)).toEqual(['wheat', 'hay', 'rest']);
  });
  it('tires wheat land the second time through, and resting brings it back', () => {
    const g = farm(2, ['wheat', 'wheat', 'wheat'], [...RUNNING, 'rest']);
    wait(g, TUNING.tireSeconds + 1);
    expect(yieldOf(g.state)).toBeCloseTo(TUNING.yieldTired);
    setCrop(g, 0, 'rest');
    wait(g, 2);
    expect(yieldOf(g.state)).toBeCloseTo(TUNING.yieldTired);
    wait(g, TUNING.tireSeconds + TUNING.passSeconds * 2);
    expect(yieldOf(g.state)).toBeCloseTo(TUNING.yieldRested);
  });
  it('cows need hay to give milk', () => {
    const g = farm(1, ['wheat', 'wheat'], RUNNING);
    g.state.cows = 1;
    wait(g, 20);
    expect(g.state.stock.milk).toBe(0);
    setCrop(g, 0, 'hay');
    wait(g, 30);
    expect(g.state.stock.milk).toBeGreaterThan(0);
  });
  it('manure helps the wheat for as long as the cows have a hay field', () => {
    const g = farm(2, ['wheat', 'hay'], [...RUNNING, 'manure']);
    const before = yieldOf(g.state);
    g.state.cows = 1;
    g.state.stock.hay = 0;
    expect(yieldOf(g.state) - before).toBeCloseTo(TUNING.yieldManure);
    setCrop(g, 1, 'wheat');
    expect(yieldOf(g.state)).toBeCloseTo(before);
  });
});

describe('what comes to mind', () => {
  it('waits for enough, takes it, and only happens once', () => {
    const g = newGame();
    takeOn(g, 'grind');
    expect(g.state.done).toEqual([]);
    g.state.sown = 6;
    g.state.stock.grain = 18;
    step(g, 0.1);
    expect(g.state.offered).toEqual(['grind']);
    takeOn(g, 'grind');
    takeOn(g, 'grind');
    expect(g.state.done).toEqual(['grind']);
    expect(g.state.stock.grain).toBe(8);
  });
  it('costs less when it is not the first time', () => {
    expect(cost(newGame(1).state, 'mill').bread).toBeGreaterThan(cost(newGame(2).state, 'mill').bread! * 2);
    expect(cost(newGame(2).state, 'field5')).toEqual(PROJECT_INFO.field5.cost);
  });
});

describe('the collector', () => {
  const met = (run: Run, crops: Field['crop'][], done: Project[] = RUNNING): Game => {
    const g = farm(run, crops, done);
    g.state.met = true;
    return g;
  };
  it('turns up once the farm runs by itself, and takes nothing', () => {
    const g = farm(1, ['wheat', 'wheat'], RUNNING.filter(p => p !== 'drill'));
    wait(g, TUNING.metAfter + 5);
    expect(g.state.met).toBe(false);
    g.state.done.push('drill');
    const { bread } = g.state.stock;
    step(g, 0.1);
    expect(g.state.met).toBe(true);
    expect(g.state.stock.bread).toBeGreaterThanOrEqual(bread);
  });
  it('does not turn up between affording something and getting it', () => {
    const g = farm(1, ['wheat', 'wheat'], RUNNING);
    g.state.offered.push('field4');
    g.state.stock.bread = 1000;
    g.state.stock.milk = 1000;
    wait(g, TUNING.metAfter + 5);
    expect(g.state.met).toBe(false);
    takeOn(g, 'field4');
    g.state.stock.bread = 0;
    wait(g, 5);
    expect(g.state.met).toBe(false);
    wait(g, TUNING.metAfter);
    expect(g.state.met).toBe(true);
  });
  it('gets a cut of every price, for each field and cow after the first field', () => {
    const g = met(1, ['wheat', 'wheat', 'wheat']);
    const plain = PROJECT_INFO.cow2.cost.bread!;
    expect(cost(g.state, 'cow2').bread).toBe(Math.round(plain * 1.4));
    g.state.cows = 1;
    expect(cost(g.state, 'cow2').bread).toBe(Math.round(plain * 1.6));
    expect(cost(g.state, 'cow2').bread! - cutOf(g.state, 'cow2').bread!).toBe(plain);
    g.state.met = false;
    expect(cost(g.state, 'cow2').bread).toBe(plain);
  });
  it('gets less at once when something is left out of his book', () => {
    const g = met(2, ['wheat', 'wheat', 'wheat', 'hay']);
    g.state.cows = 2;
    const before = cost(g.state, 'field5').bread!;
    g.state.offered.push('hideFields', 'hideCows');
    takeOn(g, 'hideFields');
    expect([fieldsSeen(g.state), cowsSeen(g.state)]).toEqual([1, 2]);
    takeOn(g, 'hideCows');
    expect([fieldsSeen(g.state), cowsSeen(g.state)]).toEqual([1, 1]);
    expect(cost(g.state, 'field5').bread!).toBeLessThan(before * 0.65);
  });
  it('takes something once every field and cow is there, and not before', () => {
    for (const run of [1, 2] as const) {
      const g = met(run, ['wheat', 'wheat', 'wheat', 'hay'], PROJECTS.filter(p => PROJECT_INFO[p].run <= run && p !== 'cow3' && p !== 'field4'));
      g.state.cows = 2;
      wait(g, TUNING.endsAfter + 1);
      expect(g.state.phase).toBe('play');
      g.state.done.push('field4', 'cow3');
      wait(g, 0.2);
      expect(g.state.phase).toBe('stuck');
      expect(g.state.cows).toBe(run === 1 ? 1 : 2);
      expect(running(g.state)).toBe(run === 1);
    }
  });
  it('lets the second run begin with nothing, for less', () => {
    const g = newGame();
    g.state.phase = 'stuck';
    startAgain(g);
    expect(g.state).toMatchObject({ run: 2, cows: 0, done: [], met: false });
    expect(cost(g.state, 'cow1').bread!).toBeLessThan(PROJECT_INFO.cow1.cost.bread! / 2);
  });
});

describe('what he says', () => {
  it('leaves each line up long enough to read, and drops a thought that is already done', () => {
    const g = newGame();
    const first = g.state.log[0];
    g.state.hush = 5;
    g.state.unsaid.push('One.', 'Two.');
    step(g, 0.1);
    expect(g.state.log[0]).toBe(first);
    wait(g, 6);
    expect(g.state.log[0]).toBe('One.');
    wait(g, 2);
    expect(g.state.log[0]).toBe('Two.');
    g.state.offered.push('grind');
    g.state.unsaid = [LINES.projects[1].grind.thought];
    g.state.stock.grain = 50;
    takeOn(g, 'grind');
    expect(g.state.unsaid).toEqual([LINES.projects[1].grind.after]);
  });
  it('has something to say about everything, both times', () => {
    for (const run of [1, 2] as const) for (const p of PROJECTS) expect(LINES.projects[run][p].label).not.toBe('');
  });
});

describe('starting again', () => {
  it('waits until the story is stuck, then begins again with what he knows', () => {
    const g = newGame(1);
    startAgain(g);
    expect(g.state.run).toBe(1);
    g.state.phase = 'stuck';
    startAgain(g);
    expect(g.state).toMatchObject({ run: 2, phase: 'play', done: [], met: false });
    expect(count(g.state, 'wheat')).toBe(1);
    expect(exact(g.state)).toBe(true);
  });
  it('stops where this build stops', () => {
    const g = newGame(2);
    g.state.phase = 'stuck';
    startAgain(g);
    expect(g.state.phase).toBe('end');
  });
});
