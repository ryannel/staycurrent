// Timeline figures for Freshness and invalidation. Each lists, lane by lane, what happens
// to the mug's price and its cached card; timeline.mjs draws and reveals them.
// Colours: teal for a copy that matches the database, the miss colour only for a miss or
// a wrong answer, blue for reads and requests, amber for the price change and its
// deletes, plum for a second actor, and the database's own amber for its values.
import { laneScene, STALE, GOOD, READ } from './timeline.mjs';

const DB = '--db', UPDATE = '--c2', SECOND = '--c3';
// The database's earlier values are drawn thin, its current value full.

// Two price changes whose cache writes arrive out of order, against two deletes.
// Request A is blue and request B plum, so neither is read as the database's amber.
const A = '--c1', B = SECOND;
const writes = [
  { bar: 'db', from: 0, to: 0.14, colour: DB, thin: true, label: '£20', small: { to: 0.12 } },
  { bar: 'db', from: 0.14, to: 0.3, colour: DB, thin: true, label: '£22', small: { from: 0.12 } },
  { bar: 'db', from: 0.3, to: 1, colour: DB, label: '£23' },
  { event: 'a', at: 0.14, label: 'commit £22', colour: A, small: { at: 0.12 } }, { link: ['a', 'db'], at: 0.14, colour: A, small: { at: 0.12 } },
  { event: 'b', at: 0.3, label: 'commit £23', colour: B }, { link: ['b', 'db'], at: 0.3, colour: B },
  { bar: 'a', from: 0.24, to: 0.7, colour: A, track: true }, { mark: 'a', at: 0.47, label: 'paused' },
  { bar: 'cache', from: 0, to: 0.14, colour: GOOD, label: '£20', small: { to: 0.12 } }, { bar: 'cache', from: 0.14, to: 0.56, colour: STALE, opacity: 0.85, small: { from: 0.12, to: 0.58 } },
];
export const update = laneScene({
  title: 'Writing the new value, or deleting',
  lanes: [['a', 'Request A'], ['b', 'Request B'], ['db', 'Database'], ['cache', 'Cache'], ['reads', 'Readers']],
  defaultVariant: 'write',
  actions: [{ value: 'write', label: 'Write the new value' }, { value: 'delete', label: 'Delete' }],
  variants: {
    write: {
      items: [...writes,
        { event: 'b', at: 0.56, label: 'SET £23', colour: B, small: { at: 0.58 } }, { link: ['b', 'cache'], at: 0.56, colour: B, small: { at: 0.58 } },
        { bar: 'cache', from: 0.56, to: 0.76, colour: GOOD, label: '£23', small: { from: 0.58, to: 0.82 } },
        { event: 'a', at: 0.76, label: 'SET £22', colour: A, small: { at: 0.82 } }, { link: ['a', 'cache'], at: 0.76, colour: A, small: { at: 0.82 } },
        { bar: 'cache', from: 0.76, to: 1, colour: STALE, label: '£22', small: { from: 0.82, label: undefined } },
        { link: ['reads', 'cache'], at: 0.9, colour: '--muted' }, { event: 'reads', at: 0.9, label: 'hit £22', colour: STALE },
      ],
      outcome: ['Cache £22, database £23, for the next 30 s', 'Cache £22, database £23'],
    },
    delete: {
      items: [...writes,
        { event: 'b', at: 0.56, label: 'delete', colour: B, small: { at: 0.58 } }, { link: ['b', 'cache'], at: 0.56, colour: B, small: { at: 0.58 } },
        { event: 'a', at: 0.76, label: 'delete', colour: A, small: { at: 0.82 } }, { link: ['a', 'cache'], at: 0.76, colour: A, small: { at: 0.82 } },
        { link: ['reads', 'db'], at: 0.86, colour: '--muted' }, { event: 'reads', at: 0.86, label: 'miss → £23', colour: GOOD },
        { bar: 'cache', from: 0.92, to: 1, colour: GOOD },
      ],
      outcome: ['In either order the cache empties, and the next read gets £23', 'The next read gets £23'],
    },
  },
  alts: {
    write: 'Request A commits £22, then request B commits £23, so the database ends at £23. Request A pauses after its commit. Request B writes its £23 card into the cache first, then request A writes £22 over it. The cache holds £22 while the database holds £23, and a reader hits £22.',
    delete: 'The same two commits, but each request deletes the cached card instead of writing a value. Whichever delete arrives last, the cache is empty. The next reader misses, reads £23 from the database and saves it.',
  },
  textAlternative: 'Write the new value: request A commits £22 and request B commits £23, so the database ends at £23. Request A pauses after its commit, so B’s cache write of £23 arrives first and A’s £22 arrives last. The cache then holds £22, for a fresh 30 seconds, while the database holds £23. Delete: the same two commits, each followed by a delete. Both orders leave the cache empty, and the next reader builds the card from the database at £23.',
  caption: 'A price is changed twice, to £22 and then £23, by two requests whose cache writes arrive in the wrong order. Teal marks a cached copy that matches the database; coral marks one that does not.',
});

// A late save against a second delete one second after the first. The timeline is drawn
// to one scale, about 3.3 seconds across, so the stalls and the 1 s gap compare fairly.
const SEC = 0.3, READ_AT = 0.2, FIRST = 0.3, SECOND_DELETE = FIRST + SEC;
const lateBase = [
  { bar: 'db', from: 0, to: 0.27, colour: DB, thin: true, label: '£20' },
  { bar: 'db', from: 0.27, to: 1, colour: DB, label: 'commit £22' },
  { link: ['fill', 'db'], at: READ_AT, colour: READ }, { event: 'fill', at: READ_AT, label: 'read £20', colour: READ, anchor: 'end' },
  { link: ['update', 'db'], at: 0.27, colour: UPDATE },
  { link: ['update', 'cache'], at: FIRST, colour: UPDATE, dash: '3 4' }, { event: 'update', at: FIRST, label: 'delete', colour: UPDATE },
  // On the phone the first delete's note is left to the dashed empty track, so the
  // fill's read line does not pass behind it.
  { mark: 'cache', at: FIRST, dx: 8, anchor: 'start', label: 'nothing to delete', only: 'large' },
  { link: ['update', 'cache'], at: SECOND_DELETE, colour: UPDATE, dash: '3 4' }, { event: 'update', at: SECOND_DELETE, label: '2nd delete', colour: UPDATE },
  { span: 'update', from: FIRST, to: SECOND_DELETE, label: '1 s later' },
];
const stall = seconds => READ_AT + seconds * SEC;
export const doubledelete = laneScene({
  title: 'A second delete, one second later',
  lanes: [['db', 'Database'], ['update', 'Price change'], ['cache', 'Cache'], ['fill', 'A slow fill']],
  defaultVariant: 'quick',
  actions: [{ value: 'quick', label: 'Fill stalls 0.5 s' }, { value: 'slow', label: 'Fill stalls 2 s' }],
  variants: {
    quick: {
      items: [...lateBase,
        { bar: 'fill', from: READ_AT, to: stall(0.5), colour: READ, track: true },
        { bar: 'cache', from: 0, to: stall(0.5), colour: '--muted', track: true, dash: '2 6' },
        { event: 'fill', at: stall(0.5), label: 'save £20', colour: STALE, anchor: 'start' }, { link: ['fill', 'cache'], at: stall(0.5), colour: READ, dash: '3 4' },
        { bar: 'cache', from: stall(0.5), to: SECOND_DELETE, colour: STALE },
        { mark: 'cache', at: SECOND_DELETE, dx: 8, anchor: 'start', label: 'late £20 removed', small: { mark: undefined, event: 'cache', label: 'removes £20', colour: '--muted', dash: '3 4', anchor: 'start' } },
      ],
      outcome: ['The second delete removes the late £20; the next read gets £22', 'The second delete removes it'],
    },
    slow: {
      items: [...lateBase,
        { bar: 'fill', from: READ_AT, to: stall(2), colour: READ, track: true },
        { bar: 'cache', from: 0, to: stall(2), colour: '--muted', track: true, dash: '2 6' },
        { mark: 'cache', at: SECOND_DELETE, dx: 8, anchor: 'start', label: 'nothing to delete', small: { mark: undefined, event: 'cache', label: 'no card', colour: '--muted', dash: '3 4', anchor: 'end' } },
        { event: 'fill', at: stall(2), label: 'save £20', colour: STALE, anchor: 'start' }, { link: ['fill', 'cache'], at: stall(2), colour: READ, dash: '3 4' },
        { bar: 'cache', from: stall(2), to: 1, colour: STALE },
      ],
      outcome: ['The late £20 lands after both deletes, for 30 s', 'Late £20 lands after both'],
    },
  },
  alts: {
    quick: 'A fill reads £20 from the database. The price change then commits £22 and sends its delete, which finds nothing in the cache. Half a second after its read, the fill saves its £20 card. One second after the first delete, the price change sends a second delete, which removes it, so the next read gets £22.',
    slow: 'A fill reads £20 from the database. The price change then commits £22, and both its deletes, one second apart, find nothing. The fill, stalled for two seconds, then saves its £20 card after both deletes, and it stays for 30 seconds.',
  },
  textAlternative: 'Fill stalls 0.5 s: a fill reads £20, the price change commits £22, and its delete finds nothing to remove. The fill saves £20 half a second after its read; the second delete, one second after the first, removes it. Fill stalls 2 s: the same start, but both deletes find nothing, and the fill saves its £20 card after the second delete. It stays for a full 30 seconds.',
  caption: 'A fill reads £20 just before the price changes, then stalls. The price change deletes the card, and deletes it again one second later. The timeline is drawn to scale, and a dotted line marks an empty cache.',
});

// A miss straight after the delete refills from a replica that is two seconds behind.
const replicaBase = [
  { bar: 'primary', from: 0, to: 0.12, colour: DB, thin: true, label: '£20' },
  { bar: 'primary', from: 0.12, to: 1, colour: DB, label: 'commit £22', small: { label: '£22' } },
  { bar: 'replica', from: 0, to: 0.5, colour: DB, thin: true, label: '£20' },
  { bar: 'replica', from: 0.5, to: 1, colour: DB, label: '£22' },
  { link: ['primary', 'replica'], at: 0.14, to: 0.5, colour: '--muted', dash: '2 4', small: { at: 0.27 } },
  { bar: 'cache', from: 0, to: 0.12, colour: GOOD, label: '£20' },
];
export const replica = laneScene({
  title: 'A refill from a lagging replica',
  lanes: [['primary', 'Primary'], ['replica', 'Replica, 2 s behind'], ['cache', 'Cache'], ['reads', 'Readers']],
  defaultVariant: 'replica',
  actions: [{ value: 'replica', label: 'Fill from the replica' }, { value: 'primary', label: 'Fill from the primary' }, { value: 'later', label: 'Delete after the replica' }],
  variants: {
    replica: {
      items: [...replicaBase,
        { bar: 'cache', from: 0.12, to: 0.2, colour: STALE, opacity: 0.85, small: { to: 0.17 } },
        { event: 'cache', at: 0.2, label: 'delete', colour: UPDATE, small: { at: 0.17 } },
        { link: ['reads', 'replica'], at: 0.3, colour: READ }, { event: 'reads', at: 0.3, label: 'miss → £20', colour: STALE },
        { bar: 'cache', from: 0.36, to: 1, colour: STALE, label: '£20' },
        { link: ['reads', 'cache'], at: 0.74, colour: READ }, { event: 'reads', at: 0.74, label: 'hit £20', colour: STALE },
      ],
      outcome: ['The refill saved the replica’s £20 after the delete, for 30 s', 'Old £20 saved after the delete'],
    },
    primary: {
      items: [...replicaBase,
        { bar: 'cache', from: 0.12, to: 0.2, colour: STALE, opacity: 0.85, small: { to: 0.17 } },
        { event: 'cache', at: 0.2, label: 'delete', colour: UPDATE, small: { at: 0.17 } },
        { link: ['reads', 'primary'], at: 0.3, colour: READ }, { event: 'reads', at: 0.3, label: 'miss → £22', colour: GOOD },
        { bar: 'cache', from: 0.36, to: 1, colour: GOOD, label: '£22' },
        { link: ['reads', 'cache'], at: 0.74, colour: READ }, { event: 'reads', at: 0.74, label: 'hit £22', colour: GOOD },
      ],
      outcome: ['Fills read the primary, which already has £22', 'The fill reads £22'],
    },
    later: {
      items: [...replicaBase,
        { bar: 'cache', from: 0.12, to: 0.56, colour: STALE, opacity: 0.85 },
        { link: ['reads', 'cache'], at: 0.3, colour: READ }, { event: 'reads', at: 0.3, label: 'hit £20', colour: STALE },
        { link: ['replica', 'cache'], at: 0.56, colour: UPDATE }, { event: 'cache', at: 0.56, label: 'delete', colour: UPDATE },
        { link: ['reads', 'replica'], at: 0.7, colour: READ }, { event: 'reads', at: 0.7, label: 'miss → £22', colour: GOOD },
        { bar: 'cache', from: 0.76, to: 1, colour: GOOD, label: '£22' },
      ],
      outcome: ['Correct refill, but readers get £20 for the replica’s 2 s lag', '£20 for the lag, then £22'],
    },
  },
  alts: {
    replica: 'The primary commits £22. The replica still shows £20 for two more seconds. The cached card is deleted straight after the commit, the next reader misses and fills from the replica, reads £20 and saves it. Later readers hit £20 for the card’s full 30 seconds.',
    primary: 'The primary commits £22 and the card is deleted. The next reader misses and fills from the primary, which already has £22, so the cache holds £22 even while the replica is still behind.',
    later: 'The primary commits £22. The cached £20 stays until the replica applies the change two seconds later, so readers in those two seconds still get £20. Then the delete, sent from the replica’s own log, removes the card, and the next refill from the replica reads £22.',
  },
  textAlternative: 'Fill from the replica: the primary commits £22, the card is deleted, and the next miss reads the replica, which is two seconds behind and still says £20. The £20 card is saved after the delete and served for 30 seconds. Fill from the primary: the same miss reads the primary and saves £22. Delete after the replica: the delete is sent only once the replica has applied the change, so readers get the old card for those two seconds, the length of the replica’s lag, and the refill then reads £22.',
  caption: 'The price commits on the primary, and a replica applies it two seconds later. Where the refill reads, and when the delete is sent, decide what the cache holds.',
});

// Cached absence for a product that is about to be created.
const absenceBase = [
  { bar: 'db', from: 0, to: 0.3, colour: '--muted', track: true, label: 'no jug', labelColour: '--muted' },
  { event: 'shop', at: 0.3, label: 'add jug £15', colour: UPDATE }, { link: ['shop', 'db'], at: 0.3, colour: UPDATE },
  { bar: 'db', from: 0.3, to: 1, colour: DB, label: 'jug £15' },
  { link: ['reads', 'db'], at: 0.12, colour: READ, small: { at: 0.22 } }, { event: 'reads', at: 0.12, label: 'not found', colour: READ, small: { at: 0.22 } },
  { bar: 'cache', from: 0.16, to: 0.3, colour: GOOD, label: 'not found', small: { from: 0.24 } },
];
export const absence = laneScene({
  title: 'Cached absence',
  lanes: [['shop', 'Shop staff'], ['db', 'Database'], ['cache', 'Cache'], ['reads', 'Visitors']],
  defaultVariant: 'wait',
  actions: [{ value: 'wait', label: 'Wait for expiry' }, { value: 'creation', label: 'Creation deletes it' }],
  variants: {
    wait: {
      items: [...absenceBase,
        { bar: 'cache', from: 0.3, to: 0.7, colour: STALE, opacity: 0.85, small: { to: 0.78 } },
        { link: ['reads', 'cache'], at: 0.45, colour: READ, small: { at: 0.58 } }, { event: 'reads', at: 0.45, label: 'not found', colour: STALE, small: { at: 0.58 } },
        { skip: 0.6, small: { skip: 0.7 } }, { mark: 'cache', at: 0.7, label: 'expires', small: { at: 0.78 } },
        { link: ['reads', 'db'], at: 0.84, colour: READ, small: { at: 0.9 } }, { event: 'reads', at: 0.84, label: 'jug £15', colour: GOOD, small: { at: 0.9 } },
      ],
      outcome: ['The jug stays “not found” until the cached answer expires', '“Not found” until it expires'],
    },
    creation: {
      items: [...absenceBase,
        { bar: 'cache', from: 0.3, to: 0.48, colour: STALE, opacity: 0.85, small: { to: 0.56 } },
        { link: ['shop', 'cache'], at: 0.48, colour: UPDATE, dash: '3 4', small: { at: 0.56 } }, { event: 'cache', at: 0.48, label: 'delete', colour: UPDATE, small: { at: 0.56 } },
        { link: ['reads', 'db'], at: 0.62, colour: READ, small: { at: 0.72 } }, { event: 'reads', at: 0.62, label: 'jug £15', colour: GOOD, small: { at: 0.72 } },
        { bar: 'cache', from: 0.68, to: 1, colour: GOOD, label: 'jug £15', small: { from: 0.78 } },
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
  { bar: 'db', from: 0, to: 0.25, colour: DB, thin: true, label: 'r7 £20', small: { label: undefined } },
  { bar: 'db', from: 0.25, to: 1, colour: DB, label: 'r8 £22', small: { label: undefined } },
  { mark: 'db', at: 0.25, dx: 4, anchor: 'start', label: 'becomes r8 £22', only: 'small' },
  { bar: 'r7', from: 0, to: 0.25, colour: GOOD, label: 'r7 £20', small: { label: undefined } },
  { bar: 'r7', from: 0.25, to: 0.94, colour: '--muted', track: true },
  { skip: 0.88, small: { skip: 0.9 } }, { mark: 'r7', at: 1, anchor: 'end', label: 'expires unread', small: { below: true, label: 'unread' } },
];
const lookup = (at, phoneAt = at) => ({ link: ['reads', 'db'], at, colour: '--muted', dash: '2 4', small: { at: phoneAt } });
export const revision = laneScene({
  title: 'The revision in the key',
  lanes: [['db', 'Database'], ['r7', 'Key mug:r7'], ['r8', 'Key mug:r8'], ['reads', 'Readers']],
  defaultVariant: 'change',
  actions: [{ value: 'change', label: 'The price changes' }, { value: 'late', label: 'A late save' }],
  variants: {
    change: {
      items: [...revBase,
        lookup(0.15), { link: ['reads', 'r7'], at: 0.15, colour: READ }, { event: 'reads', at: 0.15, label: 'hit r7 £20', colour: GOOD },
        lookup(0.43), { link: ['reads', 'r8'], at: 0.43, colour: READ }, { event: 'reads', at: 0.43, label: 'miss r8', colour: STALE },
        { bar: 'r8', from: 0.5, to: 1, colour: GOOD, label: 'r8 £22', small: { label: undefined } },
        lookup(0.7, 0.72), { link: ['reads', 'r8'], at: 0.7, colour: READ, small: { at: 0.72 } }, { event: 'reads', at: 0.7, label: 'hit r8 £22', colour: GOOD, small: { at: 0.72 } },
      ],
      outcome: ['After the change, every request asks for r8; nothing was deleted', 'Requests ask for r8; no delete'],
    },
    late: {
      items: [...revBase,
        { link: ['reads', 'db'], at: 0.15, colour: READ }, { event: 'reads', at: 0.15, label: 'fill: r7', colour: READ },
        lookup(0.43), { link: ['reads', 'r8'], at: 0.43, colour: READ }, { event: 'reads', at: 0.43, label: 'miss r8', colour: STALE },
        { bar: 'r8', from: 0.5, to: 1, colour: GOOD, label: 'r8 £22', small: { label: undefined } },
        { link: ['reads', 'r7'], at: 0.15, to: 0.58, colour: READ, dash: '3 4' }, { event: 'r7', at: 0.58, label: 'late save r7', colour: '--muted' },
        lookup(0.7, 0.72), { link: ['reads', 'r8'], at: 0.7, colour: READ, small: { at: 0.72 } }, { event: 'reads', at: 0.7, label: 'hit r8 £22', colour: GOOD, small: { at: 0.72 } },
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

// Read-your-writes: a minimum revision, or waiting for a replica to reach a log position.
// The cache sits above the member of staff, the databases below, so no request line
// crosses another reader's chips.
const rywBase = [
  { bar: 'primary', from: 0, to: 0.2, colour: DB, thin: true, label: 'r7 £20' },
  { bar: 'primary', from: 0.2, to: 1, colour: DB, label: 'r8 £22' },
  { bar: 'replica', from: 0, to: 0.52, colour: DB, thin: true, label: 'r7 £20', small: { label: undefined } },
  { bar: 'replica', from: 0.52, to: 1, colour: DB, label: 'r8 £22' },
  { link: ['primary', 'replica'], at: 0.22, to: 0.52, colour: '--muted', dash: '2 4' },
  { event: 'staff', at: 0.14, label: 'save £22', colour: UPDATE, small: { at: 0.1 } }, { link: ['staff', 'primary'], at: 0.14, to: 0.2, colour: UPDATE, small: { at: 0.1 } },
  { bar: 'cache', from: 0, to: 0.2, colour: GOOD, label: 'r7 £20' },
  { bar: 'cache', from: 0.2, to: 0.72, colour: STALE, opacity: 0.85 },
  { link: ['others', 'cache'], at: 0.46, colour: READ }, { event: 'others', at: 0.46, label: 'sees £20', colour: STALE },
  { event: 'cache', at: 0.72, label: 'relay deletes', colour: UPDATE },
  { bar: 'cache', from: 0.82, to: 1, colour: GOOD },
  { link: ['others', 'cache'], at: 0.9, colour: READ }, { event: 'others', at: 0.9, label: 'sees £22', colour: GOOD },
];
export const ryw = laneScene({
  title: 'Reading your own change',
  lanes: [['others', 'Other readers'], ['cache', 'Cache'], ['staff', 'Member of staff'], ['replica', 'Replica'], ['primary', 'Primary']],
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'No token' }, { value: 'token', label: 'Minimum revision' }, { value: 'wait', label: 'Wait for the replica' }],
  variants: {
    none: {
      items: [...rywBase,
        { link: ['staff', 'cache'], at: 0.34, colour: READ, small: { at: 0.36 } }, { event: 'staff', at: 0.34, label: 'sees £20', colour: STALE, small: { at: 0.36 } },
        { mark: 'staff', at: 0.42, dx: 4, label: 'did the save fail?', anchor: 'start', below: true, small: { at: 0.5 } },
      ],
      outcome: ['The person who saved £22 is shown £20', 'They are shown £20'],
    },
    token: {
      items: [...rywBase,
        { mark: 'staff', at: 0.21, label: 'gets r8', anchor: 'start', below: true },
        { link: ['staff', 'cache'], at: 0.33, colour: READ }, { event: 'staff', at: 0.36, label: 'needs r8', colour: READ, small: { at: 0.38 } },
        { event: 'cache', at: 0.33, label: 'r7: refused', colour: STALE, dash: '3 4' },
        { link: ['staff', 'primary'], at: 0.46, colour: READ, small: { at: 0.53 } }, { event: 'staff', at: 0.56, label: 'sees £22', colour: GOOD, small: { at: 0.72 } },
        { mark: 'staff', at: 0.5, dx: 4, label: 'read from the primary, not saved', anchor: 'start', below: true, small: { at: 0.56, label: 'not saved' } },
      ],
      outcome: ['Only the person who changed it skips the old copy', 'They see £22; others may lag'],
    },
    wait: {
      items: [...rywBase,
        { mark: 'staff', at: 0.21, label: 'gets position 0/3035DC8', anchor: 'start', small: { label: 'gets 0/3035DC8' } },
        { event: 'staff', at: 0.38, label: 'reload', colour: READ, small: { at: 0.36 } },
        { bar: 'staff', from: 0.43, to: 0.64, colour: READ, track: true },
        { mark: 'staff', at: 0.535, label: 'waits', below: true },
        { link: ['staff', 'replica'], at: 0.66, colour: READ }, { event: 'staff', at: 0.76, label: 'sees £22', colour: GOOD, small: { at: 0.8 } },
        { mark: 'replica', at: 0.66, dx: 8, label: 'reached 0/3035DC8', anchor: 'start', below: true, only: 'large' },
      ],
      outcome: ['Their read waits until the replica has their change', 'They wait for the replica: £22'],
    },
  },
  alts: {
    none: 'A member of staff saves £22, which commits as revision 8 on the primary. The delete is left to the relay, so the cache still holds revision 7 at £20. When they reload, they are shown £20. Other readers also see £20 until the relay deletes the card, then £22.',
    token: 'A member of staff saves £22 and gets back revision 8. Their next request needs at least revision 8, so the cached revision 7 card is refused, and their card is read from the primary at £22 and served to them without being saved. Other readers still see £20, within their budget, until the relay deletes the card.',
    wait: 'A member of staff saves £22 and gets back the change’s position in the database’s log. Their next request skips the cache and goes to a replica, which has not reached that position yet, so it waits. Once the replica has applied the change, the request reads £22 there. Other readers still see the cached £20 until the relay deletes the card.',
  },
  textAlternative: 'No token: the save commits £22 as revision 8, but the delete waits for the relay, so the person who saved it reloads and sees the cached £20 at revision 7. Minimum revision: the save returns revision 8, and their next request carries it. The cached card at revision 7 is refused, and their card is read from the primary at £22; it is served to them, not saved. Wait for the replica: the save returns its log position, and their next request waits until the replica has applied that far, then reads £22 there. In all three, other readers see £20 until the relay deletes the card, which is within their budget.',
  caption: 'A member of staff saves £22 while the cache still holds revision 7. The delete is left to the outbox relay, so the cached card lags for a moment, and the replica is a moment behind the primary.',
  height: { large: 80, small: 108 },
});

// Two regions: a member of staff in the second region changes the price, then reloads.
// The phone layout spreads the first events further apart (the `small` overrides).
const regionBase = [
  { bar: 'primary', from: 0, to: 0.12, colour: DB, thin: true, label: '£20', small: { to: 0.22 } },
  { bar: 'primary', from: 0.12, to: 1, colour: DB, label: '£22', small: { from: 0.22 } },
  { event: 'customer', at: 0.1, label: 'save £22', colour: UPDATE, small: { at: 0.22 } }, { link: ['customer', 'primary'], at: 0.1, colour: UPDATE, small: { at: 0.22 } },
  { bar: 'replica', from: 0, to: 0.62, colour: DB, thin: true, label: '£20' },
  { bar: 'replica', from: 0.62, to: 1, colour: DB, label: '£22' },
  { link: ['primary', 'replica'], at: 0.16, to: 0.62, colour: '--muted', dash: '2 4', small: { at: 0.25 } },
  { mark: 'primary', at: 0.4, below: true, label: 'replication on its way across the ocean', small: { dy: 34, label: 'replication crossing the ocean' } },
  { bar: 'cache', from: 0, to: 0.12, colour: GOOD, label: '£20', small: { to: 0.22 } },
  { bar: 'cache', from: 0.12, to: 0.26, colour: STALE, opacity: 0.85, small: { from: 0.22, to: 0.34 } },
  { event: 'cache', at: 0.26, label: 'delete', colour: UPDATE, small: { at: 0.34 } },
  { link: ['replica', 'cache'], at: 0.7, colour: UPDATE },
];
export const regions = laneScene({
  title: 'A change made from the second region',
  lanes: [['customer', 'Staff, region 2'], ['cache', 'Cache, region 2'], ['replica', 'Replica, region 2', 'Replica'], ['primary', 'Primary, home']],
  defaultVariant: 'none',
  actions: [{ value: 'none', label: 'No marker' }, { value: 'marker', label: 'Remote marker' }],
  variants: {
    none: {
      items: [...regionBase,
        { link: ['customer', 'cache'], at: 0.38, colour: READ, small: { at: 0.46 } }, { event: 'customer', at: 0.38, label: 'reload', colour: READ, small: { at: 0.46 } },
        { link: ['customer', 'replica'], at: 0.46, colour: READ, small: { at: 0.52 } },
        { bar: 'cache', from: 0.5, to: 0.7, colour: STALE, label: '£20', small: { from: 0.56 } },
        { event: 'customer', at: 0.6, label: 'sees £20', colour: STALE, small: { at: 0.7 } },
        { event: 'cache', at: 0.7, label: 'delete', colour: UPDATE },
      ],
      outcome: ['The refill from the local replica brings back £20', 'Local refill brings back £20'],
    },
    marker: {
      items: [...regionBase,
        { event: 'cache', at: 0.03, label: 'marker', colour: SECOND, small: { at: 0, anchor: 'start' } },
        { bar: 'cache', from: 0.3, to: 0.7, colour: SECOND, track: true, small: { from: 0.4 } },
        { link: ['customer', 'cache'], at: 0.38, colour: READ, small: { at: 0.46 } }, { event: 'customer', at: 0.38, label: 'reload', colour: READ, small: { at: 0.46 } },
        { mark: 'cache', at: 0.47, label: 'marker: go home', anchor: 'start', small: { at: 0.55, below: true } },
        { link: ['customer', 'primary'], at: 0.45, colour: READ, small: { at: 0.52 } },
        { event: 'customer', at: 0.6, label: 'sees £22', colour: GOOD, small: { at: 0.7 } },
        { event: 'cache', at: 0.7, label: 'delete + marker', colour: UPDATE },
      ],
      outcome: ['The marker sends the miss to the home region: £22', 'The marker sends it home: £22'],
    },
  },
  alts: {
    none: 'A member of staff in the second region saves £22, which commits on the primary in the home region. The card in the second region’s cache is deleted, but the local replica has not received the change yet. They reload, miss, refill from the local replica at £20, and see £20 until replication arrives and the replica’s log deletes the card again.',
    marker: 'Before writing, the server sets a remote marker in the second region’s cache. They save £22, which commits in the home region, and the card is deleted locally. When they reload and miss, the marker sends the read to the home region, which has £22. When replication arrives, the replica’s log deletes the card and the marker.',
  },
  textAlternative: 'No marker: a member of staff in the second region changes the price to £22; the write commits on the primary in the home region, and the local card is deleted. They reload, miss, and the refill reads the local replica, which is still behind, so they see £20 until replication arrives and the card is deleted again. Remote marker: a marker is set in the local cache before the write. The reload misses, finds the marker, and reads from the home region instead, so they see £22. The marker is removed with the card when replication arrives.',
  caption: 'A member of staff in the second region changes the price, which is written in the home region, and reloads before replication has crossed the ocean.',
  height: { large: 92, small: 112, bottom: 22, bottomSmall: 34 },
});

// A Redis failover that loses an acknowledged delete, and replaying recent deletes.
const failBase = [
  { bar: 'db', from: 0, to: 0.12, colour: DB, thin: true, label: '£20' },
  { bar: 'db', from: 0.12, to: 1, colour: DB, label: 'commit £22' },
  { bar: 'primary', from: 0, to: 0.12, colour: GOOD, label: '£20' },
  { bar: 'primary', from: 0.12, to: 0.17, colour: STALE, opacity: 0.85 },
  { event: 'primary', at: 0.2, label: 'DEL: OK', colour: UPDATE, small: { at: 0.18 } },
  { event: 'primary', at: 0.38, label: 'fails', colour: STALE, small: { at: 0.42 } },
  { bar: 'replica', from: 0, to: 0.12, colour: GOOD, label: '£20' },
  { link: ['primary', 'replica'], at: 0.24, to: 0.3, colour: '--muted', dash: '2 4' },
  { mark: 'replica', at: 0.31, label: 'DEL lost', anchor: 'start' },
  { event: 'replica', at: 0.44, label: 'promoted', colour: SECOND },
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
        { link: ['reads', 'replica'], at: 0.6, colour: READ }, { event: 'reads', at: 0.6, label: 'hit £20', colour: STALE },
        { link: ['reads', 'replica'], at: 0.86, colour: READ }, { event: 'reads', at: 0.86, label: 'hit £20', colour: STALE },
      ],
      outcome: ['The promoted replica serves £20 until the cards expire', 'Serves £20 until they expire'],
    },
    replay: {
      items: [...failBase,
        { bar: 'replica', from: 0.12, to: 0.62, colour: STALE, opacity: 0.85, small: { to: 0.72 } },
        { event: 'replica', at: 0.64, label: 'replay DEL', colour: UPDATE, small: { at: 0.74 } },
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

// Group invalidation: what it costs depends on how often each list is read. Thirty
// seconds across; each tick is one price change, two a second.
const CHANGES = 60, READS = [0.12, 0.45, 0.78];
const nextTick = at => (Math.floor(at * CHANGES - 0.5) + 1.5) / CHANGES;
export const groups = laneScene({
  title: 'Deleting a group, against expiry',
  lanes: [['changes', 'North’s prices'], ['busy', 'Busy list'], ['quiet', 'Quiet list']],
  defaultVariant: 'group',
  actions: [{ value: 'group', label: 'Delete the group' }, { value: 'expiry', label: '30-second expiry' }],
  variants: {
    group: {
      items: [
        { ticks: 'changes', from: 0, to: 1, n: CHANGES, colour: UPDATE },
        { mark: 'changes', at: 0, anchor: 'start', label: 'each tick is a change, and deletes every list', small: { below: true, label: 'each tick deletes every list' } },
        { bar: 'busy', from: 0, to: 1, colour: GOOD },
        { ticks: 'busy', from: 0, to: 1, n: CHANGES, colour: STALE, width: 2.4 },
        { mark: 'busy', at: 0, anchor: 'start', label: 'one miss after each delete; 48 of every 50 reads hit', small: { below: true, label: 'a miss after each delete' } },
        ...READS.flatMap(at => [
          { bar: 'quiet', from: at, to: nextTick(at), colour: GOOD },
          { event: 'quiet', at, label: 'miss', colour: STALE, anchor: 'end' },
        ]),
        { ticks: 'quiet', from: 0, to: 1, n: CHANGES, colour: UPDATE, width: 1.2 },
        { mark: 'quiet', at: 0.29, label: '~20 deletes, no reads', small: { below: true, label: '~20 deletes' } },
        { mark: 'quiet', at: 0.62, label: '~20 deletes, no reads', small: { below: true, label: '~20 deletes' } },
      ],
      outcome: ['Busy list: 96% hits. Quiet list: every read misses', 'Quiet list: every read misses'],
    },
    expiry: {
      items: [
        { ticks: 'changes', from: 0, to: 1, n: CHANGES, colour: '--muted' },
        { mark: 'changes', at: 0, anchor: 'start', label: 'prices change; no list is deleted', small: { below: true } },
        { bar: 'busy', from: 0, to: 1, colour: GOOD },
        { mark: 'busy', at: 0, anchor: 'start', label: 'nearly every read hits', small: { below: true } },
        { bar: 'quiet', from: READS[0], to: 1, colour: GOOD },
        { event: 'quiet', at: READS[0], label: 'miss', colour: STALE, anchor: 'end' },
        { event: 'quiet', at: READS[1], label: 'hit', colour: GOOD },
        { event: 'quiet', at: READS[2], label: 'hit', colour: GOOD },
        { mark: 'quiet', at: 0.285, label: 'kept 30 s' },
      ],
      outcome: ['Quiet list: two reads in three hit; each list rebuilt at most every 30 s', 'Quiet list: 2 reads in 3 hit'],
    },
  },
  alts: {
    group: 'Over 30 seconds, north’s prices change twice a second, shown as ticks, and every change deletes the whole group of lists. A busy list, read 50 times a second, misses once after each delete, so 48 of every 50 reads hit. A quiet list, read once every ten seconds, is rebuilt on each read, deleted by the very next change, and deleted about twenty more times before its next read, so every read misses.',
    expiry: 'The same 30 seconds with no deletes and a 30-second lifetime. The busy list hits nearly every read. The quiet list misses on its first read, is kept for 30 seconds, and its next two reads hit.',
  },
  textAlternative: 'Delete the group: prices change twice a second and every change deletes all of north’s lists. A list read 50 times a second misses once after each delete, twice a second, so 96% of its reads still hit. A list read once every ten seconds is rebuilt on each read, deleted by the next change half a second later, and deleted about twenty times before its next read, so every read misses. 30-second expiry: nothing is deleted. The busy list hits nearly always, and the quiet list misses once, then hits its next two reads, two hits in three.',
  caption: 'Thirty seconds of north’s lists while prices change twice a second. The busy list is read 50 times a second, the quiet list once every ten seconds.',
});

// Two connections: an invalidation overtakes the reply it invalidates. The slow reply
// and the quick invalidation are drawn as two slanted lines, so the overtaking shows
// as one crossing the other.
const raceBase = [
  { bar: 'redis', from: 0, to: 0.36, colour: GOOD, label: '£20', small: { label: undefined } },
  { event: 'redis', at: 0.16, label: 'reply £20', colour: READ, small: { label: '£20' } },
  { link: ['redis', 'server'], at: 0.16, to: 0.74, colour: READ, small: { to: 0.8 } },
  { event: 'redis', at: 0.36, label: 'DEL', colour: UPDATE, anchor: 'start', small: { at: 0.32 } },
  { link: ['redis', 'server'], at: 0.37, to: 0.42, colour: UPDATE, small: { at: 0.33, to: 0.38 } },
  { event: 'server', at: 0.42, label: 'invalidate', colour: UPDATE, small: { at: 0.38 } },
];
export const race = laneScene({
  title: 'An invalidation that overtakes its reply',
  lanes: [['local', 'Local copy'], ['server', 'Server'], ['redis', 'Redis']],
  defaultVariant: 'store',
  actions: [{ value: 'store', label: 'Store the reply' }, { value: 'mark', label: 'Mark before fetching' }],
  variants: {
    store: {
      items: [...raceBase,
        { link: ['server', 'redis'], at: 0.1, colour: READ }, { event: 'server', at: 0.1, label: 'GET', colour: READ },
        { link: ['server', 'local'], at: 0.42, colour: UPDATE, dash: '3 4', small: { at: 0.38 } },
        { mark: 'local', at: 0.42, dx: 8, anchor: 'start', label: 'nothing to drop', small: { at: 0.38, label: 'nothing yet' } },
        { event: 'server', at: 0.74, label: '£20 arrives', colour: STALE, small: { at: 0.8 } },
        { link: ['server', 'local'], at: 0.74, colour: READ, small: { at: 0.8 } },
        { bar: 'local', from: 0.74, to: 1, colour: STALE },
        { event: 'local', at: 0.88, label: '£20 stored', colour: STALE, small: { at: 0.94, label: '£20' } },
      ],
      outcome: ['The old £20 is stored after its invalidation, until local expiry', '£20 kept until local expiry'],
    },
    mark: {
      items: [...raceBase,
        { event: 'local', at: 0.04, label: 'mark: fetching', colour: SECOND, anchor: 'start', small: { label: 'marked' } },
        { link: ['server', 'redis'], at: 0.1, colour: READ }, { event: 'server', at: 0.1, label: 'GET', colour: READ },
        { link: ['server', 'local'], at: 0.42, colour: UPDATE, dash: '3 4', small: { at: 0.38 } },
        { event: 'local', at: 0.42, label: 'mark removed', colour: UPDATE, anchor: 'start', small: { at: 0.38, label: 'unmarked' } },
        { event: 'server', at: 0.74, label: '£20 arrives', colour: READ, small: { at: 0.8 } },
        { event: 'local', at: 1, label: 'no mark: discarded', colour: '--muted', dash: '3 4', anchor: 'end', small: { label: 'discarded' } },
      ],
      outcome: ['The mark has gone, so the old reply is thrown away', 'Old reply thrown away'],
    },
  },
  alts: {
    store: 'A server asks Redis for the mug’s card on its data connection, and Redis replies £20, but the reply is slow. Meanwhile the card is deleted, and Redis sends an invalidation on the server’s other connection. It overtakes the reply, arrives first and finds nothing to drop. Then the £20 reply arrives and is stored in the local copy, where it stays until the local lifetime ends.',
    mark: 'Before asking, the server marks the key as being fetched. The same slow reply and quick invalidation follow, but the invalidation removes the mark. When the £20 reply arrives, the mark has gone, so the server throws the reply away instead of storing it.',
  },
  textAlternative: 'Store the reply: a server sends GET for the mug’s card on its data connection, and Redis replies £20, but the reply is slow to arrive. The card is then deleted, and Redis sends an invalidation on the separate invalidation connection. The invalidation overtakes the reply, finds nothing in the local copy, and is done. Then the £20 reply arrives and is stored, so the server serves £20 until its local lifetime ends. Mark before fetching: the server marks the key as being fetched before sending GET. The invalidation removes the mark. When the £20 reply arrives, there is no mark, so the reply is discarded, and the next read fetches the new card.',
  caption: 'Client-side caching with invalidations on their own connection. The card is deleted while a server’s request for it is still on its way back; the reply’s line is long because it is slow.',
  height: { large: 110, small: 130 },
});
