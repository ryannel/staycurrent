# AI models: shared example

The articles in this collection share one invented studio, so a reader meets the same
people, projects and numbers in every article. The studio is the **setting**: its people
make decisions about models (which to use, how to run, adapt, control and test them).
No article teaches them how to make their game, art, sound or code better; that craft
belongs to other series. Anything not listed here is the writer's to choose.

## The studio and its game

- **Moorlight:** a small independent games studio. Introduce it once as "Moorlight, a
  small games studio"; after that the name stands alone. Write it with a capital,
  Moorlight and Moorlight's; in code and file names, `moorlight`.
- **Tideline:** the game Moorlight is making, a 3D exploration game for PCs set on a
  tidal island whose paths open and close with the tide. Write it in roman type, not
  italics, with a capital: Tideline. In code, `tideline`.

## The people

Refer to each by name. Each one stands for a kind of reader.

- **Asha** (she), programmer. Writes Tideline's code with a coding agent, and builds
  the systems that run Wren and the design-notes assistant.
- **Tomas** (he), technical artist. Generates concept images and 3D models, trains
  the Tideline style LoRA, and runs Moorlight's generation pipeline.
- **Mei** (she), audio and narrative designer. Works on Wren's voice and manner of
  speaking.
- **Ruth** (she), studio lead. Decides what Moorlight records about licences,
  provenance and consent.

## What Moorlight uses models for

The overview names these four uses, and each part of the collection serves one or more
of them.

1. **Writing Tideline's code**, with a coding agent backed by a hosted model.
2. **Making images and 3D models:** concept images, then 3D props.
3. **Wren**, the ferry keeper, a character players talk to. A language model generates
   her replies on the player's own computer, and a speech model gives her a voice.
4. **The design-notes assistant**, an internal tool that answers the team's questions
   from **the design notes**, Moorlight's collection of design documents for
   Tideline (a few hundred pages).

## Recurring things

- **The brass lantern:** the prop the image and 3D articles follow, from a concept
  image to a textured 3D model. It hangs at the ferry landing.
- **The Tideline style:** the painted look Moorlight wants across its images, held
  with references and a trained LoRA (the Tideline style LoRA). Articles never say what
  the style should be, only how a model is held to it.
- **The background props:** the many smaller objects Moorlight generates in batches
  (crates, rope coils, buoys, nets) in Running generation as a pipeline.
- **Ines:** the voice actor who records Wren's lines and agrees, in writing, to her
  voice being used to train Wren's voice. Mentioned in Audio models and Licences,
  provenance and consent.

## Machines and limits

These are fixed so the arithmetic agrees across articles. Writers compute from them
and state their working.

- **Tomas's workstation:** one GPU with 24 GB of memory.
- **Asha's laptop:** 32 GB of unified memory shared by the CPU and GPU.
- **The players' minimum specification:** a GPU with 8 GB of memory, most of which
  the game itself needs. **Wren gets at most 3 GB of GPU memory**, and her reply must
  **start within half a second**.

## The models

The collection describes models by their properties rather than by product name, so
the articles stay true when products change. Real models appear only as dated
examples, mainly in Where AI models stand, each with its date and source.

- **Wren's model:** an open-weight dense language model of about **4B parameters**,
  quantised so that it fits within 3 GB with its key–value cache.
- **The design-notes assistant's model:** chosen in the running and retrieval
  articles between a hosted model and a local open-weight **mixture-of-experts model
  with 30B total and 3B active parameters** on Tomas's workstation.
- **The large hosted model** that readers compare against: a **mixture-of-experts
  model with 400B total and 17B active parameters**, available only through an API.
- **The coding agent's model:** a hosted model; no article names its product.
- **The image model:** an open-weight latent diffusion transformer of about **12B
  parameters** with a language-model text encoder, run on Tomas's workstation. Whether
  it fits in 24 GB at full precision is worked out in Quantisation, not assumed here.
- **The 3D models:** an open-weight image-to-3D model run on Tomas's workstation,
  compared with a commercial hosted 3D service described only by what it publicly
  documents.

## Names to avoid

- Don't call the studio's computers "nodes", "hosts" or "servers" unless the article
  means that technically; they are "Tomas's workstation" and "Asha's laptop".
- Don't use "agent" for a person; Asha, Tomas, Mei and Ruth are people, and "agent"
  always means a model-driven loop.
- Don't use "checkpoint" loosely: it means a saved set of weights, in the sense Model
  files, hubs and licences defines.
- "The design notes" are documents; "the design-notes assistant" is the tool. Never
  shorten the tool to "the assistant", which collides with From base model to
  assistant.
