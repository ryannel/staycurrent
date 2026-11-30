# Operating a cache: first visual reading, v3

Lens: first visual reading (`.claude/skills/staycurrent-review/lenses/first-visual-reading.md`),
then an informed comparison.

- Build: figures-only preview at `http://127.0.0.1:4530/review-figures/operating-caches/`,
  stated as commit 4ecd03b.
- Figures read: 1, 4, 9 and 10. The others were glanced at for context only, through
  their visible text and captions.
- Viewports: 1280 px desktop and 375 px, each in light and dark (`prefers-color-scheme`).
- Variants: all five Figure 1 outcomes (Valid hit, Miss, Found, unusable, Cache error,
  Fill refused). Figures 9 and 10 have no variants; they were replayed.
- Motion: I observed transitions. Light desktop frames were captured at 0.8 to 12 s for
  Figure 1, 0.5 to 14 s for Figure 9 and 0.5 to 40 s for Figure 10. The other
  combinations were captured settled, at 14 s. Every figure was scrolled into view first.
- Prior exposure: I had not seen this article, its plans or its reviews before this pass.
  One caveat: the scratch folder I first wrote screenshots into already held other
  sessions' files, including a `prose.txt`. I did not open any of them and moved my work
  to a fresh folder.

## Part 1: account before the learning goals

### Figure 1: one request, five outcomes

**Setup.** An App connects to a Server. The Server has two paths: one to Redis, and one to
PostgreSQL through a gate labelled "admission". On the right are three groups of counters:
Redis INFO (keyspace_hits, keyspace_misses), Application (valid hits, misses, found
unusable, cache errors, fills admitted, fills refused) and PostgreSQL (card queries).

**What happens.** Each variant sends one request dot from the App to the Server and then
to Redis. The counters reset for each variant, and the settled frame adds a two- or
three-line summary under the diagram.

- Valid hit: Redis returns "£20.00 r1". keyspace_hits +1 and valid hits +1. The App
  shows £20.00. Summary: "Redis counted a hit / the application a valid hit".
- Miss: Redis returns "nil". keyspace_misses +1 and misses +1. The fill passes admission,
  PostgreSQL pulses, and fills admitted +1 and card queries +1. Then a dot carries the
  value back into Redis, and the App shows £20.00.
- Found, unusable: Redis returns "schema 2". keyspace_hits +1, but on the application
  side found, unusable +1. Then the same fill path as a miss runs. Summary: "Redis counted
  a hit / the application rejected it / one admitted fill".
- Cache error: Redis shows a red cross and "no reply in 10 ms". Neither Redis counter
  moves. Cache errors +1, then a fill is admitted and the App gets £20.00.
- Fill refused: Redis misses. The admission gate turns into a red bow-tie, fills refused
  +1, PostgreSQL is untouched, and the App shows "price unavailable". Summary adds
  "reduced card, no source read".

**What I conclude.** Redis's own counters cannot tell a usable hit from an unusable one,
and they do not see timeouts at all. The application has to count valid hits, rejections,
errors and refusals itself, or it will misread its cache. This is shown, not supplied: the
paired counter columns make it visible in every variant, and the caption says it outright.
I also learnt that a refused fill degrades the response rather than loading the source.

**Where I hesitated.**

- I read "schema 2" as a value in a format the reader does not expect. I supplied that
  from prior knowledge, because nothing shows which schema the reader wanted.
- "P7" in the caption is never shown in the drawing, and "card" appears only in the
  "card queries" counter.

**Motion and controls.** The motion is useful. The response chip in the Redis-to-Server
step and the +1 chips arrive in causal order. The variant buttons are clear.

At 375 px the counters move below the diagram and stay legible. Dark mode is fine.

### Figure 4: causes of a falling valid-hit ratio

**Setup.** This is a static table with columns Cause, What the counters show, and One
intervention. It has seven rows: Eviction, Memory full with writes refused, More
variants, Cold namespace, Restart, Shorter lifetime, and Unusable values.

**What I conclude.** I can use it as a triage key. The fastest discriminator is which
counter moves:

- evicted_keys up means eviction.
- Eviction and expiry flat, but OOM errors and rejected SETs up, means the memory is
  full and writes are refused.
- A changed run_id means a restart.
- expired_keys up, or avg_ttl down, means a shorter lifetime.
- Steady keyspace_hits with rising application rejections means unusable values. This
  ties back to Figure 1's "found, unusable" lesson.
- Misses on a new prefix after a release mean a cold namespace.
- Rising distinct keys and db0:keys mean more variants.

The interventions follow sensibly.

**Where I hesitated.**

- Memory full, writes refused: the advice to "choose an eviction policy" implies the
  current policy evicts nothing. I inferred that from prior knowledge; the row does not
  name the policy.
- The caption says each row pairs "one Redis or application signal" with one
  intervention. Several rows list two or three signals, which is fine but not what the
  caption says.
- Desktop typography: the code chip `errorstat_OOM` breaks across lines as "errorstat_" /
  "OOM". At 375 px it fits on one line.

There is no motion. It is legible in both themes and at both widths.

### Figure 9: a bound for the first step

**Setup.** Three horizontal stacked bars: 1%, 10% and 50% of traffic to v2. Each bar has
"v1 fills" (blue) and "cold v2 fills" (orange). A dashed line marks "allowance 2,000",
and the axis runs from 0 to 10,000 fills a second.

**What happens.** The bars grow from zero, and the 50% bar briefly stops near the
allowance before extending. Then the sums appear:

| Step | Sum shown | Colour |
|---|---|---|
| 1% | 1,188 + 200 ≈ 1,390 | green |
| 10% | 1,080 + 2,000 ≈ 3,080 | red |
| 50% | 600 + 10,000 ≈ 10,600 | red |

**What I conclude.** If every v2 request misses and nothing is shared, the v2 part equals
the share of the 20,000 requests. The v1 part shrinks as its share falls. Only the 1%
step stays under 2,000, so the first step must be tiny or the database is flooded. This
is shown, and the colour coding of the sums makes the verdict quick.

**Where I hesitated.**

- I had to work out where 1,188 comes from. It is 19,800 × 6%, which implies a v1 miss
  rate of 6% (a 94% hit ratio). I got that from Figure 3's 94%; Figure 9 does not show it.
- "≈" is used for 1,080 + 2,000 = 3,080 and 600 + 10,000 = 10,600, which are exact. It
  made me wonder briefly what was being rounded.
- The momentary pause of the 50% bar at about the allowance during growth (around 3 s)
  could be mistaken for a cap, if a reader paused there.
- The allowance line is drawn behind the bars, so on the 10% and 50% rows it shows only
  as short stubs. At 375 px it is a stub between the rows, labelled under the 50% bar.
  The comparison still reads through the numbers.

Legible in both themes and at both widths.

### Figure 10: a modelled rollout

**Setup.** A time series of "Card fills demanded a second, v1 and v2 together, before
admission" over about 7.5 minutes. Two horizontal lines mark the allowance (2,000, red
dashed) and the permit (1,900, green dotted). Steps are labelled along the top: 1%, 5%,
50% (in red), 5%, 10%, 25%, 45% and 100%. Shaded 30-second bands sit before each step.

**What happens.** The line draws left to right. Each step causes a jump, then a decay as
v2 warms. The 5% to 50% jump spikes to about 2,950, with a red sliver above the
allowance and the note "step too large: refused fills, stop, back to the last good step,
5%". After that, 10%, 25% and 45% are taken. The 25% and 45% steps carry the note "split
traffic: each card is filled in both namespaces", and they peak near the allowance. At
100% demand falls to about 1,000, then bumps back with the note "copies saved together
expire together, 30 s on". The animation settles by about 12 s.

**What I conclude.**

- Shared fills and partial warmth make real steps far cheaper than Figure 9's bound.
- You advance only after 30 seconds of calm under the permit.
- A greedy step overshoots and is rolled back.
- The costliest phase is the middle of the split, not the end.
- Finishing at 100% lowers the load, with a later echo when the copies made together
  expire together.

**Where I hesitated.**

- **Permit versus allowance.** The peaks of the 25% and 45% steps go above the 1,900
  permit, but nothing happens. Only the 50% spike above the 2,000 allowance trips a stop.
  From the drawing I infer that the permit gates the next step and the allowance is the
  limit that refuses fills. That reading is mine; the figure does not say what crossing
  the permit means.
- **The 45% step.** Its plateau sits just under the permit, so I had to look closely to
  confirm that the shaded band before 100% really was "under". That may be the point,
  but it is tight.
- **Phone width.** At 375 px:
  - The annotations shrink to roughly 8 px text: "too large: stop, back to 5%",
    "split: each card filled in both" and "echo after 30 s".
  - "echo" is a less explanatory word than the desktop wording.
  - The vertical step line at 1 minute crosses the "permit 1,900" label.
  - The red refused-fills sliver is barely visible.

**Motion and controls.** The motion is useful: drawing over time makes the step-wait-step
rhythm legible. Dark mode is fine.

### What the four figures taught me together

A cache's health is judged by application-side valid hits, not Redis hits (Figure 1).
When the ratio falls, specific counters point to specific causes (Figure 4). A new
namespace or format must be rolled out in small steps, sized against what the database
can absorb (Figure 9). Each step should then be advanced only after a calm period, with
a stop that rolls back an oversized step (Figure 10).

I can predict that a 10% first step into a cold namespace would overflow a 2,000
allowance. I can also predict that a schema change will show as steady keyspace_hits
with falling valid hits.

**Remaining questions:**

- What exactly is "admission": a rate limit, a semaphore, or something else?
- Why are the permit and the allowance different numbers, and what happens if demand sits
  between them?
- Where did the 6% v1 miss rate come from?

## Part 2: informed comparison

(Written after reading the earlier findings and the article.)
Inputs:
- The two Medium findings, V1 and V2, in `operating-caches-visual-v2-informed.md`.
- The rendered article at `/learn/databases/application-caching/operating-caches/`,
  read in the same build.

### Figure 1

**Did my account match?** Yes. The prose's lesson is that Redis counts an unusable value
as a hit and counts nothing for an error. A refused fill reaches neither Redis nor
PostgreSQL, so the useful counters live in the application. I took exactly that from the
figure alone.

**What the prose supplies:** the reason a value is unusable ("a format the reader does
not understand"), which I had supplied myself.

**Still open (Low, carried from v2's V10):** the prose says "one of four ways" and the
caption says "five ways". This did not hurt my reading.

### Figure 4

**Did my account match?** Yes. The triage reading by distinguishing counter matches the
prose and its three worked causes. The prose names `noeviction` as Redis's built-in
policy, which confirms my inference for the memory-full row.

**V2 is resolved.**
- The row is now "Memory full, writes refused", with "application fill errors" as its
  evidence.
- Figure 1 alone uses "Fill refused" for admission.
- In my first reading I never conflated the two, and I wrote the row up as a Redis-side
  OOM refusal without prompting.

**New Low findings, both cosmetic:**
- On desktop the `errorstat_OOM` chip wraps as "errorstat_" / "OOM".
- The caption says each row pairs "one" signal with one intervention, but most rows list
  two or three signals. "With the signals that distinguish it" would be accurate.

### Figure 9

**Did my account match?** Yes. It is a worst-case bound that leaves only the 1% step
inside the allowance.

**What the prose supplies:** the 94% v1 ratio behind 1,188 and 1,080 ("With v1 at 94%").
A figures-only reader has to borrow it from Figure 3.

**Low findings:**
- The v1 miss rate is not stated in the figure. A "v1 at 94%" note beside the legend
  would let the arithmetic stand alone.
- "≈" is used for exact sums (3,080 and 10,600).
- During growth the 50% bar briefly pauses near the allowance. A reader who pauses there
  could take it for a cap.
- The allowance line is hidden behind the 10% and 50% bars, and at 375 px it is a stub.

### Figure 10

**Did my account match?** Largely, yes. I took the intended lessons, and each is in the
prose:
- Real steps cost far less than the bound.
- Advance only after a calm 30 s under 1,900.
- An oversized step overshoots, stops and returns to the last good step, 5%.
- The split middle costs most.
- The load drops at 100%, with an echo 30 s on.

I did not take one thing: the relation between the permit and the stop. The prose
answers it (lines from the article as rendered):
- The step permit needs fills "settled under 1,900 a second" for the last 30 seconds
  "with no refusals".
- The stop is "any refused fill for 5 seconds".

So a brief excursion above 1,900 at the start of the 25% and 45% steps is legitimate,
and only the 50% overshoot into refusals trips the stop. The caption's "stay under the
1,900 permit for 30 seconds (shaded)" does carry the settling idea, and the shading makes
it checkable. What the drawing leaves implicit is that crossing 1,900 is not itself a
stop.

**V1 is resolved.**
- The 1,900 permit is drawn as a labelled dotted line beside the dashed 2,000 allowance.
- The 30-second windows before each step are shaded.
- The caption names both.
- From the figure alone I could check that each step was taken after a shaded window
  under the line, and see how little room the 25% and 45% plateaus leave. That was V1's
  point.
- "Permit" is used consistently in the caption, the chart and the prose. The change
  record's row is "Permit the next step".

**Still open, all Low:**
- **What trips the stop.** A short label at the 50% spike, such as "refused fills ⇒
  stop", would tie the stop condition to the allowance rather than the permit. The
  current note has "refused fills, stop" on desktop but "too large: stop" at 375 px. The
  desktop wording nearly does this already, so this is Low.
- **The 45% plateau.** Its plateau sits at about 1,870 in the drawing, against the
  prose's "1,750 to 1,850". The difference is small, but it makes the final permit window
  look marginal.
- **375 px, carried from v2's V8.**
  - The annotation text is about 8 px.
  - "echo after 30 s" replaces the desktop's explanatory wording.
  - The step line at 1 minute crosses "permit 1,900".
  - The refused-fill sliver is barely visible.
- **Earlier echoes, carried from v2's V4.** The echoes after earlier steps (dips and
  recoveries at about 2.6 and 3.6 minutes) are still unlabelled. The prose says every
  step's burst echoes.

## Findings, ranked

| # | Severity | Figure | Finding |
|---|---|---|---|
| — | resolved | 10 | V1: the 1,900 permit is drawn, and the 30 s windows are shaded. |
| — | resolved | 1, 4 | V2: Figure 4's row is renamed "Memory full, writes refused", so "fill refused" now means only admission. |
| L1 | Low | 10 | The drawing does not say that crossing the permit is not a stop, and that only refused fills above the allowance trip one. The desktop spike note nearly carries this; the phone note drops "refused fills". |
| L2 | Low | 10 | Phone layout: about 8 px annotations, "echo after 30 s" wording, the step line through "permit 1,900", and a faint refused sliver. The earlier echoes remain unlabelled (v2's V4 and V8). |
| L3 | Low | 9 | The 94% v1 ratio behind 1,188 and 1,080 is not shown. "≈" is used on exact sums. The allowance line is hidden behind the bars, and is a stub at 375 px. |
| L4 | Low | 4 | `errorstat_OOM` wraps mid-token on desktop. The caption's "one signal" understates rows that have several. |
| L5 | Low | 1 | "Four ways" (prose) against "five ways" (caption), carried from v2's V10. |

There are no Critical or Medium findings.
