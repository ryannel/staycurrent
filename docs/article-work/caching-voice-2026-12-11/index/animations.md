# Application caching: the animations

Reviewer perspective: the animations (staycurrent-review), against the figure guide and
`docs/figure-style.md`.

**What was reviewed.** The built page served at
`http://localhost:4630/learn/databases/application-caching/`. That server serves
`/home/user/c3snap-index`, built from the `c3/index` worktree
(`/home/user/caching-wt/c3-index`, commit 27ca2bb2). The prose and figure sources were
read from that worktree. Its `copy.mjs` and `coldstart.mjs` differ from
`claude/focused-cerf-opp432`.

**How.** I drove all 15 figures and all 35 tabs with Playwright, using a controlled
clock. Each was sampled at 15, 30, 45, 60, 75 and 90 per cent and at the settled final
frame, at 1280 px and 375 px, in light and dark: 980 frames. No console or page errors
were reported. With reduced motion, every figure shows its final frame and Pause is
hidden. The variant tabs work from the keyboard (Enter on a focused tab switches the
variant and sets `aria-pressed`). I also checked each figure's numbers against the
prose: hit and miss counts, means, break-even points, page counts, eviction times and
timeline order.

## Verdict

One Critical finding: the refresh-ahead tab of Figure 9 contradicts the prose. Otherwise
the figures agree with the text and the code, are legible in both themes at both widths,
and settle on frames that hold the lesson. I found nothing at Medium. The Low items are
polish.

## Critical

### C1. Figure 9, Refresh-ahead: the server reloads the entry, but the prose says the cache does

- **Where:** Figure 9 ("Read and write patterns"), tab *Refresh-ahead*.
- **Observed:** The reload runs Server → Database → Server → Cache (`patterns.mjs`,
  `legs.ahead`: `['S','DB'…]`, `['DB','S'…]`, `['S','C'…]`). The text alternative says
  the same: "the server reads £20 from the database again and saves a fresh copy". The
  prose says: "**Refresh-ahead.** The cache reloads popular entries shortly before they
  expire". Two more things are missing from the drawing:
  - Nothing shows that the copy is close to expiry. The cache holds `mug £20` before
    the reload and `mug £20` after it, so the reload changes nothing a reader can see.
  - The settled frame inks the same three paths as Cache-aside (Customer–Server,
    Server–Cache, Server–Database). Only the outcome line distinguishes the two tabs.
- **Reader's problem:** The caption says the read patterns "differ in who goes to the
  database, and when". In this tab, the figure says the application goes to the
  database, which is cache-aside's answer, while the text says the cache does. A reader
  comparing the tabs comes away thinking refresh-ahead is cache-aside done early by the
  server. They also can't see "before it expires", which is the whole point of the
  pattern.
- **Possible repair (the writer's call):** Have the cache (its loader) go to the
  database, as the Read-through tab already does with the Cache–Database path. Show the
  copy's remaining life running down before the reload, then reset by it, and bring the
  reader's hit after the reload. Update the text alternative to match.

## Medium

None.

## Low

1. **Figure 2 (cache-aside) leaves out the key and the 30-second expiry.** The prose
   just before it introduces the key `card:glaze:mug` and says the card is saved "and
   tells the cache to forget it after 30 seconds". The code below the figure uses
   both. The figure's chips say only `mug` and `mug £20`, and nothing marks a lifetime.
   It doesn't contradict the text, but it misses the chance to tie the figure to the
   code.
2. **Figures 1, 2, 3 and 9: travelling chips land on the value chips.** When a request
   arrives at the database, its `mug` or `£20` chip sits on top of the database's
   `mug £20` / `mug £22` chip, so the value is hidden for that moment (for example, the
   Figure 1 frames at 45% and 75%). The same happens at the cache in Figures 2 and 9
   (`£20` over `mug £20`, and `delete` over `mug £20` in Write-around). The settled
   frames are clean.
3. **Figure 9, Write-behind: coral marks the database.** While only the cache holds
   £22, the database chip turns coral. Figures 3 and 4 define coral as "a copy that no
   longer matches the database", so here the colour points at the source of truth.
   Figure 9's caption doesn't define its colours.
4. **Figure 10 (placement): where the cache contents are shown.** In the shared panel,
   the contents are product-coloured chips below the ring, beside Server B and over the
   Server B–cache path (on a phone, "mug spoon bowl" sits left of the ring, among the
   paths). In the local panel, the contents are plain text beside each ring. At a
   glance, the shared chips can read as belonging to Server B. The "in process" labels
   also sit on the curved Server–Database paths.
5. **Figure 6 at 375 px: the mean label overlaps the bars.** On the 50% tab, "mean 10.6
   ms" is drawn across three miss bars. It's readable thanks to its halo, but crowded.
6. **Figure 7: each tab rescales the y-axis.** The three tabs look alike, so the drop
   in what a cache can save (19.6 ms against 0.1 ms) comes through only in the subtitle
   text. The crossing point, which is the main lesson, reads clearly.
7. **Figure 4 at 375 px.** On Commit-then-delete, the `commit £22` and `delete` chips
   touch. The hit and save connectors cross the "Card reads" lane label (and "Cache"
   in Expiry only).
8. **Figure 5, 30-second tab: the vase's note.** It says "its copy dies unused", but
   both of the vase's copies expire unused.
9. **Figure 13, Refuse new writes, desktop.** The outcome line ("Nothing new can be
   cached while memory stays full; the jug keeps missing") fills the drawing's full
   760-unit width, edge to edge.
10. **Figure 14: the 10 ms limit line runs behind three row notes** ("0.4 ms: card from
    the copy", "20.8 ms: built and saved", "30 ms: gave up…"). The halo mostly hides
    it, but the line still shows through the letters.
11. **Dark theme: amber has two meanings.** In dark, `--c2` and `--db` are the same
    colour (#d6ac67). So Customer 3's chips in Figure 1, and the `commit`/`delete`
    chips in Figure 4, share the database's colour. Labels carry the meaning, so
    nothing is lost.
12. **Figure 15's caption says "The shape of each curve is illustrative."** The figure
    style puts provenance in the closing section on where the numbers come from, not in
    captions. The "About the numbers" section already says this.

## What works (keep in any repair)

- **Figure 4 (price change)** is the strongest figure. All four tabs match the prose
  exactly:
  - Commit-then-delete shows the hit on stale £20 between the commit and the delete.
  - Delete-then-commit shows the refill saving £20 back.
  - Expiry-only shows the stale copy lasting until it expires.
  - A late save shows the delete finding nothing, the late save landing coral, and
    "30 s pass" before it expires.

  The colour rule (teal while the copy matches, coral after the commit) carries the
  argument.
- **Figure 3's** Checkout tab ("The card showed £20 and checkout charged £22") makes the
  prose's browsing-versus-checkout rule concrete.
- The numbers in Figures 5, 6, 7, 12 and 13 all agree with the prose:
  - Figure 5: the bowl's 5 of 8 and 7 of 8, the vase's 0 of 2 and 1 of 2, and the mug's
    99.9% from about 5 misses in 7,500.
  - Figure 6: means of 10.6, 2.4 and 1.4 ms.
  - Figure 7: break-even at 4%, 24% and 89%.
  - Figure 12: 5 misses, then 5 reads or 1, with the sixth caller hitting at 22.4 ms.
  - Figure 13: the spoon evicted with 14 s left and the plate with 16 s left.
- **Figure 10's** counters (6 misses against 3, and "8 lookups in memory" against "8
  lookups over the network, 0.4 ms each") carry the local-versus-shared trade in one
  frame.
- **Figure 11** ("Both lookups are hits") makes the silent wrong answer visible.
- **Figure 14** gives the timeout its 30 ms alongside the miss's 20.8 ms, as the prose
  does.
- **Figure 15's** scaled-down tab shades the overload and holds it flat after the
  restart, which shows the self-sustaining failure the prose attributes to Bronson et
  al.
- The phone layouts are drawn separately, not shrunk, and all are legible at 375 px.
  The dark theme holds contrast throughout.
