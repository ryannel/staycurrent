// Caching with Redis's figures, in article order.
import { requestPath } from './flows.mjs';
import { defaults } from './timelines.mjs';
import { budget, answers, cooloff, batch } from './registers.mjs';
export const scenes = { path: requestPath, defaults, answers, cooloff, budget, batch };
