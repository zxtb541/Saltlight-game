/** When things come into view, and which moments leave salt behind. */
import { CREWS, type Panel, type State } from './types';
import { builtCount, working } from './village';

const STORES = ['casks', 'yard', 'larder'] as const;
const IMPROVEMENTS = ['press', 'sledge', 'nets'] as const;

/** When each part of the game comes into view. It then stays for good. */
export const PANEL_INFO: Record<Panel, { night: number; when: (s: State) => boolean; says: string | null }> = {
  lamp:         { night: 1, when: s => s.stock.oil >= 4, says: null },
  people:       { night: 1, when: s => s.people.length >= 1, says: null },
  timber:       { night: 1, when: s => s.tonight.litSeconds >= 16, says: 'There is driftwood all along the shore.' },
  works:        { night: 1, when: s => s.stock.timber >= 5, says: 'There is enough driftwood to think about a hut.' },
  bright:       { night: 1, when: s => s.people.length >= 3, says: 'The lamp can burn brighter than this.' },
  blazing:      { night: 1, when: s => s.people.length >= 5, says: 'The lamp can be opened all the way.' },
  improvements: { night: 2, when: s => s.tonight.litSeconds >= 12, says: 'The work here could be done better.' },
  food:         { night: 3, when: () => true, says: 'People here need to eat.' },
  stores:       { night: 3, when: s => s.tonight.litSeconds >= 25, says: 'What does not fit in a store is lost. The stores could be bigger.' },
  counters:     { night: 3, when: s => s.tonight.litSeconds >= 55, says: 'Nobody knows exactly how much there is. Someone could count it.' },
  jetty:        { night: 4, when: () => true, says: 'Ships pass out there. They have nowhere to land.' },
  ships:        { night: 4, when: s => builtCount(s, 'jetty') >= 1, says: 'Ships will come in now, if the lamp is bright enough.' },
  longhouse:    { night: 5, when: () => true, says: null },
  lampList:     { night: 5, when: s => s.metCrews.length >= 3 && s.tonight.ships >= 1, says: 'The lamp can answer some crews and not others.' },
  rules:        { night: 5, when: s => s.tonight.litSeconds >= 20, says: 'It would help to have a few rules.' }
};

/** What a first is about, so the tide screen can hint at what is still out there. */
export type FirstKind = 'light' | 'people' | 'works' | 'stores' | 'sea' | 'rules';

/** Things that leave one salt behind the first time they happen by lamplight. */
export const FIRSTS: { id: string; night: number; kind: FirstKind; says: string; when: (s: State) => boolean }[] = [
  { id: 'lit',       night: 1, kind: 'light',  says: 'The lamp was lit',                  when: () => true },
  { id: 'person',    night: 1, kind: 'people', says: 'Someone came to the light',         when: s => s.people.length >= 1 },
  { id: 'hut',       night: 1, kind: 'works',  says: 'A hut was built',                   when: s => builtCount(s, 'hut') >= 1 },
  { id: 'bright',    night: 1, kind: 'light',  says: 'The lamp burned bright',            when: s => s.lamp === 'bright' },
  { id: 'five',      night: 1, kind: 'people', says: 'Five people were here at once',     when: s => s.people.length >= 5 },
  { id: 'blazing',   night: 1, kind: 'light',  says: 'The lamp was opened all the way',   when: s => s.lamp === 'blazing' },
  { id: 'nine',      night: 1, kind: 'people', says: 'Nine people were here at once',     when: s => s.people.length >= 9 },
  { id: 'press',     night: 2, kind: 'works',  says: 'A press-house was built',           when: s => builtCount(s, 'press') >= 1 },
  { id: 'sledge',    night: 2, kind: 'works',  says: 'A sledge road was laid',            when: s => builtCount(s, 'sledge') >= 1 },
  { id: 'thirteen',  night: 2, kind: 'people', says: 'Thirteen people were here at once', when: s => s.people.length >= 13 },
  { id: 'fish',      night: 3, kind: 'works',  says: 'Someone went fishing',              when: s => working(s, 'fisher').length >= 1 },
  { id: 'nets',      night: 3, kind: 'works',  says: 'A net loft was built',              when: s => builtCount(s, 'nets') >= 1 },
  { id: 'store',     night: 3, kind: 'stores', says: 'A store was made bigger',           when: s => STORES.some(w => builtCount(s, w) >= 1) },
  { id: 'counted',   night: 3, kind: 'stores', says: 'The stores were counted',           when: s => s.count >= 1 },
  { id: 'allStores', night: 3, kind: 'stores', says: 'Every store was made bigger',       when: s => STORES.every(w => builtCount(s, w) >= 1) },
  { id: 'twice',     night: 3, kind: 'works',  says: 'The same work was improved twice',  when: s => IMPROVEMENTS.some(w => builtCount(s, w) >= 2) },
  { id: 'eighteen',  night: 3, kind: 'people', says: 'Eighteen people were here at once', when: s => s.people.length >= 18 },
  { id: 'measured',  night: 3, kind: 'stores', says: 'The tide was measured',             when: s => s.count >= 3 },
  { id: 'jetty',     night: 4, kind: 'works',  says: 'A jetty was built',                 when: s => builtCount(s, 'jetty') >= 1 },
  { id: 'ship',      night: 4, kind: 'sea',    says: 'A ship came in',                    when: s => s.metCrews.length >= 1 },
  { id: 'crews',     night: 4, kind: 'sea',    says: 'Four different crews came in',      when: s => s.metCrews.length >= 4 },
  { id: 'allTwice',  night: 4, kind: 'works',  says: 'Every kind of work was improved twice', when: s => IMPROVEMENTS.every(w => builtCount(s, w) >= 2) },
  { id: 'twentyfour', night: 4, kind: 'people', says: 'Twenty-four people were here at once', when: s => s.people.length >= 24 },
  { id: 'rule',      night: 5, kind: 'rules',  says: 'A rule was kept',                   when: s => s.rules.length >= 1 },
  { id: 'longhouse', night: 5, kind: 'works',  says: 'A long house was built',            when: s => builtCount(s, 'longhouse') >= 1 },
  { id: 'albion',    night: 5, kind: 'sea',    says: 'Every crew has been in',            when: s => s.metCrews.length >= CREWS.length },
  { id: 'deep',      night: 5, kind: 'stores', says: 'Every store was made bigger twice', when: s => STORES.every(w => builtCount(s, w) >= 2) },
  { id: 'thirty',    night: 5, kind: 'people', says: 'Thirty people were here at once',   when: s => s.people.length >= 30 }
];
