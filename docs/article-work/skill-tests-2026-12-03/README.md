# Model and skill tests on Cache keys, 3 December 2026

The owner found the rewritten caching collection hard to read because it sounded like a
language model. These tests chose the models and checked the rewritten skills. Each run
was a fresh agent; one run per setting, so they are a strong signal rather than proof.

## Writers

The same request ("rewrite *Cache keys* using the staycurrent-write skill") on the live
article, branches `test/*` (local only):

| Run | Read the Munroe essay | Result |
|---|---|---|
| Sonnet, published skills | No | Light edit; about 50 words cut; voice unchanged |
| Sonnet, rewritten skills | No | Light edit; "A key is a promise" and "The customer bought nothing" kept |
| Opus, medium, rewritten skills | Yes | Retold; aphorisms gone; found a miscount; dense-prose warnings 19 to 0 |
| Opus, low, rewritten skills | Yes | Retold, looser and 7% longer; added a signpost; no miscount found |

## Readers

The "A reader" perspective of the rewritten review skill, on the live article:

| Reader | Register | Other |
|---|---|---|
| Sonnet | Low ("slightly model-ish aphorisms") | Length and structure |
| Opus, low | Missed; praised "a key is a promise" | Glanced at each figure's default tab |
| Opus, medium | Medium, with quotes | Found two live figure errors: Figure 11 shows £20 on the trade and euro cards; Figure 10 says 0.5 s where the code uses 0.05 s |

## Decision

The owner chose Opus at medium effort for writing. On this evidence, Opus at medium also
takes every review; the orchestrate skill records it.
