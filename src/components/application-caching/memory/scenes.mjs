// Cache memory and eviction's animated figures, in article order.
import { workingset, curve, recheck } from './catalogue.mjs';
import { entry, headroom } from './bytes.mjs';
import { ttl } from './lifetime.mjs';
import { policies, scan, feed, sampled, volatile } from './policies.mjs';
export const scenes = { workingset, curve, entry, headroom, ttl, policies, scan, feed, sampled, volatile, recheck };
