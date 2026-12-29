import { describe, expect, it } from 'vitest';
import { LINES } from '#lines';
import { PROJECT_INFO, TUNING, VISITS } from '../src/content';
import { cropsOpen, grindSome, leaveOut, moveField, newGame, setCrop, setGiving, setGrinding, startAgain, step, takeOn, workPlot } from '../src/engine';
import { cost, count, counted, exact, flows, owed, seedKept, spare, spareShare, takenShare, toLeaveOut, yieldOf } from '../src/farm';
import { PROJECTS, type Field, type Game, type Growing, type Project, type Run } from '../src/types';

const wait = (g: Game, seconds: number): void => { for (let t = 0; t < seconds; t += 0.1) step(g, 0.1); };
/** A farm that is already running, for rules that only show later. */
function farm(run: Run, crops: Field['crop'][], done: Project[], settled = 0): Game {
  const g = newGame(run);
  const s = g.state;
  s.done.push(...done);
  s.offered.push(...done);
  s.settled = settled;
  s.fields = crops.map(crop => ({ crop, plots: [null, null, null, null], tally: 0, uncounted: false }));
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
    g.state.grinding = false;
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
    g.state.grinding = false;
    for (const n of [0, 1, 2, 3]) workPlot(g, 0, n);
    setCrop(g, 0, 'hay');
    setCrop(g, 0, 'wheat');
    setCrop(g, 0, 'hay');
    expect(g.state.stock.grain).toBe(0);
    wait(g, TUNING.passSeconds * 2 + 0.5);
    expect(g.state.stock.grain).toBeCloseTo(32);
    expect(g.state.fields[0]!.plots.every(x => x?.crop === 'hay')).toBe(true);
  });
  it('brings in ripe hay when a field goes back to wheat', () => {
    const g = farm(1, ['hay'], RUNNING);
    g.state.fields[0]!.plots = [{ crop: 'hay', at: 1 }, { crop: 'hay', at: 0.5 }, null, null];
    setCrop(g, 0, 'wheat');
    expect(g.state.stock.hay).toBeCloseTo(TUNING.hayPerPlot);
  });
  it('moves counted fields first, and does nothing when there are none', () => {
    const g = farm(2, ['wheat', 'wheat'], RUNNING);
    g.state.fields[1]!.uncounted = true;
    moveField(g, 'wheat', 'hay');
    expect(g.state.fields.map(f => f.crop)).toEqual(['hay', 'wheat']);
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
  const visited = (run: Run, settled: number, crops: Field['crop'][] = ['wheat', 'wheat', 'wheat']): Game => {
    const g = farm(run, crops, RUNNING, settled);
    g.state.stock.grain = 0;
    for (const f of g.state.fields) f.tally = f.crop === 'wheat' ? 1000 : 0;
    g.state.season = TUNING.quietSeconds + TUNING.drySeconds;
    step(g, 0.1);
    return g;
  };
  const sown = (g: Game): void => { for (const f of g.state.fields) f.plots = f.plots.map((): Growing => ({ crop: 'wheat', at: 0 })); };

  it('asks for a fixed amount, however well the farm did, and never takes it himself', () => {
    const g = visited(1, 0);
    expect(owed(g.state)).toBe(40);
    expect(exact(g.state)).toBe(true);
    wait(g, 60);
    expect(owed(g.state)).toBe(40);
    expect(g.state.fields).toHaveLength(3);
  });
  it('gets what is spare for as long as the player lets him, ahead of the mill', () => {
    const g = visited(1, 0);
    sown(g);
    g.state.stock.grain = 30;
    setGiving(g, true);
    step(g, 0.1);
    expect(owed(g.state)).toBe(10);
    expect(g.state.stock.flour + g.state.stock.bread).toBe(0);
    g.state.stock.grain = 250;
    step(g, 0.1);
    expect(g.state.visit).toBeNull();
    expect(g.state.settled).toBe(1);
  });
  it('counts what comes in while he waits towards the next time', () => {
    const g = visited(1, 0);
    g.state.stock.grain = 100;
    wait(g, 30);
    expect(g.state.visit).not.toBeNull();
    expect(counted(g.state)).toBeGreaterThan(100);
  });
  it('leaves the mill as the player set it', () => {
    const g = visited(1, 0);
    setGrinding(g, false);
    g.state.stock.grain = 5000;
    setGiving(g, true);
    step(g, 0.1);
    expect(g.state.settled).toBe(1);
    expect(g.state.grinding).toBe(false);
  });
  it('never turns up with nothing to ask for', () => {
    const g = farm(1, ['hay', 'hay'], RUNNING, 1);
    wait(g, TUNING.seasonSeconds + 60);
    expect(g.state.visit).toBeNull();
  });
  it('asks for more than honest land can spare in the end', () => {
    const g = visited(1, VISITS[1].findIndex(v => v.wall));
    expect(takenShare(g.state)).toBeGreaterThan(spareShare(g.state));
    setGiving(g, true);
    wait(g, 400);
    expect(owed(g.state)).toBeNull();
    expect(g.state.visit).not.toBeNull();
    expect(g.state.phase).toBe('stuck');
  });
  it('cannot be paid off by someone who saved up, or who stops growing wheat', () => {
    const g = visited(1, 3, ['wheat', 'wheat', 'hay']);
    g.state.stock.grain = 50000;
    step(g, 0.1);
    setGiving(g, true);
    g.state.fields.forEach((_, i) => setCrop(g, i, 'hay'));
    wait(g, 300);
    expect(owed(g.state)).toBeNull();
    expect(g.state.visit).not.toBeNull();
  });
  it('only offers the way round where it helps', () => {
    expect(toLeaveOut(visited(1, 3).state)).toBeNull();
    expect(toLeaveOut(visited(2, 0).state)).toBeNull();
    expect(toLeaveOut(visited(2, 1).state)).not.toBeNull();
    expect(toLeaveOut(visited(2, 2).state)).toBeNull();
  });
  it('closes his book when a field is left out, which is what makes half possible', () => {
    const g = visited(2, 1);
    expect(takenShare(g.state)).toBeGreaterThan(spareShare(g.state));
    expect(owed(g.state)).toBeNull();
    g.state.visit!.paid = 1000;
    leaveOut(g);
    expect(owed(g.state)).toBe(0);
    expect(g.state.stock.grain).toBeGreaterThan(700);
    expect(g.state.fields.filter(f => f.uncounted)).toHaveLength(1);
    step(g, 0.1);
    expect(g.state.settled).toBe(2);
  });
  it('picks a wheat field to leave out, never the hay', () => {
    const g = visited(2, 1, ['wheat', 'wheat', 'hay']);
    leaveOut(g);
    expect(g.state.fields[2]!.uncounted).toBe(false);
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
    expect(g.state).toMatchObject({ run: 2, phase: 'play', done: [], settled: 0 });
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
