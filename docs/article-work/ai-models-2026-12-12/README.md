# AI models collection, December 2026

**Commission (owner, 12 December 2026):** plan a collection on AI models for engineers,
delivered in batches. This stage is planning only. Nothing is written or published until
the owner reviews the plan and commissions a batch. Work stays on branch
`claude/inspiring-babbage-onjlvb`. Coordinator: the owner.

**Plan:** `docs/coverage/ai-models-2026-12-12.yaml`; reference sheet and example rules
`docs/coverage/ai-models-2026-12-12-reference.md`; checked sources
`docs/coverage/ai-models-2026-12-12-sources.md`.

## The reader

An engineer who uses AI models and builds with them: writing software, making games,
creating 2D and 3D assets, working across image, video, sound and text. They want to work
as an expert practitioner: understand what a model is and why it behaves as it does,
read a model description and know what it implies, choose models, sizes, quantisation and
hardware, adapt models with existing software, control what models produce, test results
properly, design systems that use models, and follow the field without being misled.

They are not training foundation models, doing research mathematics or collecting tips
for particular products.

## Rules the owner set

1. **First principles, built upwards.** Teach the underlying mechanisms so readers form
   an intuition, for prompting and for system design, that they could rebuild for a new
   model themselves.
2. **Durable only.** Include a topic if it can be explained from the mechanism and would
   still hold if the leading model changed next year. No prompt recipes, product how-tos
   or model rankings. A "this is how to prompt" article is out; a principle such as
   "everything in the context conditions the output, including what you tell the model
   not to do" is in, explained from attention and conditioning. One overview article is
   explicitly dated and written to be revised; nothing else is.
3. **Mechanism → implication → decision → check.** Explain a mechanism only as far as it
   changes a decision a practitioner makes, then teach the decision and how to verify
   it. The owner's examples: understand what each family of quantisation does, what it
   means for a quantised model and how to choose between them; for LoRA training, assume
   the reader uses existing software, and teach the steps, what each setting does, how
   to choose values and how to test each saved checkpoint.
4. **Little training.** Training is explained only as far as it explains behaviour.
   Readers are not taught to pre-train models.
5. **Settings by effect, not by value.** Explain what a setting does and its common
   names; teach readers to find good values by testing rather than giving defaults that
   date.
6. **Testing is a running thread.** Introduced in the foundations and reused by later
   articles: comparing checkpoints, quantisation levels, prompts, models and production
   features.
7. **Architectures are taught as families with trade-offs.** A reader told "a
   400B-parameter mixture-of-experts model with 17B active" should know what that means,
   what it needs to run and what it implies about capability.
8. **The craft boundary.** The collection teaches how the model produces something and
   how to control and check what it produces; the reader brings their own standard for
   what "good" means in their medium. Game assets will be a separate series. So 3D
   articles teach how models build geometry, textures and materials and the leading
   techniques, open-weight and commercial (by what the companies document), but not
   what makes a good game asset. Image articles teach how image generation works, not
   how to make good anime. The same applies to video, audio, motion and coding. Each
   brief says what it leaves to other series.
9. **Small scope per article.** One question per article; each topic in one article;
   breadth lives in parent articles and the dated overview; merge or cut rather than
   add bridging articles.

## Choices settled in conversation

- Whiteboard-level maths: vectors, probabilities and gradients through figures and
  interactive models, no derivations.
- Hands-on teaching uses small, durable models (in-browser where possible) rather than
  worksheets tied to a hosted product.
- Interpretability gets one article, enough for ablation, probing and steering.
- 3D gets the fullest treatment among 3D, video and audio; video and audio are lighter.
- Responsible use is a short article of the questions to ask, not legal advice.
- **No single running example** (owner, 12 December 2026). One story carried through
  articles about very different models would feel forced, and varied examples teach
  transferable principles better. Articles choose their own examples, pair examples
  across modalities where a principle spans them, and share a thread only inside a part
  whose articles form one pipeline. A reference sheet fixes the machines and models used
  in arithmetic. This departs from the planning skill's shared example, on the owner's
  instruction.
- **Structured for teaching** (owner: "whatever's best for teaching"). The overview shows
  a text request and an image request whole before any part is taught; prerequisites
  come just before they are first needed; every article runs from a concrete case
  through the mechanism and its implications to a decision and how to check it.
- No dated assessments in this commission.

## Batches

Delivery order; each batch is useful on its own and builds only on earlier ones.

| Batch | Contents |
| --- | --- |
| 1. How models work | The overview (a text and an image request end to end), then the foundations |
| 2. How language models work | Tokens, attention, context, assistants, reasoning, failures, multimodal input |
| 3. Working with models | Judging outputs, principles of working with models, coding agents, evaluations |
| 4. Reading and running models | Architectures, running models, hardware and the software that runs models, quantisation, model files |
| 5. Images and adapting models | Image generation and control, adapters, LoRA training, fine-tuning, interpretability |
| 6. 3D, video and audio | How each is generated; responsible use |
| 7. Building with models | Systems, retrieval, agents, cost and latency, models inside another application, evaluation in production, security, pipelines; then the dated overview, last, once every family it names has been taught |

## What the source checks changed

Four research agents checked the draft against primary sources
(`docs/coverage/ai-models-2026-12-12-sources.md`). The changes that matter most:

- **Negation.** Well established for older language models and image models' text
  encoders. For current instruction-tuned models it is a plausible priming mechanism
  whose size is barely measured. Conditioning must say exactly that, and report the
  providers' "say what to do" advice as guidance, not evidence.
- **Agents.** "Errors compound" became the measured finding: reliable success covers
  much shorter tasks than success half the time.
- **Running models.** Generation speed from bandwidth is an upper bound, the cache
  arithmetic depends on the attention design, and many models now ship at low
  precision, so the "original" may already be quantised.
- **Interpretability.** Steering and sparse-autoencoder features often do worse than
  simple baselines on practical tasks; the article must not oversell them.
- **Licences.** Several open-weight licences exclude the UK or EU, which matters to
  British readers; base-model licences bind adapters and merges.
- **Products change.** Hosted video products closed or were replaced during 2026, and a
  hosted fine-tuning service is closing to new jobs, which confirms the rule to teach
  mechanisms and date every product claim.

## Authoring

The authoring driver (`scripts/authoring/`) runs this commission with the settings in
`authoring.json`. Its scope is the plan review and the batches the owner has commissioned.
Where everything stands is in `authoring/STATUS.md`, which the script writes.

Batch 1 ran on a cloud machine with 4 CPU cores, 16 GB of memory and no GPU. Writers ran
real models to get their numbers (Qwen2.5-0.5B-Instruct and Stable Diffusion 1.5 on the
CPU), and with four agents at once the kernel killed their experiments for memory at least
eleven times; they retried, but slowly. `environmentNote` now tells agents the machine's
limits. The image, video and 3D batches will run heavier models: run them with fewer agents
or on a machine with a GPU.

## Status

| Stage | State |
| --- | --- |
| Plan | Drafted 12 December 2026; briefs revised against primary sources, then restructured for teaching without a running example, the same day |
| Plan review | Done 19 December 2026 by the authoring driver: 1 Critical, 10 Medium and 4 Low findings, repaired in two rounds and confirmed; nothing disputed ($3.45). One Low remains: the audio brief names designs beyond the checked sources, so its writer must check them. Records in `authoring/records/_plan/` |
| Batch 1 | Done 20 December 2026 by the authoring driver: seven articles, about 29,000 words. Reviews raised 100 Critical and Medium findings (8 Critical) and 166 Low; every Critical and Medium was fixed and confirmed, one article in two rounds, and none was disputed. The collection read found three Medium problems (a contradiction about when an image's layout is settled, and basics taught more than once), all repaired and confirmed. $107 recorded for the articles, plus three writer sessions whose cost was lost when the driver crashed. Drafts at `/review/ai-models/` with `AI_MODELS_DRAFT_PREVIEW=1` |
| Batches 2–7 | Not commissioned |
| Publication | Batch 1 published 20 December 2026 at `/learn/ai-models/`, as authorised by the owner ([record](publication.md)). The same day the opening article was split into a landing page and a first article, From prompt to output, at the owner's request; the plan and the driver's state record the new article as done. Later batches not authorised |
