// Timeline figures for Caching with Redis, drawn with Freshness and invalidation's lanes
// (one lane per actor, revealed left to right, settling with the outcome on screen).
// The 59.8 s and the 10 ms are from the article's lab run; the lanes are not to scale.
import { laneScene, STALE, GOOD } from '../freshness/lanes.mjs';

// A request's own calls are blue; red (STALE) marks timeouts, refusals and the stale £20.
const DB = '--db', UPDATE = '--c2', READ = '--c1', MUTED = '--muted', SLOT = '--c3';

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

// ---- The late save, without and with a fill token ----------------------------------
const PRICE = [
  { bar: 'db', from: 0, to: 0.34, colour: DB, opacity: 0.45, label: '£20' },
  { bar: 'db', from: 0.34, to: 1, colour: DB, label: '£22' },
  { event: 'update', at: 0.34, label: 'commit £22', colour: UPDATE }, { link: ['update', 'db'], at: 0.34, colour: UPDATE },
  { event: 'update', at: 0.62, label: 'delete', colour: UPDATE }, { link: ['update', 'key'], at: 0.62, colour: UPDATE, dash: '3 4' },
  { link: ['fill', 'db'], at: 0.2, colour: READ },
];
export const lateSave = laneScene({
  title: 'A price change during a fill',
  lanes: [['update', 'Price update'], ['db', 'Database'], ['fill', 'Fill'], ['key', 'Mug’s key']],
  defaultVariant: 'sketch',
  actions: [{ value: 'sketch', label: 'Plain sketch' }, { value: 'token', label: 'With a fill token' }],
  height: { small: 104, large: 84 },
  variants: {
    sketch: {
      items: [...PRICE,
        { event: 'fill', at: 0.2, label: 'miss, read £20', colour: READ },
        { mark: 'update', at: 0.635, label: 'nothing to delete', anchor: 'start' },
        { event: 'fill', at: 0.76, label: 'save £20', colour: READ }, { link: ['fill', 'key'], at: 0.76, colour: READ },
        { bar: 'key', from: 0.76, to: 1, colour: STALE, label: '£20, 30 s' },
      ],
      outcome: ['The cache keeps £20 for 30 s; the database says £22', 'Cache £20 · database £22'],
    },
    token: {
      items: [...PRICE,
        { event: 'fill', at: 0.2, label: 'reserve, read £20', colour: READ },
        { bar: 'key', from: 0.2, to: 0.62, colour: MUTED, opacity: 0.4, label: 'filling:…', labelColour: MUTED, dash: '3 4' },
        { mark: 'key', at: 0.635, label: 'token gone', anchor: 'start' },
        { event: 'fill', at: 0.82, label: 'refused', colour: STALE }, { link: ['fill', 'key'], at: 0.82, colour: STALE, dash: '3 4' },
        { bar: 'key', from: 0.9, to: 1, colour: GOOD, label: '£22' },
      ],
      outcome: ['The late £20 is refused; the next request saves £22', 'Late £20 refused · next saves £22'],
    },
  },
  alts: {
    sketch: 'The mug’s card has expired. A request misses and reads £20 from the database. The price update commits £22, then deletes the mug’s key, which is empty, so nothing is deleted. The request then saves its £20 card, and the cache holds £20 for 30 seconds while the database says £22.',
    token: 'The same order of events with a fill token. The request writes its token into the mug’s key, then reads £20. The price update commits £22 and deletes the key, which removes the token. When the request tries to save £20, its token is gone and the save is refused. The next request reads £22 and saves it.',
  },
  textAlternative: 'Plain sketch: a request misses and reads £20; the price update commits £22 and deletes the mug’s key, which is still empty; the request then saves £20, and the cache holds the old price for 30 seconds. With a fill token: the request first writes its token into the key; the update’s delete removes the token; the request’s save of £20 is refused because its token is gone, and the next request reads and saves £22.',
  caption: 'The mug’s card has just expired when a request starts to fill it, and the price changes while the request is reading the database.',
});
