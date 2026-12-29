import { describe, expect, it } from 'vitest';
import { BURNS, CREW_INFO, TUNING } from '../src/content';
import { FIRSTS } from '../src/moments';
import {
  adoptRule, answerShip, chooseWork, handWork, keep, moveOne, newGame, passDark, setLamp, setOrder, startNight, step
} from '../src/engine';
import { PANELS, STOCKS, type Game, type Job, type Panel, type State } from '../src/types';
import { burning, cap, clarity, deal, flows, hungry, idle, keepCost, room, tideHeight, workCost, working } from '../src/village';
import { amount, hireLine, workNeeds } from '../src/words';

/** A game part-way through a night, with whatever the test needs. */
function at(night: number, change: Partial<State> = {}, jobs: Job[] = [], panels: readonly Panel[] = PANELS): Game {
  const g = newGame(1);
  Object.assign(g.state, { night, panels: [...panels], people: jobs.map((job, i) => ({ id: i + 1, job, kept: null })), nextId: jobs.length + 1, ...change });
  return g;
}
const run = (g: Game, seconds: number): void => { for (let t = 0; t < seconds * 10; t++) step(g, 0.1); };
const full = (g: Game): void => { for (const k of STOCKS) g.state.stock[k] = cap(g.state, k); };

describe('one clock', () => {
  it('stops the tide, arrivals, building and ships while the lamp is banked', () => {
    const g = at(4, { built: ['jetty', 'hut', 'hut'], site: { work: 'hut', progress: 0.5 } }, ['presser']);
    run(g, 120);
    expect(g.state.tide).toBe(0);
    expect(g.state.people).toHaveLength(1);
    expect(g.state.site?.progress).toBe(0.5);
    expect(g.state.ship).toBeNull();
    expect(g.state.stock.oil).toBeGreaterThan(0);
  });

  it('brings the tide faster at a brighter burn', () => {
    const rise = (lamp: 'low' | 'bright' | 'blazing'): number => {
      const g = at(3, {}, []);
      full(g);
      setLamp(g, lamp);
      run(g, 5);
      return g.state.tide;
    };
    expect(rise('bright') / rise('low')).toBeCloseTo(BURNS.bright.tide, 1);
    expect(rise('blazing')).toBeGreaterThan(rise('bright'));
  });

  it('banks the lamp when the oil runs out', () => {
    const g = at(1, { stock: { oil: 1, timber: 0, food: 0 } });
    setLamp(g, 'blazing');
    run(g, 2);
    expect(g.state.lamp).toBe('banked');
  });

  it('ends the night when the water reaches the lamp', () => {
    const g = at(1);
    g.state.tide = tideHeight(g.state) - 0.05;
    g.state.stock.oil = 10;
    setLamp(g, 'low');
    run(g, 1);
    expect(g.state.phase).toBe('tide');
    expect(g.state.history).toHaveLength(1);
  });
});

describe('time away', () => {
  it('fills the stores at most once, and earns no salt', () => {
    const g = at(3, {}, ['presser', 'gatherer', 'fisher', 'fisher', 'counter'], ['lamp', 'people', 'timber', 'food', 'counters']);
    g.state.lamp = 'bright';
    passDark(g, 1e7);
    expect(g.state.lamp).toBe('banked');
    expect(g.state.tide).toBe(0);
    expect(g.state.salt).toBe(0);
    for (const k of STOCKS) expect(g.state.stock[k]).toBeLessThanOrEqual(cap(g.state, k));
    expect(g.state.stock.oil).toBe(cap(g.state, 'oil'));
  });
});

describe('people and stores', () => {
  it('sends a newcomer to the job that is running short', () => {
    const g = at(3, { stock: { oil: 50, timber: 50, food: 1 }, arrival: 0.99, built: ['hut', 'hut'] }, ['presser', 'gatherer']);
    setLamp(g, 'low');
    run(g, 1);
    expect(g.state.people.at(-1)?.job).toBe('fisher');
  });

  it('lets nobody in without room', () => {
    const g = at(1, { arrival: 1 }, ['presser', 'presser']);
    g.state.stock.oil = 30;
    setLamp(g, 'low');
    run(g, 3);
    expect(g.state.people).toHaveLength(room(g.state));
  });

  it('never opens a job before its night', () => {
    const g = at(1, {}, ['presser'], ['lamp', 'people']);
    moveOne(g, 'presser', -1);
    moveOne(g, 'fisher', 1);
    expect(idle(g.state)).toHaveLength(1);
  });

  it('loses what does not fit', () => {
    const g = at(1, {}, ['presser', 'presser', 'presser']);
    run(g, 400);
    expect(g.state.stock.oil).toBe(cap(g.state, 'oil'));
  });

  it('slows everyone when the food is gone', () => {
    const g = at(3, {}, ['presser']);
    const fed = at(3, { stock: { oil: 0, timber: 0, food: 10 } }, ['presser']);
    expect(hungry(g.state)).toBe(true);
    expect(flows(g.state).oil.made / flows(fed.state).oil.made).toBeCloseTo(TUNING.hungryPace);
  });

  it('gives the keeper one pair of hands', () => {
    const g = at(1);
    expect(handWork(g, 'oil')).toBe(TUNING.handYield);
    expect(handWork(g, 'timber')).toBe(0);
    run(g, TUNING.handSeconds + 0.1);
    expect(handWork(g, 'timber')).toBe(TUNING.handYield);
  });
});

describe('works', () => {
  it('starts the next work by itself once the stores allow it, and takes the cost once', () => {
    const g = at(1);
    chooseWork(g, 'hut');
    expect(g.state.site).toBeNull();
    const cost = workCost(g.state, 'hut').timber ?? 0;
    g.state.stock.timber = cost + 1;
    step(g, 0.1);
    expect(g.state.site?.work).toBe('hut');
    expect(g.state.stock.timber).toBeCloseTo(1);
  });

  it('keeps a requirement unknown until it is first reached, then shows it for good', () => {
    const g = at(1);
    expect(workNeeds(g.state, 'hut')).not.toMatch(/\d/);
    g.state.stock.timber = 30;
    step(g, 0.1);
    g.state.stock.timber = 0;
    expect(workNeeds(g.state, 'hut')).toMatch(/\d/);
  });

  it('repeats the first half of last night by habit', () => {
    const g = at(1, { built: ['hut', 'press', 'hut', 'hut', 'sledge'], phase: 'tide' });
    startNight(g);
    run(g, 4);
    expect(g.state.built).toEqual(['hut', 'press', 'hut']);
    expect(g.state.stock.timber).toBe(0);
  });
});

describe('counting', () => {
  it('turns words into figures after a while, and forgets when nobody counts', () => {
    const g = at(3, { stock: { oil: 20, timber: 20, food: 20 } }, ['counter']);
    expect(amount(g.state, 'oil')).toBe('some');
    run(g, TUNING.countSeconds + 1);
    expect(clarity(g.state)).toBe(1);
    expect(amount(g.state, 'oil')).toMatch(/^\d+ \/ 60$/);
    moveOne(g, 'counter', -1);
    step(g, 0.1);
    expect(clarity(g.state)).toBe(0);
  });
});

describe('salt', () => {
  it('comes once for each first, and only by lamplight', () => {
    const g = at(1, {}, ['presser', 'presser', 'presser', 'presser', 'presser']);
    run(g, 5);
    expect(g.state.salt).toBe(0);
    setLamp(g, 'low');
    step(g, 0.1);
    const salt = g.state.salt;
    expect(salt).toBeGreaterThan(0);
    run(g, 2);
    expect(g.state.salt).toBe(salt);
    expect(new Set(FIRSTS.map(f => f.id)).size).toBe(FIRSTS.length);
  });

  it('keeps a person through the tide, named and worth two', () => {
    const g = at(1, { salt: 3, phase: 'tide' }, ['presser', 'gatherer']);
    const name = keep(g, 'presser');
    expect(name).not.toBeNull();
    expect(g.state.salt).toBe(0);
    expect(keep(g, 'gatherer')).toBeNull();
    expect(keepCost(g.state)).toBe(TUNING.keepCost + 1);
    startNight(g);
    expect(g.state.people).toHaveLength(1);
    expect(g.state.people[0]?.kept?.name).toBe(name);
    expect(flows(g.state).oil.made).toBeCloseTo(2 * 0.25 * TUNING.darkPace);
  });
});

describe('ships', () => {
  const inSight = (crew: 'sovereign' | 'petrel', night: number, jobs: Job[], answered = false): Game => {
    const g = at(night, { built: ['jetty'], arrival: 0, ship: { crew, patience: 26, guided: 0, answered }, stock: { oil: 40, timber: 40, food: 20 } }, jobs);
    setLamp(g, 'low');
    return g;
  };

  it('pass a low lamp by, and come in to one that burns for them', () => {
    const dark = inSight('petrel', 4, []);
    run(dark, 27);
    expect(dark.state.tonight.ships).toBe(0);
    expect(dark.state.standing.petrel).toBe(false);
    const lit = inSight('petrel', 4, []);
    answerShip(lit, true);
    expect(burning(lit.state)).toBe('bright');
    run(lit, 6);
    expect(lit.state.tonight.ships).toBe(1);
    expect(lit.state.standing.petrel).toBe(true);
    expect(burning(lit.state)).toBe('low');
  });

  it('hire people away from the fifth night, skilled ones first', () => {
    const early = inSight('sovereign', 4, ['presser', 'presser'], true);
    run(early, 6);
    expect(early.state.people).toHaveLength(2);
    const g = inSight('sovereign', 5, ['presser', 'presser'], true);
    const first = g.state.people[1];
    if (first) first.kept = { name: 'Mara', skill: 'presser' };
    run(g, 6);
    expect(g.state.people).toHaveLength(1);
    expect(g.state.people[0]?.kept).toBeNull();
    expect(g.state.log[0]).toContain('Mara left');
    expect(g.state.knownHirers).toContain('sovereign');
  });

  it('take the best person for the job, wherever they are working tonight', () => {
    const g = inSight('sovereign', 5, ['gatherer', 'presser'], true);
    const first = g.state.people[0];
    if (first) first.kept = { name: 'Mara', skill: 'presser' };
    run(g, 6);
    expect(g.state.log[0]).toContain('Mara left');
  });

  it('leave the kept people alone when nobody is good at the job', () => {
    const g = inSight('sovereign', 5, ['fisher', 'gatherer', 'gatherer'], true);
    const first = g.state.people[0];
    if (first) first.kept = { name: 'Mara', skill: 'fisher' };
    g.state.knownHirers.push('sovereign');
    expect(hireLine(g.state, 'sovereign')).toBe('She will leave with someone');
    run(g, 6);
    expect(g.state.tonight.hired).toBe(1);
    expect(g.state.people.some(p => p.kept?.name === 'Mara')).toBe(true);
  });

  it('hold the light once a ship has started in, even if it burns what she wants', () => {
    const g = at(5, { built: ['jetty'], arrival: 0, stock: { oil: 6.5, timber: 0, food: 40 }, ship: { crew: 'albion', patience: 26, guided: 0, answered: true } });
    setLamp(g, 'low');
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) { step(g, 0.1); seen.push(burning(g.state)); }
    expect(new Set(seen)).toEqual(new Set(['bright']));
  });

  it('do not come in, or take anyone, when the village cannot trade', () => {
    const g = inSight('sovereign', 5, ['presser'], true);
    g.state.stock.timber = 0;
    expect(burning(g.state)).toBe('low');
    setLamp(g, 'blazing');
    run(g, 6);
    expect(g.state.people.length).toBeGreaterThan(0);
    expect(g.state.tonight.ships).toBe(0);
    expect(g.state.tonight.hired).toBe(0);
  });

  it('follow the lamp list without asking', () => {
    for (const order of ['burn', 'leave'] as const) {
      const g = at(5, { built: ['jetty'], callers: ['petrel'], shipClock: TUNING.shipEvery, stock: { oil: 40, timber: 40, food: 40 } });
      setOrder(g, 'petrel', order);
      setLamp(g, 'low');
      run(g, 7);
      expect(g.state.tonight.ships).toBe(order === 'burn' ? 1 : 0);
      expect(g.state.ship).toBeNull();
    }
  });
});

describe('rules', () => {
  it('counting saves oil, and holds the lamp low when nobody counts', () => {
    const g = at(5, { stock: { oil: 40, timber: 0, food: 40 } }, ['counter']);
    adoptRule(g, 'count');
    setLamp(g, 'bright');
    expect(burning(g.state)).toBe('bright');
    expect(flows(g.state).oil.used).toBeCloseTo(BURNS.bright.oil * (1 - TUNING.countSaving));
    moveOne(g, 'counter', -1);
    expect(burning(g.state)).toBe('low');
  });

  it('careful crews pay more, and the others stop calling', () => {
    const g = at(5, { built: ['jetty'], stock: { oil: 40, timber: 40, food: 40 }, callers: ['gannet'], shipClock: TUNING.shipEvery });
    g.state.standing.petrel = true;
    const before = deal(g.state, 'petrel').give;
    adoptRule(g, 'careful');
    expect(deal(g.state, 'petrel').give).toBe(Math.round(before * (1 + TUNING.carefulBonus)));
    setLamp(g, 'low');
    run(g, 1);
    expect(g.state.ship).toBeNull();
    expect(g.state.log[0]).toContain(CREW_INFO.gannet.name);
  });

  it('stand until the tide', () => {
    const g = at(5);
    adoptRule(g, 'count');
    g.state.phase = 'tide';
    startNight(g);
    expect(g.state.rules).toEqual([]);
    expect(working(g.state, 'counter')).toEqual([]);
  });
});
