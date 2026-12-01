# Cache keys: writer notes

1 December 2026. Writer working from the `staycurrent-write` skill in worktree
`/home/user/caching-wt/cache-keys`, branch `rewrite/cache-keys`. Committed, not pushed.
Preview: `APPLICATION_CACHING_DRAFT_PREVIEW=1 pnpm dev --host 127.0.0.1 --port 4502`, then
`/review/application-caching/cache-keys/`.

## Started from

- Ground: the `cache-keys` brief in `docs/coverage/application-caching-2026-10-28.yaml`;
  shared example `docs/coverage/application-caching-2026-10-28-example.md`; the fixed
  overview `src/articles/application-caching/index.astro` (its collision figure, the
  per-customer key, the bowl's eight views, 30-second TTL, 250 views a second, twenty
  servers). Sibling briefs used for handovers, not their current text.
- Voice: read Randall Munroe's "Relativistic Baseball" in full (fetched
  `https://what-if.xkcd.com/1/` with curl and stripped the markup). Taken: one concrete
  thing followed step by step, each step following from the last, plain words, a quiet end.
- The old `cache-keys.astro` was replaced, not revised.

## Article

`src/articles/application-caching/cache-keys.astro`, `cache-keys.meta.json` (description
updated; status left `published`, as the overview did, since this file is what the
published route serves once integrated).

Sections: opening from the overview's two mistakes; What a cache key promises (two failure
directions; the bowl's hits under three keys); Finding the inputs (follow the build, hidden
inputs, a context record, key on resolved values, changes are not inputs); Keys for queries
with options (four addresses for one list, why sorting the query string merges two sort
orders, parse into the query that runs); Encoding (colon collisions, poisoning, escaping,
structured values, readable prefix plus SHA-256 digest, short hashes, Redis Cluster braces);
Access (audience as a key part from the session, never permission; staff preview; personal
data in a shared card, Steam 2015); Format versions and rolling deploys (version in key and
in value, refuse and leave in place, when to bump, deletes cover every live version,
two-deploy alternative); Caching absence (marker, three cares, timeout is not "not found",
RFC 2308); Testing a key scheme (five properties; keys built by another program, shared
test vectors); North's key scheme (table, handovers).

Handovers as the brief sets them: source revisions and affected answers to Freshness and
invalidation; key bytes in memory to Cache memory and eviction; reader code to Caching with
Redis; limiting fill work to Handling cache misses; hot keys, cluster slots and rolling out
a key change to Operating a cache.

## Figures (9 animations)

New code in `src/components/application-caching/keys/`: `KeyFigure.astro` (a copy of the
overview's `BounceFigure` wrapper using the shared player `delight/player.mjs` and
`bounce/bounce.css`), `scenes.mjs`, `kit.mjs`, and one scene per figure, drawn with
`bounce/ink.mjs` (role icons from `relational-motion/drawing.mjs`). `split.mjs` imports
`outcomes` from `bounce/lifetime.mjs` so the bowl's hits use the overview's own rule.

| # | Scene | Shows | Variants |
| --- | --- | --- | --- |
| 1 | split | the bowl's 8 views: 5, 2, 0 hits | per shop / add language / add customer |
| 2 | inputs | request fields → used parts → key | reader in France / in Britain |
| 3 | locale | 6 headers → 6 keys or 2 locales | key on header / on locale used |
| 4 | query | 6 addresses → keys; sorted text merges two lists | as sent / sorted / parsed |
| 5 | encoding | colon join collides; escaping; digest | join / escape / digest |
| 6 | audience | audience from session vs address; greeting in shared card | three tabs |
| 7 | deploy | 6 requests, old and new formats | one key / refuse, save over / refuse, leave it / version in key |
| 8 | absence | teapot misses, cached absence, timeout saved as absence | three tabs |
| 9 | vectors | updater deletes old key (0 deleted) vs all eight | two tabs |

Removed: the old article's unused figure components in `keys/` (`Anatomy`, `Encoding`,
`Outcomes`, `Permission`, `Versions` `.astro` and `keys.css`); nothing imported them. The old
`keys/encoding.mjs` is replaced by the new scene of the same name.

## Shared files

No shared file (`stories/`, `bounce/`, `delight/`, `src/lib/`) was changed.
`stories/art-cache-keys.mjs` (old article only) is left in place for the coordinator.
The article keeps an anchor `id="hash-tags"` on its Redis Cluster paragraph because the
current (old) `versioned-fills.astro` links to `cache-keys/#hash-tags`; without it the
build's internal-links rule fails. The new versioned-fills may drop that link.

## Proposals for the shared example (coordinator)

The article adds, as illustrations: north writes cards in British English and French
(`en-GB`, `fr-FR`, "Mug bleu") and prices in pounds and euros (mug €23); trade customers
see a trade price (mug £16); a discontinued teapot; a 10-second absence lifetime; a separate
price-updater program in JavaScript. North's resulting card key is
`card:v1:north:mug:en-GB:GBP:public` (type, format version, shop, product, locale,
currency, audience). Caching with Redis "applies the key from Cache keys"; it should use
this form, or say it shows the overview's short form.

## Claims and sources (checked 1 December 2026)

- Redis keys page: binary-safe keys, long keys costly, hash instead, `object-type:id`,
  512 MB maximum. Memcached protocol.txt: 250 characters, no control characters or
  whitespace. Django cache docs: prefixes, versioning, KEY_FUNCTION, key warnings.
- Spring docs: default key generation; Spring 4.0 change, "could cause unexpected key
  collisions" (quoted).
- Kettle, Practical Web Cache Poisoning: "any difference in the response triggered by an
  unkeyed input may be stored and served to other users" (quoted).
- Valve, Update on Christmas issues (store.steampowered.com/news/19852): "incorrectly cached
  web traffic for authenticated users" (quoted), 11:50–13:20 PST, about 34k users,
  billing addresses and purchase history.
- RFC 2308 sections 5 and 7.1: negative answers carry their own TTL; server failures MAY
  be cached, at most five minutes, against the specific query tuple.
- RFC 9110 12.5.5 and RFC 9111 4.1 (Vary); RFC 8785 abstract; Python json defaults
  (`separators` (', ', ': '), `ensure_ascii` True); Redis Cluster spec hash tags.

## Observed (evidence/)

All on 1 December 2026, this machine:
- `keys.py` (Python 3.13.18): seven tests pass; writes `vectors.json`. Output in
  `keys-py-output.txt`.
- `keys.mjs` (Node 22.23.5): 9 of 9 vectors match; default `JSON.stringify` and
  `encodeURIComponent` outputs. `keys-node-output.txt`.
- `unpinned.py`: Python default `json.dumps` bytes and digest differ from the pinned
  form and from Node's (`5a417bc8…` against `8c9bd805…`). `unpinned-output.txt`.
- `HashCode.java` (OpenJDK via `java HashCode.java`): `Aa` and `BB` both 2112.
- `redis-delete.sh`: disposable Redis 7.0.15 on port 56402, no persistence, instance
  confirmed by its config dir, removed afterwards: eight card keys set, `DEL
  card:north:mug` returns 0, the eight are deleted with 8. `redis-delete-output.txt`.
- `python3 -c "print(int(0.29*100))"` printed 28.

## Checks

| Check | Command | Result |
| --- | --- | --- |
| Build and site check | `pnpm build` | passes; no error-level issues |
| Prose density on this page | `pnpm check -- --rule=dense-prose --page=/learn/databases/application-caching/cache-keys/` | ok (six warnings in the first draft rewritten) |
| Site check tests | `pnpm test` | pass |
| Rendered frames: 9 frames of every figure and variant, 1280 px and 375 px, light and dark, text overlap and overflow | `node evidence/frames.mjs http://127.0.0.1:4502 frames` | "no text overlaps or overflow found" (`evidence/frames-output.txt`); earlier runs found transient overlaps of moving chips with labels, all fixed |
| Controls: plays when visible, Pause/Resume, settles without looping, focus moves to Replay, Replay restarts, every tab by keyboard relabels and restarts, text alternative, no sideways scroll at 375 px, reduced motion shows final frame | `node evidence/controls.mjs http://127.0.0.1:4502` | 0 failures, 205 checks (`evidence/controls-output.txt`) |
| Visual review of contact sheets | `frames/` (1280 light and 375 dark kept, downscaled) | looked at every figure; fixed a key-row pulse that swept the drawing, phone labels clipped at the left edge, crowded log columns and labels on paths |

`evidence/sketch.mjs` is the drafting harness used before the page existed; the checks
above are the ones that count.

## Not checked

- Colour contrast was not measured separately; figures use only the house tokens.
- Screen-reader output was not listened to; each figure has an `aria-label` per variant
  and a "Figure as text" alternative.
- No review perspectives were run; review is arranged by the coordinator.
