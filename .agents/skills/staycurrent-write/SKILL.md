---
name: staycurrent-write
description: Write, rewrite or repair a Stay Current article and its figures. Use when drafting or substantially revising an article, repairing accepted review findings, or adding or changing an article's figures.
---

# Write an article

The target is set by the plan: after one reading, the reader can answer the article's
exit questions, at the least cost in time and effort. Work from the brief, the exit
questions, the neighbouring scopes and the example record. A standalone article without
a plan starts with [staycurrent-plan](../staycurrent-plan/SKILL.md) in its short form. An
existing article without exit questions gets them first, as that skill describes.

## Voice and writing references

Before drafting, read the [voice guide](references/voice.md) and its four Randall Munroe
essays. That guide owns the shared prose voice, reference-reading instructions and
guidance for local repairs. It is separate from the house figure style.

## What a Stay Current article contains

- **The practitioner's world.** Use the names practitioners search for, introduced once
  the reader has seen the behaviour they name. Show the output a practitioner would
  read: plans, metrics, logs, error text. Put short code at decision points. Cover the
  failure patterns and incidents that the dossier assigns to this article.
- **Numbers.** Use real figures wherever a decision depends on magnitude, stated plainly
  with their source or measurement conditions. Use invented figures where the lesson is
  ordering or arithmetic. Gather detailed provenance in a closing section rather than
  repeating it paragraph by paragraph. State assumptions where a reader needs them to
  follow the calculation; never present an illustrative value as a measurement.
- **Confident statements.** Say what things are. Keep "not" for contrasts that prevent a
  real mistake. Mention running-example facts only where they change the lesson.
- **One implementation, general subject.** When one product illustrates a general
  subject, teach the subject's decisions. Explain the mechanism once, then gather where
  other implementations differ in ways that change a decision.
- **Parent and child.** Give a useful answer at this level, and leave the child's full
  treatment to the child. A pointer to the child is one sentence, not a substitute for
  an answer here.

## Prose stands alone

The prose carries the whole explanation. Removing every figure, including captions,
labels and controls, must leave a complete article with no further edits. Write about the
subject, not about the figure. A figure earns its place by making something felt that
prose can only state, such as timing, accumulation, contention or scale.

## Figures

For a new article or substantial rewrite, develop the visual explanation alongside the
prose, following the plan's visual coverage. The [figure guide](references/figures.md)
owns its learning target, design and checks;
[Figure style: ink and tokens](../../../docs/figure-style.md) owns its appearance.
When substantially rewriting an older article without a visual map, derive one from its
brief and exit questions. A bounded repair retains the unaffected plan and checks.

## Accuracy

Check consequential claims against primary sources, and list them under "Sources and
further reading". Keep observed behaviour distinct from illustration. A claim that an
engine behaves a certain way, presented as something seen, needs a run on a disposable
instance you started yourself; see
[database verification](references/database-verification.md).

## Continuity

A collection's example record in `docs/coverage/` fixes the shared facts, such as
`application-caching-2026-10-28-example.md` for the caching collection. Develop scenarios
from it and keep names, values and roles consistent. When the article needs a fact the
record lacks, propose it to the coordinator rather than inventing one, because another
writer may be relying on the same record. Familiar figures
should evolve as the explanation develops, keeping roles and visual meanings recognisable.

## Repairs

Treat each finding as a reader's problem, not wording to insert. Make the smallest change
that still reads as one piece: reword, reorder, cut or move material, and restructure when
the problem needs it. Reread the surrounding explanation and every later use of what
changed, and recheck any claim the repair touches. A repair fixes what its findings name;
it does not start a wider restyling.

After substantive prose repairs, reread the whole article in order. Several local fixes
can introduce repetition, defensive asides or a broken transition. This is the repairer's
coherence check; it does not start another independent review round. A bounded factual
or typographical correction needs its affected explanation and later uses checked.

## Done

- For a new or substantially rewritten article, reread the whole piece from the reader's
  starting point, once with the figures omitted. Answer each exit question from the
  article alone and close any gap. A bounded repair checks the affected reasoning and
  exit questions, retaining checks the change does not invalidate.
- For an integrated article, build, then run
  `pnpm check -- --rule=dense-prose --page=<route>`. Reread each flagged sentence in
  place, and rewrite it if a reader would have to read it twice. The counts show where
  to look, not whether the writing works. For a prose-only draft, check by reading and
  record rendered checks as pending; do not integrate solely to obtain them.
- For commissioned figures, check the sequence against its coverage map and the figure
  guide, including a figures-only preview for independent comprehension review. Check
  new or changed figures in both themes at desktop and 375 px. Retain unaffected checks
  for local repairs.

Return an integrated article on its branch, previewed on a `/review/` route as the
repository's instruction file describes under Delivery. With it, give the check results
and the commands that produced them, any scope or example changes you propose, and any
limits on the evidence, such as rendered checks you could not run. In a collection, the coordinator arranges review. A standalone
article goes on to the four lenses in [staycurrent-review](../staycurrent-review/SKILL.md),
unless the owner asked for an unreviewed draft. Publication is a separate decision for
the owner.
