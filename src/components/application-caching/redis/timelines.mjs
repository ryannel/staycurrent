// Timeline figures for Caching with Redis, drawn with Freshness and invalidation's lanes
// (one lane per actor, revealed left to right, settling with the outcome on screen).
// The 59.8 s and the 10 ms are from the article's lab run; the lanes are not to scale.
import { laneScene, STALE, GOOD } from '../freshness/lanes.mjs';

// A request's own calls are blue; red (STALE) marks timeouts, refusals and wrong answers.
const DB = '--db', READ = '--c1', SLOT = '--c3';

// ---- A stalled Redis, with the library's defaults and with Glaze's limits ----------
const stalled = { bar: 'redis', from: 0.06, to: 1, colour: STALE, opacity: 0.35, label: 'stalled' };
export const defaults = laneScene({
  title: 'A stalled Redis and one GET',
  lanes: [['request', 'Request'], ['redis', 'Redis'], ['db', 'Database']],
  defaultVariant: 'defaults',
  actions: [{ value: 'defaults', label: 'Library defaults' }, { value: 'limits', label: 'Glaze’s limits' }],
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
    limits: 'Redis stops answering. A request sends GET with Glaze’s settings: it gives up after 10 milliseconds and makes no retry, reads the mug from the database and returns the card at about 30 milliseconds.',
  },
  textAlternative: 'Library defaults: Redis stops answering, and a GET sent with redis-py’s defaults waits 5 seconds for a reply, then retries ten times with short pauses. It fails after 59.8 seconds, and the card is never built. Glaze’s limits: the GET gives up after 10 milliseconds, with no retry. The request reads the mug from the database and returns its card at about 30 milliseconds.',
  caption: 'Redis stops answering in the middle of the evening. The same GET, with the client library’s defaults and with time limits chosen to fit the request.',
});

// ---- A late reply on a reused connection -------------------------------------------
// Request A asks for the bowl and gives up; Redis wakes and replies on that connection.
const askBowl = [
  { bar: 'redis', from: 0.1, to: 0.34, colour: STALE, opacity: 0.35, label: 'stalled' },
  { event: 'a', at: 0.08, label: 'GET bowl', colour: READ }, { link: ['a', 'redis'], at: 0.08, colour: READ },
  { bar: 'a', from: 0.15, to: 0.28, colour: STALE, opacity: 0.25 },
  { event: 'a', at: 0.34, label: 'gave up', colour: STALE },
  { event: 'redis', at: 0.4, label: 'bowl card', colour: READ },
  { event: 'b', at: 0.56, label: 'GET mug', colour: SLOT },
];
export const mixup = laneScene({
  title: 'A late reply on a reused connection',
  lanes: [['a', 'Request A'], ['redis', 'Redis'], ['b', 'Request B']],
  defaultVariant: 'reused',
  actions: [{ value: 'reused', label: 'Connection reused' }, { value: 'closed', label: 'Connection closed' }],
  height: { small: 118, large: 96 },
  variants: {
    reused: {
      items: [...askBowl,
        { mark: 'a', at: 0.34, label: 'connection back in the pool', anchor: 'start' },
        { link: ['b', 'redis'], at: 0.56, colour: SLOT },
        { mark: 'b', at: 0.48, label: 'borrows A’s connection', anchor: 'end' },
        { link: ['redis', 'b'], at: 0.4, to: 0.82, colour: STALE },
        { event: 'b', at: 0.82, label: 'bowl card', colour: STALE },
      ],
      outcome: ['Request B reads the bowl’s late reply as its own', 'B gets the bowl’s card'],
    },
    closed: {
      items: [...askBowl,
        { mark: 'a', at: 0.34, label: 'connection closed', anchor: 'start' },
        { link: ['b', 'redis'], at: 0.56, colour: SLOT },
        { mark: 'b', at: 0.48, label: 'opens a new connection', anchor: 'end' },
        { link: ['redis', 'b'], at: 0.62, to: 0.82, colour: GOOD },
        { event: 'b', at: 0.82, label: 'mug card', colour: GOOD },
      ],
      outcome: ['The late reply has nowhere to go; B gets the mug', 'B gets the mug’s card'],
    },
  },
  alts: {
    reused: 'Request A sends GET for the bowl to a Redis that has stalled, gives up after 10 milliseconds and puts its connection back in the pool. Redis wakes and sends the bowl’s card down that connection. Request B borrows the same connection, sends GET for the mug, and reads the bowl’s card as its answer.',
    closed: 'Request A sends GET for the bowl to a stalled Redis, gives up after 10 milliseconds, and its connection is closed. When Redis wakes, the bowl’s reply has nowhere to go and is dropped. Request B uses a fresh connection, sends GET for the mug and gets the mug’s card.',
  },
  textAlternative: 'Connection reused: request A sends GET for the bowl to a stalled Redis, gives up after 10 milliseconds and puts its connection back in the pool. Redis wakes and sends the bowl’s card down that connection, and request B, which borrowed it to ask for the mug, reads the bowl’s card as its own answer. Connection closed: A’s connection is closed when it gives up, so the late reply is dropped, and B gets the mug’s card on a fresh connection.',
  caption: 'Request A gives up on the bowl’s card; request B then asks for the mug. What B reads depends on what happened to A’s connection.',
});

