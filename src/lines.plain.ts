/** Plain stand-ins, so the game builds and runs without the words it is written with; see README.md. */
import type { Lines, Project, ProjectWords } from './types';

const project = (label: string, thought = '', after = ''): ProjectWords => ({ label, thought, after });

const PROJECTS: Record<Project, ProjectWords> = {
  grind: project('Get out the hand mill', 'There is grain to spare.', 'Grain can be ground, and flour gets baked.'),
  field2: project('Clear the next field', 'There is bread to spare.', 'There are two fields.'),
  mill: project('Mend the old mill', 'Grinding by hand is slow.', 'The river turns the stones.'),
  tractor: project('Trade bread for an old tractor', 'Harvesting by hand is slow.', 'It goes round by itself and harvests what is ripe.'),
  field3: project('Clear a third field', 'There is more land.', 'There are three fields.'),
  barn: project('Clear out the barn', 'The barn is empty.', 'The barn can hold animals.'),
  drill: project('Hitch the seed drill on', 'Bare plots wait for a hand.', 'Each pass plants the bare plots too.'),
  cow1: project('Trade for a cow', 'A neighbor has a cow.', 'A cow. She needs a field of hay.'),
  field4: project('Clear a fourth field', 'There is more land.', 'There are four fields.'),
  cow2: project('Trade for a second cow', 'There is room for another cow.', 'Two cows.'),
  rest: project('Let a field rest', 'The wheat is getting thinner.', 'A field can be left to rest.'),
  manure: project('Spread the manure', 'The heap is getting big.', 'Wheat fields give more.'),
  sundays: project('Work seven days', 'One day in seven is idle.', 'Everything runs faster.'),
  field5: project('Clear a fifth field', 'There is more land.', 'There are five fields.'),
  cow3: project('Trade for a third cow', 'There is room for another cow.', 'Three cows.'),
  field6: project('Clear a sixth field', 'There is more land.', 'There are six fields.')
};

export const LINES: Lines = {
  title: 'Miller prototype',
  opening: { 1: 'There is some grain and a bare field.', 2: 'From the beginning, faster.' },
  grind: { 1: 'Grind some', 2: 'Grind some' },
  firstHarvest: { 1: 'More came back than went in.', 2: 'More came back than went in.' },
  projects: { 1: PROJECTS, 2: PROJECTS },
  asides: { 1: [], 2: [] },
  arrives: { 1: ['The collector is here.', 'The collector is back.', 'The collector is back.', 'He wants half.'], 2: ['The collector is here.', 'He wants half.', 'He wants half again.'] },
  settled: { 1: ['Paid.', 'Paid.', 'Paid.'], 2: ['Paid.', 'Paid.'] },
  leaveOut: { label: 'Leave a field out of the count', thought: 'He only counts the fields he is shown.', after: 'One field is not on his list.' },
  dry: 'It is a dry summer.',
  stuck: { 1: 'That bill cannot be paid.', 2: 'That bill cannot be paid.' },
  again: 'Start again',
  end: { heading: 'That is all there is so far', body: 'The rest is not built yet.' }
};
