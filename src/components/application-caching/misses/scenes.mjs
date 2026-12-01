// Handling cache misses' figures, in article order.
import { missWindow, slowdown, servers } from './stampede.mjs';
import { coalesce, deadlineScene, lease, leaseexpiry, onetoken } from './sharing.mjs';
import { serveold, early, jitter } from './refresh.mjs';
import { admission, outage, restart } from './limits.mjs';
export const scenes = {
  window: missWindow, slowdown, coalesce, servers, deadline: deadlineScene, lease, leaseexpiry, onetoken,
  serveold, early, jitter, admission, outage, restart,
};
