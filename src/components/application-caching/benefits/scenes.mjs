// The figures of "Deciding what and where to cache", in article order.
import { trace } from './trace.mjs';
import { choose } from './choose.mjs';
import { replay } from './replay.mjs';
import { popularity } from './popularity.mjs';
import { changes } from './changes.mjs';
import { work } from './work.mjs';
import { percentiles } from './percentiles.mjs';
import { fanout } from './fanout.mjs';
import { layers } from './layers.mjs';
import { coldstart } from './coldstart.mjs';
import { tracking } from './tracking.mjs';
import { loadtest } from './loadtest.mjs';
export const scenes = { trace, choose, replay, popularity, changes, work, percentiles, fanout, layers, coldstart, tracking, loadtest };
