// Timeline figures for Operating a cache, drawn with Freshness and invalidation's lane
// renderer (imported unchanged): a delete lost at failover (lostdelete), what a restart
// restores (restart) and a failover between regions (regions). Clocks illustrate order,
// not measured durations.
import { laneScene, STALE, GOOD } from '../freshness/lanes.mjs';

const UPDATE = '--c2', READ = '--c1', DISK = '--c3', ARRIVE = '--c1', REFILL = '--c3';

// ---- A delete the promoted replica never heard ---------------------------------------
const lostBase = [
  { event: 'old', at: 0.06, label: 'SET £20', colour: GOOD },
  { bar: 'old', from: 0.06, to: 0.66, colour: GOOD, opacity: 0.6 },
  { link: ['old', 'new'], at: 0.12, colour: '--muted' },
  { bar: 'new', from: 0.12, to: 0.46, colour: GOOD, opacity: 0.6 },
  { event: 'new', at: 0.24, label: 'split: promoted', colour: '--muted' },
  { event: 'server', at: 0.46, label: '£22 commits', colour: UPDATE },
  { link: ['server', 'old'], at: 0.62, colour: UPDATE },
  { event: 'old', at: 0.68, label: 'DEL → 1', colour: UPDATE },
];
export const lostdelete = laneScene({
  title: 'A delete lost at failover',
  lanes: [['old', 'Old primary'], ['new', 'Replica, promoted'], ['server', 'Server']],
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'After the failover' }, { value: 'replay', label: 'Replay the outbox' }],
  variants: {
    none: {
      items: [...lostBase,
        { bar: 'new', from: 0.46, to: 1, colour: STALE, label: '£20' },
        { link: ['server', 'new'], at: 0.8, colour: READ },
        { event: 'server', at: 0.88, label: 'reads £20', colour: STALE },
      ],
      outcome: ['The new primary never heard the delete, and serves £20', 'The new primary serves £20'],
    },
    replay: {
      items: [...lostBase,
        { bar: 'new', from: 0.46, to: 0.76, colour: STALE, label: '£20' },
        { link: ['server', 'new'], at: 0.76, colour: UPDATE },
        { event: 'new', at: 0.8, label: 'replay DEL', colour: UPDATE },
        { link: ['server', 'new'], at: 0.9, colour: READ },
        { event: 'server', at: 0.92, label: 'miss: £22', colour: GOOD },
      ],
      outcome: ['Replaying recent outbox deletes removes the £20 card', 'The replayed delete removes £20'],
    },
  },
  alts: {
    none: 'The old primary saves the mug’s £20 card and copies it to the replica. A network split separates them and the replica is promoted on its own; its £20 card is still right. The price then commits at £22, which makes the card out of date, and the server’s delete reaches only the old primary, which reports one key deleted. The server then reads from the new primary, which never received the delete, and gets £20, which it can serve for up to 30 seconds.',
    replay: 'The same failover, but after it a job replays the deletes from the outbox rows of the last minute against the new primary. The replayed delete removes the £20 card, so the next read misses and builds £22.',
  },
  textAlternative: 'After the failover: the old primary saves £20 and copies it to the replica; the replica is promoted alone during a network split, still holding the right price; the price commits at £22 and the delete reaches only the old primary; the new primary still holds £20 and serves it. Replay the outbox: after the failover, recent deletes from the outbox are sent to the new primary, the £20 card is removed, and the next read builds £22.',
  caption: 'The mug’s card through a failover in which the replica is promoted on the far side of a network split, as on the test machine.',
  height: { large: 96, small: 116 },
});

// ---- What a restart restores ----------------------------------------------------------
const restartBase = [
  { bar: 'redis', from: 0, to: 0.2, colour: GOOD, label: '£20 card' },
  { event: 'redis', at: 0.2, label: 'killed', colour: STALE },
];
export const restart = laneScene({
  title: 'What a restart restores',
  lanes: [['redis', 'Redis'], ['disk', 'On disk'], ['price', 'Price change']],
  defaultVariant: 'aof',
  actions: [{ value: 'none', label: 'No persistence' }, { value: 'snapshot', label: 'Snapshot' }, { value: 'aof', label: 'Append-only file' }],
  variants: {
    none: {
      items: [...restartBase,
        { mark: 'disk', at: 0.15, label: 'nothing saved' },
        { event: 'price', at: 0.45, label: '£22, DEL fails', colour: STALE },
        { event: 'redis', at: 0.56, label: 'restarts empty', colour: '--muted' },
        { event: 'redis', at: 0.9, label: 'miss: £22', colour: GOOD },
      ],
      outcome: ['Empty after the restart; the next read builds £22', 'Empty; the next read builds £22'],
    },
    snapshot: {
      items: [...restartBase,
        { event: 'disk', at: 0.12, label: 'snapshot', colour: DISK },
        { bar: 'disk', from: 0.12, to: 1, colour: DISK, opacity: 0.35 },
        { skip: 0.37, label: '31 s pass' },
        { event: 'redis', at: 0.5, label: 'loads 1,000', colour: DISK },
        { event: 'redis', at: 0.84, label: '1,000 expired', colour: '--muted' },
      ],
      outcome: ['The snapshot loads, and every card in it has already expired', 'Every restored card has expired'],
    },
    aof: {
      items: [...restartBase,
        { bar: 'disk', from: 0.04, to: 1, colour: DISK, opacity: 0.35, label: 'every write logged', labelColour: DISK },
        { event: 'price', at: 0.45, label: '£22, DEL fails', colour: STALE },
        { event: 'redis', at: 0.62, label: 'replays file', colour: DISK },
        { bar: 'redis', from: 0.62, to: 1, colour: STALE, label: '£20, 25 s left' },
      ],
      outcome: ['The file brings back the £20 card whose delete was missed', 'The £20 card comes back'],
    },
  },
  alts: {
    none: 'Redis holds the mug’s £20 card and is killed. Nothing was saved to disk. The price changes to £22, and its delete fails because Redis is down. Redis restarts empty, so the next read misses and builds £22.',
    snapshot: 'Redis saves a snapshot of 1,000 cards, each with a 30-second life, and is then killed. When it restarts 31 seconds later, it loads all 1,000 and every one has already expired, because expiry is stored as a moment in time.',
    aof: 'Redis logs every write to an append-only file. It holds the mug’s £20 card and is killed. The price changes to £22, and its delete fails because Redis is down. When Redis restarts, it replays the file and the £20 card is back, with 25 seconds left to live.',
  },
  textAlternative: 'No persistence: Redis is killed, the delete for the £22 price fails, Redis restarts empty, and the next read builds £22. Snapshot: 1,000 cards with 30-second lives are saved, Redis is killed and restarts 31 seconds later, and all 1,000 are loaded already expired. Append-only file: the £20 card is logged, Redis is killed, the delete for £22 fails, and replaying the file brings the £20 card back with 25 seconds left.',
  caption: 'The mug’s card through a Redis restart with each kind of persistence, as observed on the test machine.',
  height: { large: 96, small: 116 },
});

// ---- Failing over between regions ------------------------------------------------------
const regionReturn = [
  { event: 'home', at: 0.3, label: 'region fails', colour: STALE },
  { bar: 'home', from: 0.3, to: 0.74, colour: '--muted', opacity: 0.25 },
  { event: 'home', at: 0.8, label: 'caught up, emptied', colour: UPDATE },
  { bar: 'home', from: 0.86, to: 1, colour: GOOD },
];
export const regions = laneScene({
  title: 'Failing over between regions',
  lanes: [['home', 'Home region'], ['second', 'Second cache'], ['builds', 'Second builds']],
  defaultVariant: 'standby',
  actions: [{ value: 'standby', label: 'Standby region' }, { value: 'both', label: 'Both serving, same cards' }, { value: 'other', label: 'Both serving, other currencies' }],
  variants: {
    both: {
      items: [
        { bar: 'home', from: 0, to: 0.3, colour: GOOD, label: 'serving' },
        ...regionReturn,
        { bar: 'second', from: 0, to: 1, colour: GOOD, label: 'warm with the same cards' },
        { bar: 'builds', from: 0, to: 0.3, colour: '--db', label: 'about 210' },
        { bar: 'builds', from: 0.3, to: 1, colour: '--db', label: 'about 260: twice the traffic' },
      ],
      outcome: ['A warm region takes twice the traffic for little extra work', 'A warm region copes'],
    },
    other: {
      items: [
        { bar: 'home', from: 0, to: 0.3, colour: GOOD, label: 'serving' },
        ...regionReturn,
        { bar: 'second', from: 0, to: 0.3, colour: GOOD, label: 'own cards' },
        { event: 'second', at: 0.3, label: 'new keys arrive', colour: ARRIVE },
        { bar: 'second', from: 0.36, to: 0.48, colour: REFILL },
        { bar: 'second', from: 0.48, to: 0.58, colour: GOOD },
        { bar: 'second', from: 0.58, to: 1, colour: GOOD, label: 'warm: both' },
        { bar: 'builds', from: 0, to: 0.3, colour: '--db', label: 'about 210' },
        { bar: 'builds', from: 0.3, to: 0.48, colour: '--db', label: 'at 1,000' },
        { bar: 'builds', from: 0.48, to: 0.58, colour: '--db' },
        { bar: 'builds', from: 0.58, to: 1, colour: '--db', label: 'about 420' },
      ],
      outcome: ['Different keys: the arriving share starts cold', 'The arriving share starts cold'],
    },
    standby: {
      items: [
        { bar: 'home', from: 0, to: 0.3, colour: GOOD, label: 'serving' },
        ...regionReturn,
        { bar: 'second', from: 0, to: 0.3, colour: '--muted', opacity: 0.3, label: 'standby: empty', labelColour: '--muted' },
        { event: 'second', at: 0.3, label: 'all traffic', colour: ARRIVE },
        { bar: 'second', from: 0.36, to: 0.48, colour: REFILL },
        { bar: 'second', from: 0.48, to: 0.58, colour: GOOD },
        { bar: 'second', from: 0.58, to: 1, colour: GOOD, label: 'warm' },
        { bar: 'builds', from: 0.3, to: 0.48, colour: '--db', label: 'at 1,000' },
        { bar: 'builds', from: 0.48, to: 0.58, colour: '--db' },
        { bar: 'builds', from: 0.58, to: 1, colour: '--db', label: 'about 260' },
      ],
      outcome: ['The standby region begins its failover with a cold cache', 'The standby starts cold'],
    },
  },
  alts: {
    standby: 'The home region serves customers and then fails. The second region’s cache has been a standby serving nobody, so it is empty when all the traffic arrives; for the few seconds the cache takes to refill, its builds sit at the fill limit of 1,000 and the requests above the limit are refused, and then builds settle at about 260 a second. When the home region returns, its database replica catches up and its cache is emptied before it takes traffic again.',
    both: 'Both regions serve customers every day in the same languages and currencies, so the second region’s cache is warm with the cards the arriving customers want. When the home region fails and its traffic moves across, builds in the second region rise only from about 210 to about 260 a second. When the home region returns, its database replica catches up and its cache is emptied before it takes traffic again.',
    other: 'Both regions serve customers every day, but in different currencies, so the cards the arriving customers want are under keys the second region has never held. Its cache is warm for its own customers and cold for the new ones: for a few seconds builds sit at the fill limit of 1,000 while those cards fill, then settle at about 420 a second, two sets of cards at about 210 each. When the home region returns, its database replica catches up and its cache is emptied before it takes traffic again.',
  },
  textAlternative: 'Standby region: the second region’s cache is empty when the home region fails, so it starts with a cold cache at twice the usual traffic, builds at the fill limit of 1,000 while it refills, then settles at about 260 a second. Both serving, same cards: the second region’s cache is already warm with the cards the arriving customers want, so taking twice the traffic raises builds only from about 210 to about 260 a second. Both serving, other currencies: the arriving customers want cards under keys the second region never held, so for their share the takeover is a cold start; builds sit at the limit while those cards fill, then settle at about 420. In every case, the home region’s database catches up and its cache is emptied before it serves again.',
  caption: 'North’s home region fails and the second region takes all its traffic, then the home region returns.',
  height: { large: 96, small: 116 },
});
