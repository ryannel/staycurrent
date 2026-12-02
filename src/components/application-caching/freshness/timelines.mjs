// Timeline figures for Freshness and invalidation. Each lists, lane by lane, what happens
// to the mug's price and its cached card; lanes.mjs draws and reveals them.
import { laneScene, STALE, GOOD } from './lanes.mjs';

const DB = '--db', UPDATE = '--c2', SECOND = '--c3', READ = '--c0';
const dbPrice = (change, before = '£20', after = '£22', lane = 'db') => [
  { bar: lane, from: 0, to: change, colour: DB, opacity: 0.45, label: before },
  { bar: lane, from: change, to: 1, colour: DB, label: after },
];

// Two price changes whose cache writes arrive out of order, against two deletes.
const writes = [
  { bar: 'db', from: 0, to: 0.14, colour: DB, opacity: 0.45, label: '£20' },
  { bar: 'db', from: 0.14, to: 0.3, colour: DB, opacity: 0.7, label: '£22' },
  { bar: 'db', from: 0.3, to: 1, colour: DB, label: '£23' },
  { event: 'a', at: 0.14, label: 'commit £22', colour: UPDATE }, { link: ['a', 'db'], at: 0.14, colour: UPDATE },
  { event: 'b', at: 0.3, label: 'commit £23', colour: SECOND }, { link: ['b', 'db'], at: 0.3, colour: SECOND },
  { bar: 'a', from: 0.24, to: 0.7, colour: UPDATE, opacity: 0.3 }, { mark: 'a', at: 0.47, label: 'paused' },
  { bar: 'cache', from: 0, to: 0.14, colour: GOOD, label: '£20' }, { bar: 'cache', from: 0.14, to: 0.56, colour: STALE, opacity: 0.85 },
];
export const update = laneScene({
  title: 'Writing the new value, or deleting',
  lanes: [['a', 'Request A'], ['b', 'Request B'], ['db', 'Database'], ['cache', 'Cache'], ['reads', 'Readers']],
  defaultVariant: 'write',
  actions: [{ value: 'write', label: 'Write the new value' }, { value: 'delete', label: 'Delete' }],
  variants: {
    write: {
      items: [...writes,
        { event: 'b', at: 0.56, label: 'SET £23', colour: SECOND }, { link: ['b', 'cache'], at: 0.56, colour: SECOND },
        { bar: 'cache', from: 0.56, to: 0.76, colour: GOOD, label: '£23' },
        { event: 'a', at: 0.76, label: 'SET £22', colour: UPDATE }, { link: ['a', 'cache'], at: 0.76, colour: UPDATE },
        { bar: 'cache', from: 0.76, to: 1, colour: STALE, label: '£22' },
        { link: ['reads', 'cache'], at: 0.9, colour: READ }, { event: 'reads', at: 0.9, label: 'hit £22', colour: STALE },
      ],
      outcome: ['Cache £22, database £23, for the next 30 s', 'Cache £22, database £23'],
    },
    delete: {
      items: [...writes,
        { event: 'b', at: 0.56, label: 'delete', colour: SECOND }, { link: ['b', 'cache'], at: 0.56, colour: SECOND },
        { event: 'a', at: 0.76, label: 'delete', colour: UPDATE }, { link: ['a', 'cache'], at: 0.76, colour: UPDATE },
        { link: ['reads', 'db'], at: 0.84, colour: READ }, { event: 'reads', at: 0.84, label: 'miss → £23', colour: GOOD },
        { link: ['reads', 'cache'], at: 0.84, to: 0.88, colour: READ, dash: '2 4' },
        { bar: 'cache', from: 0.88, to: 1, colour: GOOD },
      ],
      outcome: ['In either order the cache empties, and the next read gets £23', 'The next read gets £23'],
    },
  },
  alts: {
    write: 'Request A commits £22, then request B commits £23, so the database ends at £23. Request A pauses after its commit. Request B writes its £23 card into the cache first, then request A writes £22 over it. The cache holds £22 while the database holds £23, and a reader hits £22.',
    delete: 'The same two commits, but each request deletes the cached card instead of writing a value. Whichever delete arrives last, the cache is empty. The next reader misses, reads £23 from the database and saves it, and the reader after that hits £23.',
  },
  textAlternative: 'Write the new value: request A commits £22 and request B commits £23, so the database ends at £23. Request A pauses after its commit, so B’s cache write of £23 arrives first and A’s £22 arrives last. The cache then holds £22, for a fresh 30 seconds, while the database holds £23. Delete: the same two commits, each followed by a delete. Both orders leave the cache empty, and the next reader builds the card from the database at £23.',
  caption: 'A price is changed twice, to £22 and then £23, by two requests whose cache writes arrive in the wrong order. Teal marks a cached copy that matches the database; coral marks one that does not.',
});

// A late save against a second delete one second after the first.
const lateBase = [
  ...dbPrice(0.2),
  { link: ['fill', 'db'], at: 0.08, colour: READ }, { event: 'fill', at: 0.08, label: 'read £20', colour: READ },
  { event: 'update', at: 0.2, label: 'commit £22', colour: UPDATE }, { link: ['update', 'db'], at: 0.2, colour: UPDATE },
  { link: ['update', 'cache'], at: 0.36, colour: UPDATE, dash: '3 4' }, { event: 'cache', at: 0.36, label: 'delete', colour: UPDATE },
  { mark: 'update', at: 0.49, label: '1 s later' },
];
export const doubledelete = laneScene({
  title: 'A second delete, one second later',
  lanes: [['fill', 'A slow fill'], ['update', 'Price change'], ['db', 'Database'], ['cache', 'Cache']],
  defaultVariant: 'quick',
  actions: [{ value: 'quick', label: 'Fill stalls 0.5 s' }, { value: 'slow', label: 'Fill stalls 2 s' }],
  variants: {
    quick: {
      items: [...lateBase,
        { bar: 'fill', from: 0.14, to: 0.42, colour: READ, opacity: 0.3 },
        { event: 'fill', at: 0.46, label: 'save £20', colour: STALE }, { link: ['fill', 'cache'], at: 0.46, colour: READ, dash: '3 4' },
        { bar: 'cache', from: 0.46, to: 0.62, colour: STALE },
        { link: ['update', 'cache'], at: 0.62, colour: UPDATE, dash: '3 4' }, { event: 'cache', at: 0.62, label: '2nd delete', colour: UPDATE },
        { mark: 'cache', at: 0.86, label: 'empty' },
      ],
      outcome: ['The second delete removes the late £20; the next read gets £22', 'The second delete removes it'],
    },
    slow: {
      items: [...lateBase,
        { bar: 'fill', from: 0.14, to: 0.74, colour: READ, opacity: 0.3 },
        { link: ['update', 'cache'], at: 0.62, colour: UPDATE, dash: '3 4' }, { event: 'cache', at: 0.62, label: '2nd delete', colour: UPDATE },
        { event: 'fill', at: 0.78, label: 'save £20', colour: STALE }, { link: ['fill', 'cache'], at: 0.78, colour: READ, dash: '3 4' },
        { bar: 'cache', from: 0.8, to: 1, colour: STALE, label: '£20' },
      ],
      outcome: ['The late £20 lands after both deletes, for 30 s', 'Late £20 lands after both'],
    },
  },
  alts: {
    quick: 'A fill reads £20 from the database. The price then commits at £22 and the first delete finds nothing in the cache. Half a second into its stall, the fill saves its £20 card. One second after the first delete, a second delete removes it, and the cache is empty, so the next read gets £22.',
    slow: 'A fill reads £20 from the database. The price then commits at £22, the first delete finds nothing, and so does the second delete one second later. The fill, stalled for two seconds, then saves its £20 card after both deletes, and it stays for 30 seconds.',
  },
  textAlternative: 'Fill stalls 0.5 s: a fill reads £20, the price commits at £22, and the delete finds nothing to remove. The fill saves £20 half a second later; the second delete, one second after the first, removes it. Fill stalls 2 s: the same start, but both deletes find nothing, and the fill saves its £20 card after the second delete. It stays for a full 30 seconds.',
  caption: 'A fill reads £20 just before the price changes, then stalls. A second delete one second after the first catches a late save only if it lands within that second.',
});

// A miss straight after the delete refills from a replica that is two seconds behind.
const replicaBase = [
  ...dbPrice(0.12, '£20', '£22', 'primary'),
  { event: 'primary', at: 0.12, label: 'commit £22', colour: UPDATE },
  { bar: 'replica', from: 0, to: 0.5, colour: DB, opacity: 0.45, label: '£20' },
  { bar: 'replica', from: 0.5, to: 1, colour: DB, label: '£22' },
  { link: ['primary', 'replica'], at: 0.14, to: 0.5, colour: '--muted', dash: '2 4' },
  { mark: 'replica', at: 0.31, label: '2 s behind' },
  { bar: 'cache', from: 0, to: 0.12, colour: GOOD, label: '£20' },
];
export const replica = laneScene({
  title: 'A refill from a lagging replica',
  lanes: [['primary', 'Primary'], ['replica', 'Replica'], ['cache', 'Cache'], ['reads', 'Readers']],
  defaultVariant: 'replica',
  actions: [{ value: 'replica', label: 'Fill from the replica' }, { value: 'primary', label: 'Fill from the primary' }, { value: 'later', label: 'Delete after the replica' }],
  variants: {
    replica: {
      items: [...replicaBase,
        { bar: 'cache', from: 0.12, to: 0.2, colour: STALE, opacity: 0.85 },
        { event: 'cache', at: 0.2, label: 'delete', colour: UPDATE },
        { link: ['reads', 'replica'], at: 0.27, colour: READ }, { event: 'reads', at: 0.27, label: 'miss → £20', colour: STALE },
        { bar: 'cache', from: 0.34, to: 1, colour: STALE, label: '£20' },
        { link: ['reads', 'cache'], at: 0.74, colour: READ }, { event: 'reads', at: 0.74, label: 'hit £20', colour: STALE },
      ],
      outcome: ['The refill saved the replica’s £20 after the delete, for 30 s', 'Old £20 saved after the delete'],
    },
    primary: {
      items: [...replicaBase,
        { bar: 'cache', from: 0.12, to: 0.2, colour: STALE, opacity: 0.85 },
        { event: 'cache', at: 0.2, label: 'delete', colour: UPDATE },
        { link: ['reads', 'primary'], at: 0.27, colour: READ }, { event: 'reads', at: 0.27, label: 'miss → £22', colour: GOOD },
        { bar: 'cache', from: 0.34, to: 1, colour: GOOD, label: '£22' },
        { link: ['reads', 'cache'], at: 0.74, colour: READ }, { event: 'reads', at: 0.74, label: 'hit £22', colour: GOOD },
      ],
      outcome: ['Fills read the primary, which already has £22', 'The fill reads £22'],
    },
    later: {
      items: [...replicaBase,
        { bar: 'cache', from: 0.12, to: 0.56, colour: STALE, opacity: 0.85 },
        { link: ['reads', 'cache'], at: 0.3, colour: READ }, { event: 'reads', at: 0.3, label: 'hit £20', colour: STALE },
        { link: ['replica', 'cache'], at: 0.56, colour: UPDATE }, { event: 'cache', at: 0.56, label: 'delete', colour: UPDATE },
        { link: ['reads', 'replica'], at: 0.68, colour: READ }, { event: 'reads', at: 0.68, label: 'miss → £22', colour: GOOD },
        { bar: 'cache', from: 0.75, to: 1, colour: GOOD, label: '£22' },
      ],
      outcome: ['The delete waits for the replica, so the refill reads £22', 'Refill after the replica: £22'],
    },
  },
  alts: {
    replica: 'The primary commits £22. The replica still shows £20 for two more seconds. The cached card is deleted straight after the commit, the next reader misses and fills from the replica, reads £20 and saves it. Later readers hit £20 for the card’s full 30 seconds.',
    primary: 'The primary commits £22 and the card is deleted. The next reader misses and fills from the primary, which already has £22, so the cache holds £22 even while the replica is still behind.',
    later: 'The primary commits £22. The cached £20 stays until the replica applies the change two seconds later, and a reader in that time sees £20. Then the delete, sent from the replica’s own log, removes the card, and the next refill from the replica reads £22.',
  },
  textAlternative: 'Fill from the replica: the primary commits £22, the card is deleted, and the next miss reads the replica, which is two seconds behind and still says £20. The £20 card is saved after the delete and served for 30 seconds. Fill from the primary: the same miss reads the primary and saves £22. Delete after the replica: the delete is sent only once the replica has applied the change, so readers see the old card for those two seconds, and the refill then reads £22.',
  caption: 'The price commits on the primary, and a replica applies it two seconds later. Where the refill reads, and when the delete is sent, decide what the cache holds.',
});

// Cached absence for a product that is about to be created.
const absenceBase = [
  { bar: 'db', from: 0, to: 0.3, colour: '--muted', opacity: 0.35, label: 'no jug', labelColour: '--muted' },
  { event: 'shop', at: 0.3, label: 'add jug £15', colour: UPDATE }, { link: ['shop', 'db'], at: 0.3, colour: UPDATE },
  { bar: 'db', from: 0.3, to: 1, colour: DB, label: 'jug £15' },
  { link: ['reads', 'db'], at: 0.08, colour: READ }, { event: 'reads', at: 0.08, label: 'not found', colour: '--muted' },
  { bar: 'cache', from: 0.14, to: 0.3, colour: GOOD, label: 'not found' },
];
export const absence = laneScene({
  title: 'Cached absence',
  lanes: [['shop', 'Shop staff'], ['db', 'Database'], ['cache', 'Cache'], ['reads', 'Visitors']],
  defaultVariant: 'wait',
  actions: [{ value: 'wait', label: 'Wait for expiry' }, { value: 'creation', label: 'Creation deletes it' }],
  variants: {
    wait: {
      items: [...absenceBase,
        { bar: 'cache', from: 0.3, to: 0.84, colour: STALE, opacity: 0.85 },
        { link: ['reads', 'cache'], at: 0.5, colour: READ }, { event: 'reads', at: 0.5, label: 'not found', colour: STALE },
        { skip: 0.7 }, { mark: 'cache', at: 0.84, label: 'expires' },
        { link: ['reads', 'db'], at: 0.9, colour: READ }, { event: 'reads', at: 0.9, label: 'jug £15', colour: GOOD },
      ],
      outcome: ['The jug stays “not found” until the cached answer expires', '“Not found” until it expires'],
    },
    creation: {
      items: [...absenceBase,
        { bar: 'cache', from: 0.3, to: 0.38, colour: STALE, opacity: 0.85 },
        { link: ['shop', 'cache'], at: 0.38, colour: UPDATE, dash: '3 4' }, { event: 'cache', at: 0.38, label: 'delete', colour: UPDATE },
        { link: ['reads', 'db'], at: 0.55, colour: READ }, { event: 'reads', at: 0.55, label: 'jug £15', colour: GOOD },
        { bar: 'cache', from: 0.61, to: 1, colour: GOOD, label: 'jug £15' },
      ],
      outcome: ['Creating the jug deletes the cached “not found”', 'Creation deletes “not found”'],
    },
  },
  alts: {
    wait: 'Before the jug exists, a visitor misses and the database answers not found, which is cached. Staff then add the jug at £15, but nothing deletes the cached answer, so a later visitor is still told not found. Only after it expires does the next visitor get the jug at £15.',
    creation: 'Before the jug exists, “not found” is cached. When staff add the jug at £15, the same change deletes the cached answer, so the next visitor misses, reads the jug at £15, and saves it.',
  },
  textAlternative: 'Wait for expiry: a visitor asks for the jug before it exists, and “not found” is cached. Staff add the jug at £15, but the cached “not found” stays and is served until it expires, after which the jug appears. Creation deletes it: the code that adds the jug also deletes the cached answer, so the next visitor gets the jug at £15 straight away.',
  caption: 'A visitor asks for the jug before it exists, and the cache remembers “not found”. Then the jug is added.',
});

// The revision in the key: each request reads the current revision, then asks for that key.
const revBase = [
  { bar: 'db', from: 0, to: 0.25, colour: DB, opacity: 0.45, label: 'r7 £20' },
  { bar: 'db', from: 0.25, to: 1, colour: DB, label: 'r8 £22' },
  { bar: 'r7', from: 0, to: 0.25, colour: GOOD, label: 'r7 £20' },
  { bar: 'r7', from: 0.25, to: 0.86, colour: '--muted', opacity: 0.4 },
  { skip: 0.76 }, { mark: 'r7', at: 0.9, label: 'expires unread' },
];
const lookup = at => ({ link: ['reads', 'db'], at, colour: '--muted', dash: '2 4' });
export const revision = laneScene({
  title: 'The revision in the key',
  lanes: [['db', 'Database'], ['r7', 'Key mug:r7'], ['r8', 'Key mug:r8'], ['reads', 'Readers']],
  defaultVariant: 'change',
  actions: [{ value: 'change', label: 'The price changes' }, { value: 'late', label: 'A late save' }],
  variants: {
    change: {
      items: [...revBase,
        lookup(0.1), { link: ['reads', 'r7'], at: 0.1, colour: READ }, { event: 'reads', at: 0.1, label: 'hit r7 £20', colour: GOOD },
        lookup(0.36), { link: ['reads', 'r8'], at: 0.36, colour: READ }, { event: 'reads', at: 0.36, label: 'miss r8', colour: '--muted' },
        { bar: 'r8', from: 0.44, to: 1, colour: GOOD, label: 'r8 £22' },
        lookup(0.62), { link: ['reads', 'r8'], at: 0.62, colour: READ }, { event: 'reads', at: 0.62, label: 'hit r8 £22', colour: GOOD },
      ],
      outcome: ['After the change, every request asks for r8; nothing was deleted', 'Requests ask for r8; no delete'],
    },
    late: {
      items: [...revBase,
        { link: ['reads', 'db'], at: 0.1, colour: READ }, { event: 'reads', at: 0.1, label: 'fill: r7', colour: READ },
        lookup(0.36), { link: ['reads', 'r8'], at: 0.36, colour: READ }, { event: 'reads', at: 0.36, label: 'miss r8', colour: '--muted' },
        { bar: 'r8', from: 0.44, to: 1, colour: GOOD, label: 'r8 £22' },
        { link: ['reads', 'r7'], at: 0.1, to: 0.54, colour: READ, dash: '3 4' }, { event: 'r7', at: 0.54, label: 'late save r7', colour: '--muted' },
        lookup(0.66), { link: ['reads', 'r8'], at: 0.66, colour: READ }, { event: 'reads', at: 0.66, label: 'hit r8 £22', colour: GOOD },
      ],
      outcome: ['The late save lands on r7, which nobody asks for', 'The late save lands on r7, unread'],
    },
  },
  alts: {
    change: 'Each reader first reads the mug’s current revision from the database, shown as a dashed line, then looks up the card under that revision’s key. Before the change, readers hit the r7 card at £20. The price changes to £22 as revision 8. The next reader asks for r8, misses, builds the card and saves it under r8; later readers hit it. The r7 card is never read again and expires.',
    late: 'A fill reads revision 7 just before the price changes to revision 8. Readers after the change ask for r8, miss once, and then hit £22. The slow fill finally saves its £20 card under r7, which nobody asks for, so it does no harm and expires unread.',
  },
  textAlternative: 'The price changes: every request reads the current revision from the database, then asks the cache for that revision’s card. While the mug is revision 7, requests hit its r7 cards at £20. When it becomes revision 8 at £22, requests ask for the r8 cards, the first misses and builds it, and the rest hit it. The r7 entry is left alone and expires unread. A late save: a fill that read revision 7 before the change saves its £20 card under r7 after the change. No request asks for r7 any more, so the late save does no harm.',
  caption: 'The mug’s revision is part of its key. Every request reads the current revision first (dashed), then asks for that revision’s card.',
});

// Read-your-writes with a minimum revision.
const rywBase = [
  { bar: 'primary', from: 0, to: 0.2, colour: DB, opacity: 0.45, label: 'r7 £20' },
  { bar: 'primary', from: 0.2, to: 1, colour: DB, label: 'r8 £22' },
  { event: 'staff', at: 0.08, label: 'save £22', colour: UPDATE }, { link: ['staff', 'primary'], at: 0.08, to: 0.2, colour: UPDATE },
  { bar: 'cache', from: 0, to: 0.2, colour: GOOD, label: 'r7 £20' },
  { bar: 'cache', from: 0.2, to: 0.7, colour: STALE, opacity: 0.85 },
  { link: ['others', 'cache'], at: 0.5, colour: READ }, { event: 'others', at: 0.5, label: 'sees £20', colour: STALE },
  { event: 'cache', at: 0.7, label: 'relay deletes', colour: UPDATE },
  { bar: 'cache', from: 0.8, to: 1, colour: GOOD },
  { link: ['others', 'cache'], at: 0.88, colour: READ }, { event: 'others', at: 0.88, label: 'sees £22', colour: GOOD },
];
export const ryw = laneScene({
  title: 'Reading your own change',
  lanes: [['staff', 'Member of staff'], ['others', 'Other readers'], ['cache', 'Cache'], ['primary', 'Primary']],
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'No token' }, { value: 'token', label: 'Minimum revision' }],
  variants: {
    none: {
      items: [...rywBase,
        { link: ['staff', 'cache'], at: 0.38, colour: READ }, { event: 'staff', at: 0.38, label: 'sees £20', colour: STALE },
        { mark: 'staff', at: 0.52, label: 'did the save fail?', anchor: 'start' },
      ],
      outcome: ['The person who saved £22 is shown £20', 'They are shown £20'],
    },
    token: {
      items: [...rywBase,
        { mark: 'staff', at: 0.16, label: 'gets r8', anchor: 'start' },
        { link: ['staff', 'cache'], at: 0.36, colour: SECOND }, { event: 'staff', at: 0.36, label: 'needs r8', colour: SECOND },
        { mark: 'cache', at: 0.36, label: 'r7: refused' },
        { link: ['staff', 'primary'], at: 0.42, to: 0.58, colour: READ }, { event: 'staff', at: 0.64, label: 'sees £22', colour: GOOD },
      ],
      outcome: ['Only the person who changed it skips the old copy', 'They see £22; others may lag'],
    },
  },
  alts: {
    none: 'A member of staff saves £22, which commits as revision 8 on the primary. The delete is left to the relay, so the cache still holds revision 7 at £20. When they reload, they are shown £20. Other readers also see £20 until the relay deletes the card, then £22.',
    token: 'A member of staff saves £22 and gets back revision 8. Their next request needs at least revision 8, so the cached revision 7 card is refused and the card is read from the primary at £22. Other readers still see £20, within their budget, until the relay deletes the card.',
  },
  textAlternative: 'No token: the save commits £22 as revision 8, but the delete waits for the relay, so the person who saved it reloads and sees the cached £20 at revision 7. Minimum revision: the save returns revision 8, and their next request carries it. The cached card at revision 7 is refused, and their card is read from the primary at £22. In both, other readers see £20 until the relay deletes the card, which is within their budget.',
  caption: 'A member of staff saves £22 while the cache still holds revision 7. The delete is left to the outbox relay, so the cached card lags for a moment.',
});

// Two regions: a member of staff in the second region changes the price, then reloads.
const regionBase = [
  { bar: 'primary', from: 0, to: 0.16, colour: DB, opacity: 0.45, label: '£20' },
  { bar: 'primary', from: 0.16, to: 1, colour: DB, label: '£22' },
  { event: 'customer', at: 0.1, label: 'save £22', colour: UPDATE }, { link: ['customer', 'primary'], at: 0.1, to: 0.16, colour: UPDATE },
  { bar: 'replica', from: 0, to: 0.62, colour: DB, opacity: 0.45, label: '£20' },
  { bar: 'replica', from: 0.62, to: 1, colour: DB, label: '£22' },
  { link: ['primary', 'replica'], at: 0.18, to: 0.62, colour: '--muted', dash: '2 4' },
  { mark: 'replica', at: 0.38, label: 'replication on its way' },
  { bar: 'cache', from: 0, to: 0.16, colour: GOOD, label: '£20' },
  { bar: 'cache', from: 0.16, to: 0.26, colour: STALE, opacity: 0.85 },
  { event: 'cache', at: 0.26, label: 'delete', colour: UPDATE },
  { link: ['replica', 'cache'], at: 0.68, colour: UPDATE },
];
export const regions = laneScene({
  title: 'A change made from the second region',
  lanes: [['customer', 'Staff, region 2'], ['cache', 'Cache, region 2'], ['replica', 'Replica, region 2'], ['primary', 'Primary, home']],
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'No marker' }, { value: 'marker', label: 'Remote marker' }],
  variants: {
    none: {
      items: [...regionBase,
        { link: ['customer', 'cache'], at: 0.38, colour: READ }, { event: 'customer', at: 0.38, label: 'reload', colour: READ },
        { link: ['customer', 'replica'], at: 0.44, colour: READ },
        { bar: 'cache', from: 0.5, to: 0.68, colour: STALE, label: '£20' },
        { event: 'customer', at: 0.62, label: 'sees £20', colour: STALE },
        { event: 'cache', at: 0.68, label: 'delete', colour: UPDATE },
      ],
      outcome: ['The refill from the local replica brings back £20', 'Local refill brings back £20'],
    },
    marker: {
      items: [...regionBase,
        { event: 'cache', at: 0.06, label: 'marker', colour: SECOND },
        { bar: 'cache', from: 0.26, to: 0.68, colour: SECOND, opacity: 0.35 },
        { link: ['customer', 'cache'], at: 0.38, colour: READ }, { event: 'customer', at: 0.38, label: 'reload', colour: READ },
        { mark: 'cache', at: 0.44, label: 'marker: go home' },
        { link: ['customer', 'primary'], at: 0.44, to: 0.5, colour: READ },
        { event: 'customer', at: 0.62, label: 'sees £22', colour: GOOD },
        { event: 'cache', at: 0.68, label: 'delete + marker', colour: UPDATE },
      ],
      outcome: ['The marker sends the miss to the home region: £22', 'The marker sends it home: £22'],
    },
  },
  alts: {
    none: 'A member of staff in the second region saves £22, which commits on the primary in the home region. The card in the second region’s cache is deleted, but the local replica has not received the change yet. They reload, miss, refills from the local replica at £20, and see £20 until replication arrives and the replica’s log deletes the card again.',
    marker: 'Before writing, the server sets a remote marker in the second region’s cache. They save £22, which commits in the home region, and the card is deleted locally. When they reload and miss, the marker sends the read to the home region, which has £22. When replication arrives, the replica’s log deletes the card and the marker.',
  },
  textAlternative: 'No marker: a member of staff in the second region changes the price to £22; the write commits on the primary in the home region, and the local card is deleted. They reload, miss, and the refill reads the local replica, which is still behind, so they see £20 until replication arrives and the card is deleted again. Remote marker: a marker is set in the local cache before the write. The reload misses, finds the marker, and reads from the home region instead, so they see £22. The marker is removed with the card when replication arrives.',
  caption: 'A member of staff in the second region changes the price, which is written in the home region, and reloads before replication has crossed the ocean.',
  height: { large: 92, small: 112 },
});

// A Redis failover that loses an acknowledged delete, and replaying recent deletes.
const failBase = [
  ...dbPrice(0.12),
  { event: 'db', at: 0.12, label: 'commit £22', colour: UPDATE },
  { bar: 'primary', from: 0, to: 0.12, colour: GOOD, label: '£20' },
  { bar: 'primary', from: 0.12, to: 0.15, colour: STALE, opacity: 0.85 },
  { event: 'primary', at: 0.15, label: 'DEL', colour: UPDATE },
  { event: 'primary', at: 0.36, label: 'fails', colour: STALE },
  { bar: 'replica', from: 0, to: 0.12, colour: GOOD, label: '£20' },
  { link: ['primary', 'replica'], at: 0.2, to: 0.28, colour: '--muted', dash: '2 4' },
  { mark: 'replica', at: 0.29, label: 'DEL lost', anchor: 'start' },
  { event: 'replica', at: 0.34, label: 'promoted', colour: SECOND },
];
export const failover = laneScene({
  title: 'A delete lost in a Redis failover',
  lanes: [['db', 'Database'], ['primary', 'Redis primary'], ['replica', 'Redis replica'], ['reads', 'Readers']],
  defaultVariant: 'lost',
  actions: [{ value: 'lost', label: 'Failover' }, { value: 'replay', label: 'Replay recent deletes' }],
  variants: {
    lost: {
      items: [...failBase,
        { bar: 'replica', from: 0.12, to: 1, colour: STALE, opacity: 0.85 },
        { link: ['reads', 'replica'], at: 0.62, colour: READ }, { event: 'reads', at: 0.62, label: 'hit £20', colour: STALE },
        { link: ['reads', 'replica'], at: 0.84, colour: READ }, { event: 'reads', at: 0.84, label: 'hit £20', colour: STALE },
      ],
      outcome: ['The promoted replica serves £20 until the cards expire', 'Serves £20 until they expire'],
    },
    replay: {
      items: [...failBase,
        { bar: 'replica', from: 0.12, to: 0.6, colour: STALE, opacity: 0.85 },
        { event: 'replica', at: 0.62, label: 'replay DEL', colour: UPDATE },
        { link: ['reads', 'replica'], at: 0.8, colour: READ }, { event: 'reads', at: 0.8, label: 'miss → £22', colour: GOOD },
        { bar: 'replica', from: 0.86, to: 1, colour: GOOD, label: '£22' },
      ],
      outcome: ['Replaying the last few minutes of deletes clears the old cards', 'Replayed deletes clear them'],
    },
  },
  alts: {
    lost: 'The price commits at £22 and the mug’s cards are deleted on the Redis primary, which acknowledges the delete. The primary fails before the delete reaches its replica. The replica is promoted still holding the £20 cards, and readers hit £20 until the cards expire.',
    replay: 'The same failover loses the delete, but after the replica is promoted the relay replays the deletes of the last few minutes. The old cards go, and the next reader misses and builds the card at £22 from the database.',
  },
  textAlternative: 'Failover: the price commits at £22 and the Redis primary acknowledges the delete of the mug’s cards, but fails before passing the delete to its replica. The replica is promoted with the £20 cards still in it, and serves them until they expire. Replay recent deletes: after the promotion, the deletes of the last few minutes are sent again. The £20 cards go, and the next reader builds £22 from the database.',
  caption: 'Redis answers the delete, then fails before its replica has it. The replica takes over.',
});

// Group invalidation: what it costs depends on how often each list is read.
const groupItems = deletes => [
  { bar: 'changes', from: 0, to: 1, colour: UPDATE, opacity: deletes ? 0.6 : 0.2, label: deletes ? 'group deleted twice a second' : 'prices change; nothing deleted' },
  { bar: 'busy', from: 0, to: 1, colour: GOOD, label: deletes ? '48 of every 50 reads hit' : 'nearly every read hits' },
];
export const groups = laneScene({
  title: 'Deleting a group, against expiry',
  lanes: [['changes', 'North’s prices'], ['busy', 'Busy list'], ['quiet', 'Quiet list']],
  defaultVariant: 'group',
  actions: [{ value: 'group', label: 'Delete the group' }, { value: 'expiry', label: '30-second expiry' }],
  variants: {
    group: {
      items: [...groupItems(true),
        { event: 'quiet', at: 0.12, label: 'miss', colour: STALE },
        { event: 'quiet', at: 0.45, label: 'miss', colour: STALE },
        { event: 'quiet', at: 0.78, label: 'miss', colour: STALE },
        { mark: 'quiet', at: 0.285, label: '~20 deletes' },
        { mark: 'quiet', at: 0.615, label: '~20 deletes' },
      ],
      outcome: ['Busy list: 96% hits. Quiet list: every read misses', 'Quiet list: every read misses'],
    },
    expiry: {
      items: [...groupItems(false),
        { event: 'quiet', at: 0.12, label: 'miss', colour: STALE },
        { bar: 'quiet', from: 0.12, to: 1, colour: GOOD, opacity: 0.6 },
        { event: 'quiet', at: 0.45, label: 'hit', colour: GOOD },
        { event: 'quiet', at: 0.78, label: 'hit', colour: GOOD },
      ],
      outcome: ['Quiet list: two reads in three hit; each list rebuilt at most every 30 s', 'Quiet list: 2 reads in 3 hit'],
    },
  },
  alts: {
    group: 'Over 30 seconds, north’s prices change twice a second and every change deletes the whole group of lists. A busy list, read 50 times a second, misses only on the first read after each delete, so 48 of every 50 reads hit. A quiet list, read once every ten seconds, has been deleted about twenty times between reads, so every read misses.',
    expiry: 'The same 30 seconds with no deletes and a 30-second lifetime. The busy list hits nearly every read. The quiet list misses on its first read, is saved for 30 seconds, and its next two reads hit.',
  },
  textAlternative: 'Delete the group: prices change twice a second and every change deletes all of north’s lists. A list read 50 times a second misses twice a second, so 96% of its reads still hit. A list read once every ten seconds is deleted about twenty times between reads, so every read misses. 30-second expiry: nothing is deleted. The busy list hits nearly always, and the quiet list misses once, then hits its next two reads, two hits in three.',
  caption: 'Thirty seconds of north’s lists while prices change twice a second. The busy list is read 50 times a second, the quiet list once every ten seconds.',
});
