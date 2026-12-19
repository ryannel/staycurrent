# AI models: reference sheet and examples

This collection has **no single running example**. The owner decided on 12 December 2026
that one story carried through more than fifty articles about very different models would feel forced,
and that varied examples teach transferable principles better. This sheet replaces the
shared example the planning skill normally asks for.

## How articles choose examples

1. **Each article chooses the clearest example for its concept.** Use ordinary, realistic
   engineering work; no invented characters, companies or plot. "You" and "a team" are
   enough.
2. **Pair examples across modalities where a principle spans them.** When a principle
   holds for text and images alike (conditioning, sampling, guidance, testing), show the
   same idea in both, side by side, so the reader sees what is common to them. Comparing
   two cases teaches a principle better than studying one.
3. **Use a thread only inside a part whose articles form one pipeline**, as listed below.
   A thread saves the reader setting up a new case in each article; elsewhere a fresh
   example is cheaper than a forced connection.
4. **Use the reference machines and models below for any arithmetic**, so memory, speed
   and quantisation figures agree between articles. Writers compute from these values
   and show their working.
5. **Stay on the model side of the boundary.** An example shows how a model produces
   something and how to control and check it, never how to make better code, art, sound
   or games.

## Threads within parts

| Part | Thread |
| --- | --- |
| Reading and running models | Fitting the **30B mixture-of-experts reference model** onto the **workstation**: its memory, speed, quantisation and the files to download. |
| Images and adapting models | One **concept image of a brass ship's lantern**, followed from prompt through sampling, editing, structural control and reference control. LoRA training uses its own example. |
| 3D, video and audio | The **same lantern**, turned from that concept image into a textured 3D model across the 3D articles. Video and audio choose their own examples. |
| Building with models | A **documentation assistant**: a feature that answers a team's questions from its internal documents (a few hundred pages), used across retrieval, agents, latency and cost, evaluation in production and security. Models inside another application and generation pipelines choose their own examples. |

The foundations, language models and working-with-models parts have no thread.

## Reference machines

| Name in the articles | Memory | Notes |
| --- | --- | --- |
| **The laptop** | 32 GB unified memory shared by CPU and GPU | Typical of a recent developer laptop |
| **The workstation** | One GPU with 24 GB of memory | Typical of a high-end consumer GPU |
| **A shared consumer GPU** | 8 GB, of which **3 GB** is free for the model | A model running inside another application, such as a game or a creative tool, that needs the rest; replies must **start within half a second**. Worked out in Models inside another application only. |
| **A hosted API** | Not the reader's concern | Priced per token |

State bandwidth figures from manufacturers' specifications when an article needs them,
with their source.

## Reference models

Described by their properties, not product names, so the articles stay true when products
change. Real models appear only as dated examples, mainly in Where AI models stand, each
with its date and source.

| Name in the articles | Properties |
| --- | --- |
| **The 4B model** | Dense language model, about 4 billion parameters, open weights. The candidate for the shared consumer GPU, worked out in Models inside another application. |
| **The 30B mixture-of-experts model** | 30 billion total, 3 billion active parameters, open weights. The running part's thread. |
| **The 400B mixture-of-experts model** | 400 billion total, 17 billion active parameters, available only through a hosted API. For comparison. |
| **The 12B image model** | Open-weight latent diffusion transformer, about 12 billion parameters, with a language-model text encoder. At 16 bits its denoiser alone is about 24 GB, before the text encoder. Whether it fits on the workstation, and what a lower-precision copy or moving the text encoder off the GPU changes, is worked out in Image and video model architectures, not assumed. |

## Words to use carefully

- **Agent** always means a model-driven loop, never a person.
- **Checkpoint** means a saved set of weights, in the two senses Model files, hubs and
  licences defines; don't use it loosely.
- **Assistant** in From base model to assistant means a model trained to follow
  instructions; call the building part's feature "the documentation assistant" in full.
- **Node, host and server** only in their technical senses.
