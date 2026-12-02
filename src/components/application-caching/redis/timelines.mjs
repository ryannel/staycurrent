// Timeline figures for Caching with Redis, drawn with Freshness and invalidation's lanes
// (one lane per actor, revealed left to right, settling with the outcome on screen).
// The 59.8 s and the 10 ms are from the article's lab run; the lanes are not to scale.
import { laneScene, STALE, GOOD } from '../freshness/lanes.mjs';

// A request's own calls are blue; red (STALE) marks timeouts, refusals and the stale £20.
const DB = '--db', UPDATE = '--c2', READ = '--c1', MUTED = '--muted', SLOT = '--c3';

// ---- A stalled Redis, with the library's defaults and with north's limits ----------
const stalled = { bar: 'redis', from: 0.06, to: 1, colour: STALE, opacity: 0.35, label: 'stalled' };
export const defaults = laneScene({
  title: 'A stalled Redis and one GET',
  lanes: [['request', 'Request'], ['redis', 'Redis'], ['db', 'Database']],
  defaultVariant: 'defaults',
  actions: [{ value: 'defaults', label: 'Library defaults' }, { value: 'limits', label: 'North’s limits' }],
  height: { small: 120, large: 92 },
  variants: {
    defaults: {
      items: [stalled,
        { event: 'request', at: 0.06, label: 'GET', colour: READ }, { link: ['request', 'redis'], at: 0.06, colour: READ },
        { bar: 'request', from: 0.1, to: 0.78, colour: STALE, opacity: 0.25 },
        { event: 'request', at: 0.26, label: '5 s', colour: STALE }, { mark: 'request', at: 0.36, label: 'retry' },
        { event: 'request', at: 0.46, label: '5 s', colour: STALE },
        { skip: 0.6, label: 'eleven tries in all' },
        { event: 'request', at: 0.78, label: 'error at 59.8 s', colour: STALE },
      ],
      outcome: ['One GET took 59.8 s to fail, and the card never came', 'One GET: 59.8 s, no card'],
    },
    limits: {
      items: [stalled,
        { event: 'request', at: 0.04, label: 'GET', colour: READ }, { link: ['request', 'redis'], at: 0.04, colour: READ },
        { bar: 'request', from: 0.1, to: 0.3, colour: STALE, opacity: 0.25 },
        { event: 'request', at: 0.36, label: 'gives up: 10 ms', colour: STALE },
        { link: ['request', 'db'], at: 0.52, colour: READ }, { event: 'db', at: 0.52, label: 'read £20', colour: DB },
        { link: ['db', 'request'], at: 0.68, colour: DB },
        { event: 'request', at: 0.84, label: 'card at 30 ms', colour: GOOD },
        { mark: 'redis', at: 0.7, label: 'not asked again' },
      ],
      outcome: ['The card comes from the database at about 30 ms', 'Card from the database, 30 ms'],
    },
  },
  alts: {
    defaults: 'Redis stops answering. A request sends GET with redis-py’s default settings: it waits 5 seconds for a reply, then retries, ten times, with short pauses. After 59.8 seconds it raises an error, and the card has not been built.',
    limits: 'Redis stops answering. A request sends GET with north’s settings: it gives up after 10 milliseconds and makes no retry, reads the mug from the database and returns the card at about 30 milliseconds.',
  },
  textAlternative: 'Library defaults: Redis stops answering, and a GET sent with redis-py’s defaults waits 5 seconds for a reply, then retries ten times with short pauses. It fails after 59.8 seconds, and the card is never built. North’s limits: the GET gives up after 10 milliseconds, with no retry. The request reads the mug from the database and returns its card at about 30 milliseconds.',
  caption: 'Redis stops answering in the middle of the evening. The same GET, with the client library’s defaults and with time limits chosen to fit the request.',
});
