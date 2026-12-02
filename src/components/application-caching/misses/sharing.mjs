// Sharing one fill: on one server (coalesce), with a deadline (deadline), across servers
// with the fill token (lease), when the token runs out (leaseexpiry), and one token against a
// separate lock (onetoken). Clocks illustrate order and proportion; the token sequences
// follow evidence/lab-output.txt, section 3.
import { laneScene } from './lanes.mjs';

// A request is an ink dot: its outcome, not its arrival, decides whether it is a miss.
const DB = '--db', TOKEN = '--c2', CARD = '--cache', BAD = '--miss', ASK = '--ink';
const wait = (lane, from, to) => ({ bar: lane, from, to, colour: '--muted', h: 3, opacity: 0.8 });

// ---- One fill per key on one server ----------------------------------------------------
const coalesceBase = [
  { dot: 'r2', at: 4, colour: ASK }, wait('r2', 4.4, 20.4), { mark: 'r2', at: 9, label: 'joins' },
  { dot: 'r3', at: 8, colour: ASK }, wait('r3', 8.4, 20.4), { mark: 'r3', at: 13, label: 'joins' },
  { dot: 'r4', at: 12, colour: ASK }, wait('r4', 12.4, 20.4), { mark: 'r4', at: 17, label: 'joins' },
  { bar: 'db', from: 0.4, to: 20.4, colour: DB, label: 'one build' },
  { event: 'r2', at: 22, label: 'card', colour: CARD }, { event: 'r3', at: 22, label: 'card', colour: CARD }, { event: 'r4', at: 22, label: 'card', colour: CARD },
  { mark: 'table', at: 26, label: 'entry removed' },
];
export const coalesce = laneScene({
  title: 'One fill per key on one server',
  lanes: [['table', 'Fills in progress'], ['r1', 'Request 1'], ['r2', 'Request 2'], ['r3', 'Request 3'], ['r4', 'Request 4'], ['db', 'Database']],
  span: 30, axis: [0, 10, 20, 30],
  defaultVariant: 'share',
  actions: [{ value: 'share', label: 'Callers share the fill' }, { value: 'leaves', label: 'The first caller leaves' }],
  variants: {
    share: {
      items: [
        { bar: 'table', from: 0.4, to: 20.4, colour: TOKEN, label: 'card:north:mug' },
        { dot: 'r1', at: 0, colour: ASK }, wait('r1', 0.4, 20.4), { mark: 'r1', at: 6, label: 'starts the fill' },
        ...coalesceBase,
        { event: 'r1', at: 22, label: 'card', colour: CARD },
      ],
      outcome: ['Four callers, one database build', 'Four callers, one build'],
    },
    leaves: {
      items: [
        { bar: 'table', from: 0.4, to: 20.4, colour: TOKEN, label: 'card:north:mug' },
        { dot: 'r1', at: 0, colour: ASK }, wait('r1', 0.4, 6), { event: 'r1', at: 6, label: 'page closed', colour: BAD },
        { mark: 'db', at: 14, label: 'carries on', below: false },
        ...coalesceBase,
      ],
      outcome: ['The fill outlives the caller that started it', 'The fill outlives its first caller'],
    },
  },
  alts: {
    share: 'Request 1 misses and starts a fill, which the server records in its table of fills in progress. Requests 2, 3 and 4 miss a few milliseconds later, find the entry and wait for it instead of reading. The one database build finishes at about 20 ms, all four get the card, and the entry is removed.',
    leaves: 'Request 1 starts the fill, then its page is closed at 6 ms. The fill is not cancelled, because requests 2, 3 and 4 are waiting on it. It finishes at about 20 ms and all three get the card.',
  },
  textAlternative: 'Callers share the fill: the first request to miss starts a fill and records it in the server’s table of fills in progress; three later requests find the entry and wait. One database build serves all four, and the entry is removed when it finishes. The first caller leaves: the same, except that the first request’s page is closed after 6 ms. The fill carries on for the other three.',
  caption: 'Four requests on one server miss the mug’s card within 12 ms. The first starts a fill and records it; the others find the record and wait for that fill instead of starting their own.',
});

// ---- Bounding the wait -----------------------------------------------------------------
// One server: request 1 starts the fill, requests 2 and 3 join it. Each has its own 100 ms
// limit; the build's database read is cut off at 50 ms.
const deadline = (lane, at) => [{ ticks: lane, from: at, to: at, every: 1, colour: '--muted' }, { mark: lane, at, label: 'limit' }];
export const deadlineScene = laneScene({
  title: 'Bounding the wait',
  lanes: [['r1', 'Request 1'], ['r2', 'Request 2'], ['r3', 'Request 3'], ['db', 'Database']],
  span: 220, axis: [0, 50, 100, 150, 200],
  defaultVariant: 'quick',
  actions: [{ value: 'quick', label: 'Fill in time' }, { value: 'slow', label: 'Fill too slow' }],
  variants: {
    quick: {
      items: [
        // The 'card' chips sit just after 40 ms, so they leave the arrival dots visible.
        { dot: 'r1', at: 0, colour: ASK }, wait('r1', 2, 40), ...deadline('r1', 100), { event: 'r1', at: 48, label: 'card', colour: CARD },
        { dot: 'r2', at: 15, colour: ASK }, wait('r2', 17, 40), ...deadline('r2', 115), { event: 'r2', at: 48, label: 'card', colour: CARD },
        { dot: 'r3', at: 30, colour: ASK }, wait('r3', 32, 40), ...deadline('r3', 130), { event: 'r3', at: 48, label: 'card', colour: CARD },
        { bar: 'db', from: 0.5, to: 40, colour: DB, label: 'build: 40 ms' },
        { event: 'db', at: 54, label: 'saved', colour: CARD },
      ],
      outcome: ['The fill lands at 40 ms, inside every limit', 'Card at 40 ms, inside every limit'],
    },
    slow: {
      items: [
        { dot: 'r1', at: 0, colour: ASK }, wait('r1', 2, 50), { event: 'r1', at: 50, label: 'fallback', colour: TOKEN },
        { dot: 'r2', at: 20, colour: ASK }, wait('r2', 22, 50), { event: 'r2', at: 50, label: 'fallback', colour: TOKEN },
        { dot: 'r3', at: 130, colour: ASK }, wait('r3', 132, 180), { mark: 'r3', at: 155, label: 'starts it again' },
        { bar: 'db', from: 0.5, to: 50, colour: BAD, label: 'too slow', opacity: 0.8 },
        { event: 'db', at: 62, label: 'cut off', colour: BAD },
        { bar: 'db', from: 130.5, to: 180, colour: BAD, opacity: 0.8 },
        { event: 'db', at: 192, label: 'cut off', colour: BAD },
      ],
      outcome: ['Cut off at 50 ms: nothing saved, and the next miss starts over', 'Cut off: nothing saved'],
    },
  },
  alts: {
    quick: 'Three requests on one server miss at 0, 15 and 30 ms and wait on one fill, each with a 100 ms limit of its own. The build takes 40 ms, inside its 50 ms database limit, so all three get the card inside their limits.',
    slow: 'The database has slowed and the build needs more than its 50 ms limit. Its read is cut off at 50 ms and it saves nothing; the two requests waiting on it get the failure at once and show their fallback. A request arriving at 130 ms misses again and starts the same build over, and it is cut off again at 180 ms.',
  },
  textAlternative: 'Fill in time: three requests wait on one fill, each with its own 100 ms limit; the build takes 40 ms and all three get the card. Fill too slow: the build would take longer than its 50 ms database limit, so it is cut off and nothing is saved; the waiting requests get the failure straight away and show their fallback, and the next request to arrive starts the same build again.',
  caption: 'Each waiter has its own 100 ms limit, and the build’s database read has one of 50 ms. A build cut off at its limit saves nothing; its waiters get their fallback at once, and the next caller starts it over.',
});

// ---- The fill token across servers ------------------------------------------------------
const servers = [['s1', 0], ['s2', 4], ['s3', 8], ['s4', 12]];
export const lease = laneScene({
  title: 'The fill token across servers',
  lanes: [['redis', 'card:north:mug'], ['s1', 'Server 1'], ['s2', 'Server 2'], ['s3', 'Server 3'], ['s4', 'Server 4']],
  span: 40, axis: [0, 10, 20, 30, 40],
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'No token' }, { value: 'lease', label: 'Fill token' }],
  variants: {
    none: {
      items: [
        { mark: 'redis', at: 6, label: 'empty' },
        { bar: 'redis', from: 20.4, to: 40, colour: CARD, label: '£20 card' },
        ...servers.flatMap(([s, at]) => [{ dot: s, at, colour: ASK }, { bar: s, from: at + 0.4, to: at + 20.4, colour: DB }]),
        { mark: 's1', at: 10, label: 'reads the database' },
      ],
      outcome: ['Four servers miss: four database reads', 'Four misses, four reads'],
    },
    lease: {
      items: [
        { bar: 'redis', from: 0.4, to: 20.4, colour: TOKEN, label: 'filling:7f3a…' },
        { bar: 'redis', from: 20.4, to: 40, colour: CARD, label: '£20 card' },
        { dot: 's1', at: 0, colour: ASK }, { bar: 's1', from: 0.4, to: 20.4, colour: DB }, { mark: 's1', at: 10, label: 'reserved: reads' },
        { dot: 's2', at: 4, colour: ASK }, { ticks: 's2', from: 4.4, to: 19.4, every: 5 }, { event: 's2', at: 24.4, label: 'hit', colour: CARD }, { mark: 's2', at: 12, label: 'sees filling: waits' },
        { dot: 's3', at: 8, colour: ASK }, { ticks: 's3', from: 8.4, to: 18.4, every: 5 }, { event: 's3', at: 23.4, label: 'hit', colour: CARD },
        { dot: 's4', at: 12, colour: ASK }, { ticks: 's4', from: 12.4, to: 17.4, every: 5 }, { event: 's4', at: 22.4, label: 'hit', colour: CARD },
      ],
      outcome: ['Four servers miss: one database read', 'Four misses, one read'],
    },
  },
  alts: {
    none: 'The mug’s card has expired. Four servers miss it 4 ms apart, and each reads the database for 20 ms and saves its own copy: four database reads.',
    lease: 'Server 1 misses first and reserves the key with its fill token, filling:7f3a…, then reads the database. Servers 2, 3 and 4 miss, find the token, and look again every 5 ms. When server 1 saves the card at about 20 ms, their next look is a hit: one database read.',
  },
  textAlternative: 'No token: four servers miss the mug’s card a few milliseconds apart, and each reads the database. Fill token: the first server to miss writes its fill token into the card’s key, only if the key is empty, and reads the database. The other servers find the token, wait and look again every 5 ms, and hit once the card is saved. Four misses become one database read.',
  caption: 'Four servers miss the mug’s card. With the fill token, the first reserves the key; the others see its token, look again every few milliseconds, and hit once the card is saved.',
});

// ---- When a fill token runs out ---------------------------------------------------------
export const leaseexpiry = laneScene({
  title: 'When a fill token runs out',
  lanes: [['redis', 'card:north:mug'], ['A', 'Server A'], ['B', 'Server B'], ['C', 'Server C']],
  span: 300, axis: [0, 100, 200, 300],
  defaultVariant: 'stall',
  actions: [{ value: 'stall', label: 'Holder stalls' }, { value: 'crash', label: 'Holder dies' }, { value: 'fails', label: 'Holder’s read fails' }],
  variants: {
    stall: {
      items: [
        { bar: 'redis', from: 0, to: 200, colour: TOKEN, label: 'filling:A' },
        { vline: 200, label: 'token lapses', anchor: 'end' },
        { bar: 'redis', from: 210, to: 230, colour: TOKEN, label: 'filling:B', phone: 'B' },
        { bar: 'redis', from: 230, to: 300, colour: CARD },
        { dot: 'A', at: 0, colour: ASK }, { bar: 'A', from: 1, to: 40, colour: DB }, { bar: 'A', from: 40, to: 250, colour: '--muted', h: 4 },
        { mark: 'A', at: 20, label: 'reads', anchor: 'start' }, { mark: 'A', at: 120, label: 'stalls' },
        { event: 'A', at: 278, label: 'save refused', colour: BAD },
        { dot: 'B', at: 205, colour: ASK }, { bar: 'B', from: 210, to: 230, colour: DB }, { mark: 'B', at: 212, label: 'new token: reads', phone: 'reads', anchor: 'start' },
        { dot: 'C', at: 262, colour: ASK }, { event: 'C', at: 284, label: 'hit', colour: CARD },
      ],
      outcome: ['Two reads, one saved card: wasted work, never a wrong one', 'Two reads, one saved card'],
    },
    crash: {
      items: [
        { bar: 'redis', from: 0, to: 200, colour: TOKEN, label: 'filling:A' },
        { vline: 200, label: 'token lapses', anchor: 'end' },
        { bar: 'redis', from: 210, to: 230, colour: TOKEN, label: 'filling:C', phone: 'C' },
        { bar: 'redis', from: 230, to: 300, colour: CARD },
        { dot: 'A', at: 0, colour: ASK }, { event: 'A', at: 30, label: 'dies', colour: BAD },
        { dot: 'B', at: 20, colour: ASK }, { ticks: 'B', from: 25, to: 115, every: 10 }, { event: 'B', at: 120, label: 'fallback', colour: TOKEN }, { mark: 'B', at: 70, label: 'waits' },
        { dot: 'C', at: 210, colour: ASK }, { bar: 'C', from: 211, to: 230, colour: DB }, { event: 'C', at: 258, label: 'saved', colour: CARD }, { mark: 'C', at: 195, label: 'takes over after the lapse', phone: 'takes over', anchor: 'end' },
      ],
      outcome: ['B falls back at its limit; C fills once the token lapses', 'B falls back; C takes over'],
    },
    fails: {
      items: [
        { bar: 'redis', from: 0, to: 52, colour: TOKEN, label: 'filling:A', phone: 'A' },
        { bar: 'redis', from: 56, to: 78, colour: TOKEN, label: 'filling:B', phone: 'B' },
        { bar: 'redis', from: 78, to: 300, colour: CARD, label: 'B’s card', labelAt: 150, phone: '' },
        { dot: 'A', at: 0, colour: ASK }, { bar: 'A', from: 1, to: 50, colour: BAD, opacity: 0.8 }, { mark: 'A', at: 54, label: 'read fails at 50 ms: releases at once', phone: 'fails: releases', anchor: 'start' },
        { dot: 'B', at: 20, colour: ASK }, { ticks: 'B', from: 25, to: 55, every: 10 }, { bar: 'B', from: 57, to: 77, colour: DB }, { mark: 'B', at: 80, label: 'finds the key empty, takes over, saves', phone: 'takes over', anchor: 'start' },
        { dot: 'C', at: 210, colour: ASK }, { event: 'C', at: 232, label: 'hit', colour: CARD },
      ],
      outcome: ['A gives its token back at once; B fills without waiting it out', 'A releases; B fills at once'],
    },
  },
  alts: {
    stall: 'Server A reserves the key with a 200 ms fill token, reads, then stalls. The token lapses at 200 ms. Server B misses, reserves the key with its own token, reads and saves its card at 230 ms. When A finally tries to save at 250 ms, its token has gone and the save is refused. Server C then hits B’s card. Two reads, one saved card.',
    crash: 'Server A reserves the key with a 200 ms fill token and dies. Server B misses, finds A’s token and looks again every few milliseconds, then reaches its own 100 ms limit and takes its fallback. The token lapses at 200 ms; server C misses, finds the key empty, reserves it, reads and saves the card.',
    fails: 'Server A reserves the key, but its database read fails at its 50 ms limit. A deletes its own token at once. Server B, which has been waiting, finds the key empty on its next look, reserves it itself, reads and saves the card at about 78 ms. Server C later hits it.',
  },
  textAlternative: 'Holder stalls: the holder’s token lapses while it is still working, a second server reserves the key and fills the card, and the first holder’s late save is refused because its token has gone. Two database reads, one saved card, no wrong price. Holder dies: the waiting server keeps finding the dead holder’s token until its own 100 ms limit, then takes its fallback. Once the token lapses, the next server to miss takes over and fills the card. Holder’s read fails: the holder gives its token back at once, and a waiting server reserves the key on its next look and fills the card.',
  caption: 'A fill token is a right to fill that runs out by itself. If the holder stalls past it, a second fill starts; if the holder dies, waiters fall back until it lapses; if its read fails, it gives the token back and a waiter takes over.',
});

// ---- One token, or a separate lock -----------------------------------------------------
export const onetoken = laneScene({
  title: 'One token, or a separate lock',
  lanes: [['key', 'card:north:mug'], ['lock', 'lock:card:north:mug'], ['A', 'Server A'], ['W', 'Price change'], ['B', 'Server B']],
  span: 100, axis: null, labelWidth: 200,
  defaultVariant: 'lock',
  actions: [{ value: 'lock', label: 'Separate lock' }, { value: 'token', label: 'One token' }],
  gap: { large: 74, small: 90 },
  variants: {
    lock: {
      items: [
        { bar: 'lock', from: 8, to: 66, colour: '--c3', label: 'held by A' },
        { mark: 'key', at: 20, label: 'empty' },
        { bar: 'key', from: 66, to: 100, colour: BAD, label: '£20 for 30 s' },
        { event: 'A', at: 8, label: 'locks', colour: '--c3' }, { event: 'A', at: 32, label: 'reads £20', colour: DB }, { event: 'A', at: 66, label: 'SET £20', colour: BAD },
        { event: 'W', at: 38, label: 'commit £22', colour: DB }, { event: 'W', at: 60, label: 'DEL', colour: '--c1' },
        { mark: 'key', at: 50, label: 'nothing to delete', phoneAt: 62, phoneAnchor: 'end' },
        { event: 'B', at: 14, label: 'waits', colour: '--muted' }, { ticks: 'B', from: 24, to: 64, every: 8 }, { event: 'B', at: 86, label: 'hit: £20', colour: BAD },
      ],
      outcome: ['The lock saved a read, but £20 is back for 30 s', 'Lock: old £20 back for 30 s'],
    },
    token: {
      items: [
        { bar: 'key', from: 8, to: 60, colour: TOKEN, label: 'filling:A' },
        { bar: 'key', from: 70, to: 80, colour: TOKEN, label: 'filling:B', phone: 'B' },
        { bar: 'key', from: 80, to: 100, colour: CARD, label: '£22', labelAt: 91, phone: '' },
        { mark: 'lock', at: 50, label: 'no separate lock' },
        { event: 'A', at: 8, label: 'token', colour: TOKEN }, { event: 'A', at: 32, label: 'reads £20', colour: DB }, { event: 'A', at: 68, label: 'save refused', colour: BAD },
        { event: 'W', at: 38, label: 'commit £22', colour: DB }, { event: 'W', at: 60, label: 'DEL', colour: '--c1' },
        { event: 'B', at: 14, label: 'waits', colour: '--muted' }, { ticks: 'B', from: 24, to: 64, every: 8 }, { event: 'B', at: 84, label: 'reads £22, saves', phone: 'saves £22', colour: CARD },
      ],
      outcome: ['One token: A’s £20 is refused and B saves £22', 'Token: £20 refused, £22 saved'],
    },
  },
  alts: {
    lock: 'Server A takes a separate lock key and reads £20; server B finds the lock taken and waits. The price commits at £22 and the delete removes the card’s key, which is empty, leaving the lock alone. A then saves its £20 card with a plain SET, and B, looking again, hits the £20 card, which stays for 30 seconds.',
    token: 'Server A reserves the card’s own key with its fill token and reads £20; server B sees the token and waits. The price commits at £22 and the delete removes the key, token and all. A’s save is refused because its token has gone. B looks again, finds nothing, reserves the key with its own token, reads £22 and saves it.',
  },
  textAlternative: 'Separate lock: the lock stops server B reading, but the delete after the price change finds nothing in the card’s key and leaves the lock alone, so server A’s plain save of £20 lands after it and stays for 30 seconds. One token: the token lives in the card’s key, so the delete removes it; A’s guarded save of £20 is refused, and B fills the key again with £22.',
  caption: 'A fill reads £20 just before the price changes to £22. A separate stampede lock stops the second read but not the late save; a token in the card’s own key, removed by the delete, stops both.',
});
