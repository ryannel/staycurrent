# AI models: reference sheet and shared figures

This collection does not force one running story across thirty-six articles about very
different models. Each article picks the clearest ordinary example for its subject, using
the shared reference machines, models and terms below whenever arithmetic or terminology
needs to agree across articles.

## How articles pick examples

- **Use ordinary engineering work** — no invented companies, characters or plots.
- **Pair text and image examples** when a principle genuinely spans both (such as sampling,
  conditioning or evaluation), so readers see what is shared rather than learning it twice.
- **Keep a thread only where articles form one pipeline:**
  - *Architectures and running models* (Batch 4): fitting **the 30B MoE model** onto
    **the workstation** (VRAM, bandwidth speed ceiling, quantisation and model files).
  - *Images and adapting models* (Batch 5) into *3D, video and audio* (Batch 6): one
    **concept image of a brass ship's lantern** carried from image generation through
    editing, structural/reference control and 3D geometry/materials where helpful. LoRA
    training, video and audio pick their own examples.
  - *Building with models* (Batch 7): an internal **documentation assistant** over a few
    hundred pages, reused across retrieval, agents/workflows, latency/cost, production
    evaluation and security. *Models inside another application* uses a game or creative
    tool instead.
- **Stay on the model side of the boundary.** Examples show how models produce outputs and
  how to control, adapt and test them — not the craft of art direction, game design,
  film-making or sound design.

## Reference machines

Fixed round figures so memory and speed arithmetic agrees across articles written in
parallel. When an article cites a real product as a dated example, quote the
manufacturer's specification with its date and source.

| Name in articles | Memory | Bandwidth / compute | Notes |
| --- | --- | --- | --- |
| **The laptop** | 32 GB unified memory (shared CPU/GPU) | ~200 GB/s unified bandwidth | Typical recent developer laptop |
| **The workstation** | 24 GB discrete GPU VRAM | ~1,000 GB/s VRAM bandwidth | Typical high-end consumer GPU |
| **A shared consumer GPU** | 8 GB VRAM (**3 GB** free for the model) | ~280 GB/s VRAM bandwidth, ~20 TFLOPS FP16 | Model inside a game or creative tool; replies must start within 0.5 s |
| **A hosted API** | Managed by provider | Priced per input and output token | Used for hosted comparisons |

## Reference models

Named by properties rather than products so durable articles do not go stale. Real models
appear as dated examples (and in *Where AI models stand*), always with date and source.

| Name in articles | Properties | Reference KV cache (16-bit) | Where used |
| --- | --- | --- | --- |
| **The 4B model** | Dense open-weight language model (~4B parameters, 32 layers, 8 KV heads, 128 head dim) | 128 KB / token | Shared consumer GPU budget in *Models inside another application* |
| **The 30B MoE model** | Open-weight mixture-of-experts language model (30B total, 3B active; 48 layers, 4 KV heads, 128 head dim) | 96 KB / token | Thread for *Architectures and running models* (Batch 4) |
| **The 400B MoE model** | Frontier mixture-of-experts language model (400B total, 17B active) | Hosted API | Hosted comparison |
| **The 12B image model** | Open-weight latent diffusion transformer (~12B denoiser parameters, ~24 GB at 16-bit before text encoders) | N/A (latent image tokens) | Workstation VRAM, quantisation and CPU offloading in *Image generation: latents, samplers and guidance* |

## Shared terminology

- **Agent:** a model-driven loop calling tools, never a human user.
- **Assistant:** a language model post-trained to follow instructions in dialogue; call the
  *Building with models* (Batch 7) example "the documentation assistant" in full.
- **Checkpoint:** a saved set of weights (either an intermediate training snapshot or a
  released model weight file — be explicit which is meant).
- **Open-weight vs open-source:** use *open-weight* when weights are downloadable without
  training data/code or under restrictive licences; reserve *open-source* for genuinely
  OSI-compliant releases.
