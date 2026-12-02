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

// ---- The late save, with a plain save and with a fill token ------------------------
const lateBase = [
  { bar: 'db', from: 0, to: 0.34, colour: DB, opacity: 0.45, label: '£20' },
  { bar: 'db', from: 0.34, to: 1, colour: DB, label: '£22' },
  { event: 'update', at: 0.34, label: 'commit £22', colour: UPDATE }, { link: ['update', 'db'], at: 0.34, colour: UPDATE },
];
export const late = laneScene({
  title: 'A late save, without and with a fill token',
  lanes: [['fill', 'A slow fill'], ['update', 'Price change'], ['db', 'Database'], ['cache', 'Cache'], ['next', 'Next reader']],
  defaultVariant: 'plain',
  actions: [{ value: 'plain', label: 'Plain save' }, { value: 'token', label: 'Fill token' }],
  variants: {
    plain: {
      items: [...lateBase,
        { link: ['fill', 'db'], at: 0.12, colour: READ }, { event: 'fill', at: 0.12, label: 'read £20', colour: READ },
        { link: ['update', 'cache'], at: 0.46, colour: UPDATE, dash: '3 4' }, { event: 'cache', at: 0.46, label: 'DEL', colour: UPDATE },
        { mark: 'cache', at: 0.46, label: 'nothing there' },
        { event: 'fill', at: 0.62, label: 'SET £20', colour: STALE }, { link: ['fill', 'cache'], at: 0.62, colour: READ, dash: '3 4' },
        { bar: 'cache', from: 0.62, to: 1, colour: STALE, label: '£20' },
        { link: ['next', 'cache'], at: 0.84, colour: READ }, { event: 'next', at: 0.84, label: 'hit £20', colour: STALE },
      ],
      outcome: ['The old £20 is cached after the change, for another 30 s', 'Old £20 cached for 30 s'],
    },
    token: {
      items: [...lateBase,
        { event: 'fill', at: 0.07, label: 'reserve', colour: READ }, { link: ['fill', 'cache'], at: 0.07, colour: READ },
        { bar: 'cache', from: 0.07, to: 0.46, colour: MUTED, opacity: 0.5, label: 'filling:A', labelColour: MUTED, dash: '3 4' },
        { link: ['fill', 'db'], at: 0.32, colour: READ }, { event: 'fill', at: 0.32, label: 'read £20', colour: READ },
        { link: ['update', 'cache'], at: 0.46, colour: UPDATE, dash: '3 4' }, { event: 'cache', at: 0.46, label: 'DEL', colour: UPDATE },
        { mark: 'cache', at: 0.56, label: 'token gone' },
        { event: 'fill', at: 0.64, label: 'save: refused', colour: STALE }, { link: ['fill', 'cache'], at: 0.64, colour: READ, dash: '3 4' },
        { link: ['next', 'db'], at: 0.8, colour: READ }, { event: 'next', at: 0.8, label: 'miss → £22', colour: GOOD },
        { bar: 'cache', from: 0.86, to: 1, colour: GOOD, label: '£22' },
      ],
      outcome: ['The late save is refused, and the next reader fills £22', 'Save refused; next reader £22'],
    },
  },
  alts: {
    plain: 'A slow fill misses and reads £20. The price then commits at £22, and the delete finds nothing to remove. The fill saves its £20 card afterwards, and the next reader hits £20, which stays cached for another 30 seconds.',
    token: 'A slow fill misses and reserves the key with its fill token, then reads £20. The price commits at £22 and the delete removes the token. When the fill tries to save, its token is gone, so the save is refused. The next reader misses, reads £22 and saves it.',
  },
  textAlternative: 'Plain save: a slow fill misses and reads £20 just before the price commits at £22. The delete finds nothing to remove. The fill then saves £20, and the next reader hits the old price, cached for another 30 seconds. Fill token: the fill reserves the key with its fill token before reading £20. The delete after the commit removes that token, so when the fill tries to save, its token is gone and Redis refuses the save. The next reader misses, reads £22 and saves it.',
  caption: 'A fill reads the mug at £20 just before the price changes to £22, and saves after the delete. A fill token lives in the card’s own key, so the delete revokes it.',
});

// ---- A stuck database read and the fill slot -----------------------------------------
// One server, one fill slot. The database stops answering just after request A's read
// begins. Positions are fractions of an illustrative timeline, not to scale.
const stopped = (to = 1, label = 'stopped') => ({ bar: 'db', from: 0.14, to, colour: STALE, opacity: 0.35, label });
export const cutoff = laneScene({
  title: 'A stuck database read and the fill slot',
  lanes: [['a', 'Request A'], ['b', 'Request B'], ['c', 'Request C'], ['slot', 'Fill slot'], ['db', 'Database']],
  defaultVariant: 'server',
  actions: [{ value: 'server', label: 'Server’s limit only' }, { value: 'client', label: 'Client’s cut-off too' }],
  height: { small: 100, large: 74 },
  variants: {
    server: {
      items: [stopped(),
        { event: 'a', at: 0.1, label: 'read', colour: READ }, { link: ['a', 'db'], at: 0.1, colour: READ },
        { bar: 'slot', from: 0.1, to: 1, colour: SLOT, label: 'held by A' },
        { mark: 'a', at: 0.42, label: 'statement_timeout cannot fire' },
        { event: 'b', at: 0.3, label: 'refused', colour: STALE },
        { event: 'c', at: 0.52, label: 'refused', colour: STALE },
        { skip: 0.66, label: 'minutes pass' },
        { event: 'a', at: 0.86, label: 'still waiting', colour: STALE },
      ],
      outcome: ['One stuck read holds the only slot for minutes; every other fill is refused', 'Stuck read holds the slot: all refused'],
    },
    client: {
      items: [stopped(0.66),
        { event: 'a', at: 0.1, label: 'read', colour: READ }, { link: ['a', 'db'], at: 0.1, colour: READ },
        { bar: 'slot', from: 0.1, to: 0.36, colour: SLOT, label: 'A' },
        { event: 'a', at: 0.4, label: 'cut off', colour: STALE },
        { event: 'b', at: 0.42, label: 'read', colour: READ }, { link: ['b', 'db'], at: 0.42, colour: READ }, { bar: 'slot', from: 0.42, to: 0.66, colour: SLOT, label: 'B' },
        { event: 'b', at: 0.7, label: 'cut off', colour: STALE },
        { mark: 'db', at: 0.93, label: 'answers again', anchor: 'end' },
        { event: 'c', at: 0.76, label: 'read', colour: READ }, { link: ['c', 'db'], at: 0.78, colour: READ }, { bar: 'slot', from: 0.78, to: 0.84, colour: SLOT, label: 'C' },
        { event: 'c', at: 0.92, label: 'card', colour: GOOD },
      ],
      outcome: ['Each stuck read frees the slot at 50 ms; then cards flow again', 'Slot freed at 50 ms; then cards again'],
    },
  },
  alts: {
    server: 'The database stops answering just after request A’s read begins. PostgreSQL’s own statement timeout cannot fire on a stopped server, so A waits, holding the server’s only fill slot. Requests B and C find the slot taken and are refused. Minutes later, A is still waiting.',
    client: 'The same stopped database, with the client’s own cut-off. At 50 milliseconds the client shuts A’s connection, A gets the fallback and gives the slot back. Request B takes the slot and is cut off in its turn. When the database answers again, request C takes the slot, reads and gets its card.',
  },
  textAlternative: 'Server’s limit only: the database stops just after request A’s read begins; PostgreSQL’s statement timeout cannot fire on a stopped server, so A holds the server’s only fill slot for minutes, and every other request is refused. Client’s cut-off too: the client shuts A’s connection at its 50 millisecond limit, so A gets the fallback and the slot is free again; B is cut off in its turn, and once the database answers again, C reads and gets its card.',
  caption: 'PostgreSQL stops answering in the middle of a read. A limit that only the server enforces never fires, and the stuck read keeps the server’s only fill slot; a limit the client enforces frees it at 50 ms.',
});
