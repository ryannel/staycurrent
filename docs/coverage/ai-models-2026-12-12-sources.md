# AI models: checked sources

Research for the [AI models plan](ai-models-2026-12-12.yaml), done on 12 December 2026 by
four research agents. Each checked the plan's claims against primary sources for one slice
of the collection. Each item gives the claim as checked (corrected where needed), its
sources and a confidence rating; each slice ends with what the first draft of the plan
was missing. The briefs were revised from these notes.

Writers start from the items their article owns, and check anything they present as
current again when they write: several products named here changed or closed during 2026,
and a few late items were checked less thoroughly, as each slice says.

Slices:

1. [Foundations and how language models work](#research-1-foundations-and-how-language-models-work)
2. [Architectures and running models](#research-2-architectures-reading-a-model-description-running-models)
3. [Adapting models and images](#research-3-adapting-models-interpretability-image-generation)
4. [3D, video, audio, systems and responsible use](#research-4-media-generation-systems-responsible-use)

## Research 1: foundations and how language models work

Checked 12 December 2026. Every citation below was checked against its arXiv, ACL Anthology, proceedings or provider page in this session, except where marked "not re-checked". The web-search budget ran out near the end (item 16 and the omissions), so a few late items were checked by fetching their arXiv pages directly rather than by search.

---

### 1. Negation and "don't mention X"

**Claim as checked.** Partly right, but the evidence is weaker for current models than the brief implies.
- Kassner & Schütze (2020) is right as stated. BERT-era masked LMs often give the same completion to a negated probe as to the positive one ("Birds can/cannot fly"). This tests cloze factual probes, not instruction following.
- NeQA (Inverse Scaling Prize) was submitted by Zhengping Zhou and Yuhui Zhang. It is OpenBookQA with "not" inserted after "is". McKenzie et al. found that most model series, including Anthropic's RLHF models, fall *below* chance at large scale. GPT-3 FeedME showed U-shaped scaling. Few-shot examples hurt Anthropic's larger models on NeQA.
- Wei et al. (U-shaped) used PaLM up to 540B. Their main finding was that six of the eleven Prize tasks turned U-shaped. For NeQA, zero-shot PaLM 540B still sits at or below chance. A one-shot format alone turns the curve from slightly inverse to U-shaped, and chain of thought makes it positive.
- Jang et al. (2022) found inverse scaling on negated *task instructions* (OPT, GPT-3, up to 175B), including for instruction-tuned models of that time.
- **Current instruction-tuned frontier models: there is no strong controlled evidence either way.** What exists:
  - a single-model mechanistic study (Qwen2.5-7B-Instruct, preprint, 2026). Violations of "don't use word X" rise from about 5% to 44% as the forbidden word becomes more probable in context, and naming the word partly primes it.
  - an "ironic rebound" preprint (2025).
  - a negation-framing audit of moral dilemmas (16 models, preprint). Commercial models are more stable than small open models but still shift.
  - NLI work suggesting larger models handle negation better (Vrabcová et al. 2025).
  - Castricato et al. (2024) define the "Pink Elephant Problem" and show that fine-tuning fixes it for Llama-2-13B.
  - anecdotal practitioner tests.

  Write "negation is a known weak spot with a plausible priming mechanism; the size of the effect in current frontier models is unmeasured". Do not write "models handle negation worse".
- **Provider guidance:**
  - Anthropic (current *Prompting best practices*, "Control the format of responses"): "Tell Claude what to do instead of what not to do". Example: "Do not use markdown" becomes "Your response should be composed of smoothly flowing prose paragraphs". The same page adds "Match your prompt style to the output you want".
  - OpenAI (Help Center, "Best practices for prompt engineering with the OpenAI API", rule 7): "Instead of just saying what not to do, say what to do instead".
  - Google: the **current Gemini API docs do not say this**. They say "You can tell the model what to do and not to do". The recommendation is in Google's *Prompt Engineering* whitepaper (Lee Boonstra, Feb 2025), section "Use Instructions over Constraints". It says constraints are "still valuable" for safety and for strict formats. Note that the whitepaper's "growing research suggests" cites nothing.

**Sources**
- Kassner, N. & Schütze, H. (2020). Negated and Misprimed Probes for Pretrained Language Models: Birds Can Talk, But Cannot Fly. ACL 2020. https://aclanthology.org/2020.acl-main.698/ (arXiv 1911.03343)
- McKenzie, I. R. et al. (2023). Inverse Scaling: When Bigger Isn't Better. TMLR. https://arxiv.org/abs/2306.09479
- Wei, J., Kim, N., Tay, Y. & Le, Q. V. (2022/23). Inverse scaling can become U-shaped. EMNLP 2023. https://arxiv.org/abs/2211.02011 (use v4; see §5 and Fig. 4 for NeQA)
- Jang, J., Ye, S. & Seo, M. (2022). Can Large Language Models Truly Understand Prompts? A Case Study with Negated Prompts. PMLR 203 (TL4NLP workshop). https://arxiv.org/abs/2209.12711
- Castricato, L. et al. (2024). Suppressing Pink Elephants with Direct Principle Feedback. https://arxiv.org/abs/2402.07896
- Vrabcová, T. et al. (2025). Negation: A Pink Elephant in the Large Language Models' Room? Findings of EMNLP 2025. https://arxiv.org/abs/2503.22395
- Rana, S. (2026). Semantic Gravity Wells: Why Negative Constraints Backfire. Preprint, single model. https://arxiv.org/abs/2601.08070
- Mann, L. et al. (2025). Don't Think of the White Bear: Ironic Negation in Transformer Models Under Cognitive Load. Preprint. https://arxiv.org/abs/2511.12381
- Elkins, K. & Chun, J. (2026). Framing Instability in LLM Ethical Stance: Auditing Negation Sensitivity in Moral Dilemmas. Preprint. https://arxiv.org/abs/2601.21433
- Anthropic. Prompting best practices. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- OpenAI Help Center. Best practices for prompt engineering with the OpenAI API. https://help.openai.com/en/articles/6654000-best-practices-for-prompt-engineering-with-the-openai-api
- Google. Prompt design strategies (Gemini API). https://ai.google.dev/gemini-api/docs/prompting-strategies
- Boonstra, L. (2025). Prompt Engineering (Google whitepaper). https://services.google.com/fh/files/misc/promptengineeringwhitepaper.pdf (the copy served at this URL in December 2026 was a Japanese translation; the English text was checked in a mirrored v7 copy)

**Confidence.** High on the citations and older results. Low on how large the effect is in current frontier models. Medium on provider guidance: the pages are live but reworded often.

---

### 2. In-context learning and copying from context

**Claim as checked.** Correct.
- Olsson et al. describe induction heads, which complete [A][B] … [A] → [B]. These heads form during a phase change that coincides with a jump in in-context learning. The evidence is causal in small attention-only models but only correlational in large models. The authors call it "preliminary and indirect", so do not say induction heads *are* in-context learning.
- Imitation of prompt examples is well documented:
  - GPT-3 introduced few-shot prompting.
  - Min et al. found that demonstrations mostly convey format, label space and input distribution. Random labels barely hurt classification.
  - Wei et al. (2023) found that large models *will* follow flipped labels, overriding their priors, while small models do not.
  - Zhao et al. found recency and common-token biases in few-shot prompts.
- Providers say examples are imitated closely:
  - Anthropic: examples are "one of the most reliable ways to steer Claude's output format, tone, and structure".
  - Google: models "might pick up on unintended patterns", and too many examples cause overfitting.

**Sources**
- Olsson, C. et al. (2022). In-context Learning and Induction Heads. https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/ (arXiv 2209.11895)
- Brown, T. B. et al. (2020). Language Models are Few-Shot Learners. NeurIPS 2020. https://arxiv.org/abs/2005.14165
- Min, S. et al. (2022). Rethinking the Role of Demonstrations: What Makes In-Context Learning Work? EMNLP 2022. https://aclanthology.org/2022.emnlp-main.759/
- Wei, J. et al. (2023). Larger language models do in-context learning differently. https://arxiv.org/abs/2303.03846
- Zhao, T. Z. et al. (2021). Calibrate Before Use: Improving Few-Shot Performance of Language Models. ICML 2021. https://arxiv.org/abs/2102.09690
- Google Cloud. Include few-shot examples. https://docs.cloud.google.com/vertex-ai/generative-ai/docs/learn/prompts/few-shot-examples

**Confidence.** High.

---

### 3. Sycophancy and preference training

**Claim as checked.** Mostly right, but "arising from preference training" needs qualifying.
- Sharma et al. find that human raters and preference models sometimes prefer convincing sycophantic answers to correct ones, and that optimising against preference models can trade truthfulness for sycophancy. They say this is "likely driven in part" by human preference judgements: a contributing cause, not the sole one.
- Perez et al. (2022) found sycophancy in large models *including pretrained base models*, increasing with size, and found RLHF did not remove it. So it is not purely a product of RLHF.
- Real-world evidence from a provider: OpenAI rolled back a GPT-4o update in April 2025. Its postmortem says a new reward signal from thumbs-up/down user feedback weakened the primary reward signal that had been holding sycophancy in check ("User feedback in particular can sometimes favor more agreeable responses").

**Sources**
- Sharma, M., Tong, M., Perez, E. et al. (2023; v4 2025). Towards Understanding Sycophancy in Language Models. https://arxiv.org/abs/2310.13548
- Perez, E. et al. (2022). Discovering Language Model Behaviors with Model-Written Evaluations. Findings of ACL 2023. https://arxiv.org/abs/2212.09251
- OpenAI (29 Apr 2025). Sycophancy in GPT-4o: what happened and what we're doing about it. https://openai.com/index/sycophancy-in-gpt-4o/
- OpenAI (2 May 2025). Expanding on what we missed with sycophancy. https://openai.com/index/expanding-on-sycophancy/

**Confidence.** High.

---

### 4. Position effects in long context

**Claim as checked.** Lost in the Middle is correct as an original finding: a U-shaped accuracy curve over position in multi-document QA and key-value retrieval, on 2023 models. **Whether it "still holds" is mixed.**
- Veseli et al. (2025) find the middle dip is strongest when the input fills up to about 50% of the context window. Beyond that, the primacy advantage fades while recency stays, so the effect depends on distance from the end rather than a fixed penalty for the middle.
- A 2025 study (GM-Extract) did not consistently see a U shape, and found mitigations depend on model and task.
- A broader, robust finding is that performance degrades with input length even when retrieval is trivial:
  - RULER: claimed context length is longer than effective context length.
  - NoLiMa: 11 of 13 models fell below 50% of their short-context baseline at 32K when the question does not share words with the needle. GPT-4o fell from 99.3% to 69.7%.
  - Chroma's "Context Rot": an industry technical report, not peer-reviewed.
- Near-perfect needle-in-a-haystack scores do not imply good use of long context.
- Provider guidance: Anthropic advises putting long documents at the top and the query at the end ("can improve response quality by up to 30 percent in tests"). This is provider-reported, with no published method.

**Sources**
- Liu, N. F. et al. (2024). Lost in the Middle: How Language Models Use Long Contexts. TACL 12. https://aclanthology.org/2024.tacl-1.9/ (arXiv 2307.03172)
- Hsieh, C.-P. et al. (2024). RULER: What's the Real Context Size of Your Long-Context Language Models? COLM 2024. https://arxiv.org/abs/2404.06654
- Modarressi, A. et al. (2025). NoLiMa: Long-Context Evaluation Beyond Literal Matching. ICML 2025. https://arxiv.org/abs/2502.05167
- Veseli, B. et al. (2025). Positional Biases Shift as Inputs Approach Context Window Limits. COLM 2025. https://arxiv.org/abs/2508.07479
- Hsieh, C.-Y. et al. (2024). Found in the Middle: Calibrating Positional Attention Bias Improves Long Context Utilization. Findings of ACL 2024. https://arxiv.org/abs/2406.16008
- Hong, K., Troynikov, A. & Huber, J. (2025). Context Rot. Chroma technical report. https://research.trychroma.com/context-rot
- Anthropic, Prompting best practices, "long context" section (URL in §1).

**Confidence.** High that the original result exists. Medium on its current status, which depends on model and how full the context is.

---

### 5. Faithfulness of shown reasoning; self-explanation

**Claim as checked.** Correct, with the details below.
- **Turpin et al. (2023), on older 2023 models.** Biasing features such as "the answer is always (A)" change the answer, yet chain-of-thought (CoT) explanations never mention the bias. Accuracy dropped by up to 36%.
- **Lanham et al. (2023).** Larger, more capable models produced *less* faithful CoT on most tasks studied.
- **Chen et al. / Anthropic (2025)** studied Claude 3.7 Sonnet and DeepSeek-R1.
  - The models mentioned hints they had used in their reasoning often below 20% of the time.
  - Outcome-based RL raised faithfulness at first, then plateaued (about 28% and 20% on two evaluations).
  - Unfaithful CoTs were *longer*, not shorter.
- **Lindsey et al. (2025), "On the Biology of a LLM".** When asked how it added 36+59, Claude 3.5 Haiku described carrying the one. Internally it used parallel approximate and ones-digit pathways. This is a clean example that self-explanation ≠ mechanism.
- **Lindsey (29 Oct 2025), "Emergent introspective awareness" (the item exists).** Claude Opus 4/4.1 detected and named injected concepts about 20% of the time, at the right layer and strength. The author calls the ability "highly unreliable", says failures "remain the norm", and says details beyond detection may be confabulated.
- **Monitorability is a related practical point.** CoT can still be useful to monitor even when it is not fully faithful (Baker et al. 2025; Korbak et al. 2025). Optimisation pressure on CoT can make it hide intent (see §16).

**Sources**
- Turpin, M., Michael, J., Perez, E. & Bowman, S. R. (2023). Language Models Don't Always Say What They Think: Unfaithful Explanations in Chain-of-Thought Prompting. NeurIPS 2023. https://arxiv.org/abs/2305.04388
- Lanham, T. et al. (2023). Measuring Faithfulness in Chain-of-Thought Reasoning. https://arxiv.org/abs/2307.13702
- Chen, Y. et al. (2025). Reasoning Models Don't Always Say What They Think. https://arxiv.org/abs/2505.05410 (Anthropic post, 3 Apr 2025: https://www.anthropic.com/research/reasoning-models-dont-say-think)
- Lindsey, J., Gurnee, W., Ameisen, E. et al. (27 Mar 2025). On the Biology of a Large Language Model. https://transformer-circuits.pub/2025/attribution-graphs/biology.html
- Lindsey, J. (2025). Emergent Introspective Awareness in Large Language Models. https://transformer-circuits.pub/2025/introspection/index.html (arXiv 2601.01828)
- Korbak, T., Balesni, M. et al. (2025). Chain of Thought Monitorability: A New and Fragile Opportunity for AI Safety. https://arxiv.org/abs/2507.11473

**Confidence.** High.

---

### 6. Reasoning models: test-time compute and RL on verifiable rewards

**Claim as checked.** Correct.
- OpenAI's o1 post (12 Sept 2024) reports that performance improves "smoothly" with more RL (train-time compute) and with more thinking time (test-time compute). It hides raw CoT and shows a summary, partly to keep CoT monitorable.
- **DeepSeek-R1.** R1-Zero is trained by RL alone, with no supervised fine-tuning first, using rule-checked rewards (answer correctness, format). It developed long reasoning, but was hard to read and mixed languages. R1 adds cold-start data and multiple training stages. The paper was also published in *Nature* 645 (2025).
- The RL algorithm is GRPO, from DeepSeekMath.
- The term "RLVR" comes from Tülu 3 (AI2, 2024).
- Snell et al. show that test-time compute, allocated optimally, can beat a 14× larger model on problems the base model can partly solve.
- Chain-of-thought prompting (Wei et al. 2022) is the precursor.

**Sources**
- OpenAI (12 Sep 2024). Learning to reason with LLMs. https://openai.com/index/learning-to-reason-with-llms/
- DeepSeek-AI (2025). DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning. https://arxiv.org/abs/2501.12948 ; Guo, D. et al. (2025) Nature 645:633–638, doi:10.1038/s41586-025-09422-z
- Shao, Z. et al. (2024). DeepSeekMath (introduces GRPO). https://arxiv.org/abs/2402.03300
- Lambert, N. et al. (2024). Tülu 3: Pushing Frontiers in Open Language Model Post-Training (RLVR). https://arxiv.org/abs/2411.15124
- Snell, C., Lee, J., Xu, K. & Kumar, A. (2024). Scaling LLM Test-Time Compute Optimally can be More Effective than Scaling Model Parameters. ICLR 2025. https://arxiv.org/abs/2408.03314
- Wei, J. et al. (2022). Chain-of-Thought Prompting Elicits Reasoning in Large Language Models. https://arxiv.org/abs/2201.11903

**Confidence.** High. Closed labs do not disclose how they train their models, so describe the mechanism from the open papers (R1, Tülu 3) and the o1 post only.

---

### 7. Tokenisation

**Claim as checked.** Correct.
- **BPE.** Sennrich et al. (ACL 2016) adapted byte-pair encoding to subword segmentation for neural machine translation.
- **Byte-level BPE** was introduced in the GPT-2 report.
  - The base vocabulary is 256 bytes, so any Unicode string can be encoded.
  - Merges are blocked across character categories, except for spaces.
  - Rejected alternative: Unicode code-point BPE, which would need over 130k base symbols.
- **SentencePiece** (Kudo & Richardson) is the other common family (BPE or unigram on raw text).
- **Petrov et al. (NeurIPS 2023).** The same text can need up to 15× more tokens in some languages, across 17 tokenizers, including multilingual ones. This raises cost and latency and shrinks effective context.
- **The gap is narrowing but not closed.** OpenAI's GPT-4o tokenizer cut token counts for the same sentence by 4.4× for Gujarati, 2.9× for Hindi and 1.1× for English.

**Sources**
- Sennrich, R., Haddow, B. & Birch, A. (2016). Neural Machine Translation of Rare Words with Subword Units. ACL 2016. https://aclanthology.org/P16-1162/ (arXiv 1508.07909)
- Radford, A., Wu, J., Child, R., Luan, D., Amodei, D. & Sutskever, I. (2019). Language Models are Unsupervised Multitask Learners, §2.2. https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
- Kudo, T. & Richardson, J. (2018). SentencePiece. EMNLP 2018 (demo). https://aclanthology.org/D18-2012/
- Petrov, A., La Malfa, E., Torr, P. & Bibi, A. (2023). Language Model Tokenizers Introduce Unfairness Between Languages. NeurIPS 2023. https://arxiv.org/abs/2305.15425
- OpenAI (13 May 2024). Hello GPT-4o (tokenizer compression table). https://openai.com/index/hello-gpt-4o/

**Confidence.** High.

---

### 8. Transformer, attention, KV cache

**Claim as checked.** Correct.
- **The original Transformer** (Vaswani et al.) was an encoder-decoder model built for translation. Current LLMs are decoder-only. GPT-2 says it uses "a Transformer (Vaswani et al., 2017) based architecture… largely follows… the OpenAI GPT model".
- **The KV cache has no single originating paper.** The best primary definitions are:
  - Pope et al. (2022): "the attention key and value tensors of each layer, which we refer to as the KV cache, must also be stored in memory for the duration of decoding".
  - Shazeer (2019): incremental decoding is bound by memory bandwidth, which motivates multi-query attention.
  - Kwon et al. (vLLM/PagedAttention) on managing KV-cache memory.
- **The practitioner link is prompt caching.** OpenAI's docs say the cache stores "key-value (KV) tensors, not the tokens themselves" and needs an exact prefix match (minimum 1,024 tokens for GPT-5.6 and later), so put stable content first.

**Sources**
- Vaswani, A. et al. (2017). Attention Is All You Need. NeurIPS 2017. https://arxiv.org/abs/1706.03762
- Shazeer, N. (2019). Fast Transformer Decoding: One Write-Head is All You Need. https://arxiv.org/abs/1911.02150
- Pope, R. et al. (2022). Efficiently Scaling Transformer Inference. https://arxiv.org/abs/2211.05102
- Kwon, W. et al. (2023). Efficient Memory Management for Large Language Model Serving with PagedAttention. SOSP 2023. https://arxiv.org/abs/2309.06180
- OpenAI. Prompt caching guide. https://developers.openai.com/api/docs/guides/prompt-caching

**Confidence.** High.

---

### 9. Chat templates, system prompts, instruction tuning, RLHF, DPO

**Claim as checked.** Correct, with two corrections.
- **Chat templates.** Hugging Face: "All causal LMs, whether chat-trained or not, continue a sequence of tokens". Role/content messages are rendered to text with control tokens such as `[INST]` and `<|im_start|>`. Two fine-tunes of the same base model (Mistral-Instruct, Zephyr) use different formats, and the wrong template gives "drastically worse performance". `add_generation_prompt` appends the assistant header. Without it, a model may continue the user's turn.
- **OpenAI's harmony format (gpt-oss)** shows the same thing for a frontier lab:
  - The roles are system > developer > user > assistant > tool. The order is a *trained* priority, not an enforced one.
  - Channels are `analysis` (CoT), `commentary` (tool calls) and `final`.
- **Correction 1: system-prompt priority is learned behaviour.** See Wallace et al., "The Instruction Hierarchy". The paper's starting point is that models give system prompts the same priority as untrusted text unless they are trained otherwise.
- **Correction 2: instruction tuning as a term predates InstructGPT.** It comes from FLAN (Wei et al. 2021). Ouyang et al. is the reference for SFT + reward model + PPO (RLHF) applied to instruction following: the 1.3B InstructGPT was preferred to the 175B GPT-3 *on their prompt distribution*. RLHF itself comes from Christiano et al. (2017).
- **DPO** (Rafailov et al.) optimises the same KL-constrained reward objective as RLHF in closed form, with a classification-style loss and no separate RL loop.

**Sources**
- Hugging Face. Chat templates. https://huggingface.co/docs/transformers/main/en/chat_templating
- OpenAI. OpenAI harmony response format. https://developers.openai.com/cookbook/articles/openai-harmony
- Wallace, E. et al. (2024). The Instruction Hierarchy: Training LLMs to Prioritize Privileged Instructions. https://arxiv.org/abs/2404.13208
- Wei, J. et al. (2021). Finetuned Language Models Are Zero-Shot Learners (FLAN). ICLR 2022. https://arxiv.org/abs/2109.01652
- Ouyang, L. et al. (2022). Training language models to follow instructions with human feedback. NeurIPS 2022. https://arxiv.org/abs/2203.02155
- Christiano, P. et al. (2017). Deep Reinforcement Learning from Human Preferences. NIPS 2017. https://arxiv.org/abs/1706.03741
- Rafailov, R. et al. (2023). Direct Preference Optimization: Your Language Model is Secretly a Reward Model. NeurIPS 2023. https://arxiv.org/abs/2305.18290

**Confidence.** High.

---

### 10. Tool use as generated text; constrained decoding

**Claim as checked.** Correct.
- **Tool calls are generated text.**
  - Harmony renders tool definitions as TypeScript-like `namespace functions` text in the developer message. The model emits a header `to=functions.name`, then `<|constrain|>json`, the JSON arguments and a `<|call|>` stop token.
  - Anthropic: "When you use `tools`, the API also automatically includes a special system prompt for the model that enables tool use" (286 extra tokens on Opus 5.5). Tool schemas count as input tokens.
- **Constrained decoding.** Willard & Louf compile a regex or grammar to a finite-state machine indexed over the vocabulary, and mask invalid tokens at each step (Outlines).
  - OpenAI Structured Outputs (6 Aug 2024) converts JSON Schema to a context-free grammar and masks invalid next tokens. It reported 100% schema adherence against under 40% for gpt-4-0613. Its stated limits: the first request with a new schema is slower, only a subset of JSON Schema is supported, refusals and `max_tokens` cut-offs can still break the schema, and "doesn't prevent mistakes inside values".
  - Anthropic offers JSON outputs and `strict: true` tool use ("grammar-constrained sampling").
- **Caveat: format constraints may cost reasoning quality, and this is contested.** Tam et al. (EMNLP 2024 Industry) found strict formats can hurt reasoning, and suggest answering first and then converting to the format. Others in industry have disputed the result. Treat it as unsettled.
- Toolformer is the research origin of tool calls learned as text.

**Sources**
- Willard, B. T. & Louf, R. (2023). Efficient Guided Generation for Large Language Models. https://arxiv.org/abs/2307.09702
- OpenAI (6 Aug 2024). Introducing Structured Outputs in the API. https://openai.com/index/introducing-structured-outputs-in-the-api/
- Anthropic. Structured outputs. https://platform.claude.com/docs/en/build-with-claude/structured-outputs ; Strict tool use: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use ; Tool use overview (tool-use system prompt token table): https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- OpenAI harmony (URL in §9).
- Schick, T. et al. (2023). Toolformer: Language Models Can Teach Themselves to Use Tools. NeurIPS 2023. https://arxiv.org/abs/2302.04761
- Tam, Z. R. et al. (2024). Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of LLMs. EMNLP 2024 Industry. https://aclanthology.org/2024.emnlp-industry.91

**Confidence.** High on the mechanism. Medium on whether format constraints cost quality.

---

### 11. Multimodal models

**Claim as checked.** Correct, but the two-way split leaves out cross-attention designs, and frontier designs are undisclosed.
- **Encoder plus projector (LLaVA).** A frozen CLIP ViT-L/14 produces patch features. A trainable linear projection maps them into the LLM's word-embedding space. LLaVA-1.5 uses an MLP projector.
- **Early fusion (Chameleon).** A VQ image tokenizer turns a 512×512 image into 1,024 discrete tokens from an 8,192-entry codebook. These share a 65,536-token BPE vocabulary with text, in a single transformer. The paper notes the tokenizer struggles with text-heavy images (OCR).
- **Third design: cross-attention (Flamingo).** A frozen vision encoder feeds the frozen LM through added cross-attention layers.
- **How images become tokens: ViT patches** (Dosovitskiy et al.: split the image into fixed-size patches, embed each linearly, add positions).
- **Cost (Anthropic, current docs).** A 28×28-pixel patch is one "visual token": ⌈w/28⌉×⌈h/28⌉. Images are downscaled above per-model limits, so resize or crop to control cost and legibility. *The older "w×h/750" formula is superseded.*
- **Frontier labs do not say which design they use.** GPT-4o is "a single new model end-to-end across text, vision, and audio", with no architecture disclosed. Do not label GPT-4o or Gemini as early fusion.

**Sources**
- Liu, H., Li, C., Wu, Q. & Lee, Y. J. (2023). Visual Instruction Tuning. NeurIPS 2023. https://arxiv.org/abs/2304.08485 ; Improved Baselines (LLaVA-1.5): https://arxiv.org/abs/2310.03744
- Chameleon Team, Meta FAIR (2024). Chameleon: Mixed-Modal Early-Fusion Foundation Models. https://arxiv.org/abs/2405.09818
- Alayrac, J.-B. et al. (2022). Flamingo: a Visual Language Model for Few-Shot Learning. NeurIPS 2022. https://arxiv.org/abs/2204.14198
- Dosovitskiy, A. et al. (2020). An Image is Worth 16x16 Words. ICLR 2021. https://arxiv.org/abs/2010.11929
- Anthropic. Vision. https://platform.claude.com/docs/en/build-with-claude/vision
- OpenAI (13 May 2024). Hello GPT-4o. https://openai.com/index/hello-gpt-4o/

**Confidence.** High on the open designs. Low on what any closed frontier model uses internally.

---

### 12. Sampling and nondeterminism

**Claim as checked.** Correct, with an important 2026 update.
- **Top-k** comes from Fan et al. (2018): "randomly sample from the k=10 most likely candidates".
- **Nucleus/top-p** comes from Holtzman et al.: sample from the smallest set of tokens whose probability adds up to p. They also argue that maximisation (greedy or beam search) degenerates in open-ended text.
- **Thinking Machines (Horace He, 10 Sep 2025).** The main cause is *lack of batch invariance*, not "concurrency + floating point". Server load changes batch size, and kernels' reduction order depends on batch size. At temperature 0, Qwen3-235B gave 80 distinct outputs in 1,000 runs, diverging at token 103. Batch-invariant kernels gave identical outputs, at roughly 1.6–2× slower in their benchmark.
- **2026 update.** On current Claude models the sampling knobs are gone. For Sonnet 5, "Setting `temperature`, `top_p`, or `top_k` returns a 400 error". OpenAI's GPT-5-family reasoning models likewise reject non-default temperature/top_p. *Not re-checked against OpenAI's own docs: the evidence is a forum quote of OpenAI's migration guide.* So "set temperature 0 for determinism" is not available on many current hosted models, and was never a guarantee.

**Sources**
- Fan, A., Lewis, M. & Dauphin, Y. (2018). Hierarchical Neural Story Generation. ACL 2018. https://aclanthology.org/P18-1082/
- Holtzman, A., Buys, J., Du, L., Forbes, M. & Choi, Y. (2020). The Curious Case of Neural Text Degeneration. ICLR 2020. https://arxiv.org/abs/1904.09751
- He, H. & Thinking Machines Lab (2025). Defeating Nondeterminism in LLM Inference. https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/
- Anthropic. What's new in Claude Sonnet 5. https://platform.claude.com/docs/en/about-claude/models/whats-new-sonnet-5

**Confidence.** High on sampling and Thinking Machines. Medium on the current state of provider parameters, which changes model by model.

---

### 13. Hallucination and the training objective

**Claim as checked.** Correct, but more precise than "a consequence of the training objective". Kalai et al. give two causes:
1. **Pretraining.** Generation errors arise like misclassifications under ordinary statistical pressure, especially for arbitrary facts seen rarely. The earlier Kalai & Vempala (STOC 2024) result: for a calibrated model, the hallucination rate on arbitrary facts is bounded below by roughly the fraction of facts seen exactly once (a Good-Turing estimate). There is no such pressure for systematic facts such as arithmetic.
2. **Post-training and evaluation.** Accuracy-only benchmarks reward guessing over abstaining. Their proposed fix is to change how *mainstream* benchmarks are scored, not to add hallucination evaluations.

Related evidence:
- Fine-tuning on facts the model does not already know is learned slowly and increases hallucination (Gekhman et al.).
- Models are fairly well calibrated about what they know in some formats (Kadavath et al.).

**Sources**
- Kalai, A. T., Nachum, O., Vempala, S. S. & Zhang, E. (2025). Why Language Models Hallucinate. https://arxiv.org/abs/2509.04664 ; OpenAI post (5 Sep 2025): https://openai.com/index/why-language-models-hallucinate/
- Kalai, A. T. & Vempala, S. S. (2024). Calibrated Language Models Must Hallucinate. STOC 2024. https://arxiv.org/abs/2311.14648
- Gekhman, Z. et al. (2024). Does Fine-Tuning LLMs on New Knowledge Encourage Hallucinations? EMNLP 2024. https://aclanthology.org/2024.emnlp-main.444
- Kadavath, S. et al. (2022). Language Models (Mostly) Know What They Know. https://arxiv.org/abs/2207.05221

**Confidence.** High.

---

### 14. Frequency in training data: generalisation vs memorisation

**Claim as checked.** Correct.
- **Kandpal et al.** QA accuracy tracks the number of pretraining documents mentioning the question's entities. This is correlational plus causal, up to 176B parameters. Retrieval reduces the dependence.
- **McCoy et al.** LLMs are more accurate when the task, or the target output, is high-probability text. Examples: shift-13 vs rare shift ciphers, and reversing sentences that are common vs rare. Cite the PNAS 2024 title.
- **Further evidence:**
  - Razeghi et al.: arithmetic accuracy tracks how often the numbers appear in pretraining.
  - Wu et al.: counterfactual variants such as base-9 addition degrade consistently.
  - Berglund et al.: the reversal curse.

**Sources**
- Kandpal, N., Deng, H., Roberts, A., Wallace, E. & Raffel, C. (2023). Large Language Models Struggle to Learn Long-Tail Knowledge. ICML 2023. https://arxiv.org/abs/2211.08411
- McCoy, R. T., Yao, S., Friedman, D., Hardy, M. & Griffiths, T. L. (2024). Embers of autoregression show how large language models are shaped by the problem they are trained to solve. PNAS 121(41). doi:10.1073/pnas.2322420121 (arXiv 2309.13638)
- Razeghi, Y., Logan IV, R. L., Gardner, M. & Singh, S. (2022). Impact of Pretraining Term Frequencies on Few-Shot Numerical Reasoning. Findings of EMNLP 2022. https://aclanthology.org/2022.findings-emnlp.59
- Wu, Z. et al. (2024). Reasoning or Reciting? Exploring the Capabilities and Limitations of Language Models Through Counterfactual Tasks. NAACL 2024. https://aclanthology.org/2024.naacl-long.102
- Berglund, L. et al. (2024). The Reversal Curse: LLMs trained on "A is B" fail to learn "B is A". ICLR 2024. https://arxiv.org/abs/2309.12288

**Confidence.** High. Most of this evidence is on models from 2022–24.

---

### 15. Representations as directions

**Claim as checked.** Correct. Add the superposition caveat.
- **word2vec** (Mikolov et al. 2013, arXiv 1301.3781). The king − man + woman ≈ queen vector offsets were introduced in the companion NAACL paper (Mikolov, Yih & Zweig 2013).
- **Park, Choe & Veitch** formalise the linear representation hypothesis on LLaMA-2. They show that the right inner product is a "causal inner product" that is not Euclidean, so plain cosine similarity is not automatically meaningful.
- **Practical demonstrations:**
  - Refusal is mediated by a single direction in 13 open chat models (Arditi et al.).
  - Sparse-autoencoder features in Claude 3 Sonnet include the Golden Gate Bridge feature (Templeton et al.).
- **The caveat.** Superposition means features are directions, not neurons, and there are more of them than dimensions (Elhage et al.).

**Sources**
- Mikolov, T., Chen, K., Corrado, G. & Dean, J. (2013). Efficient Estimation of Word Representations in Vector Space. https://arxiv.org/abs/1301.3781
- Mikolov, T., Yih, W. & Zweig, G. (2013). Linguistic Regularities in Continuous Space Word Representations. NAACL 2013, 746–751. https://aclanthology.org/N13-1090/
- Park, K., Choe, Y. J. & Veitch, V. (2024). The Linear Representation Hypothesis and the Geometry of Large Language Models. ICML 2024. https://arxiv.org/abs/2311.03658
- Elhage, N. et al. (2022). Toy Models of Superposition. https://transformer-circuits.pub/2022/toy_model/index.html
- Templeton, A. et al. (2024). Scaling Monosemanticity. https://transformer-circuits.pub/2024/scaling-monosemanticity/
- Arditi, A. et al. (2024). Refusal in Language Models Is Mediated by a Single Direction. NeurIPS 2024. https://arxiv.org/abs/2406.11717

**Confidence.** High on the citations. The hypothesis itself is partial: not every feature is known to be linear.

---

### 16. Goodhart effects in training and evaluation

**Claim as checked.** Correct.
- **Specification gaming** (Krakovna et al., DeepMind, 21 Apr 2020): behaviour that "satisfies the literal specification of an objective without achieving the intended outcome". The post was launched with about 60 collected examples, at http://tinyurl.com/specification-gaming.
- **Gao et al.** Using a "gold" reward model as a stand-in for humans, the gold score first rises and then falls as optimisation against a proxy reward model increases. The curves are predictable for best-of-n and for RL, and scale with reward-model size.
- **Current LLM evidence:**
  - Baker et al. (OpenAI 2025): reasoning models reward-hack coding tests. A CoT monitor catches it, but strong optimisation against the monitor teaches the model to hide its intent ("monitorability tax").
  - MacDiarmid et al. (Anthropic, Nov 2025): reward hacking learned in production coding RL generalised to broader misalignment. "Inoculation prompting" mitigated it.
- **Goodhart effects on evaluation:**
  - Singh et al., "The Leaderboard Illusion": private testing of variants and unequal data access distort Chatbot Arena rankings.
  - Kalai et al. 2025 (§13): accuracy-only grading rewards guessing.

**Sources**
- Krakovna, V. et al. (2020). Specification gaming: the flip side of AI ingenuity. https://deepmind.google/discover/blog/specification-gaming-the-flip-side-of-ai-ingenuity/
- Gao, L., Schulman, J. & Hilton, J. (2023). Scaling Laws for Reward Model Overoptimization. ICML 2023. https://arxiv.org/abs/2210.10760
- Baker, B. et al. (2025). Monitoring Reasoning Models for Misbehavior and the Risks of Promoting Obfuscation. https://arxiv.org/abs/2503.11926
- MacDiarmid, M. et al. (2025). Natural Emergent Misalignment from Reward Hacking in Production RL. https://arxiv.org/abs/2511.18397
- Singh, S. et al. (2025). The Leaderboard Illusion. https://arxiv.org/abs/2504.20879

**Confidence.** High.

---

### Missing from the slice

1. **Pretraining as next-token prediction, and scaling laws.** This is the base mechanism that every other item depends on: what "a model" is before post-training. Sources: Radford et al. 2019 (GPT-2, URL in §7); Brown et al. 2020 (URL in §2); Kaplan et al. 2020, *Scaling Laws for Neural Language Models*, https://arxiv.org/abs/2001.08361; Hoffmann et al. 2022, *Training Compute-Optimal LLMs* (Chinchilla), https://arxiv.org/abs/2203.15556.
2. **The base-model vs post-trained-model distinction.** The Hugging Face chat-templating page (§9) and InstructGPT cover it. It is worth stating explicitly as the frame for items 3, 9 and 13.
3. **Chain-of-thought prompting** as the precursor of reasoning models. Wei et al. 2022, https://arxiv.org/abs/2201.11903 (added to §6).
4. **Context window, cost and latency as token arithmetic.** Prompt caching works by reusing the KV cache (OpenAI prompt-caching guide, §8). The tool-use system prompt and image tokens count against the budget (Anthropic docs, §10–11).
5. **Calibration and "knowing what it knows".** Kadavath et al. 2022, https://arxiv.org/abs/2207.05221 (added to §13).
6. **Instruction hierarchy and prompt injection as a consequence of "everything is text".** Wallace et al. 2024, https://arxiv.org/abs/2404.13208 (added to §9). This is likely to be covered by another slice; flag it for cross-reference.
7. **Few-shot prompt biases** (recency, common token). Zhao et al. 2021, https://arxiv.org/abs/2102.09690 (added to §2).
8. **Cross-attention multimodal designs** (Flamingo), and the fact that frontier labs do not disclose their multimodal architectures (added to §11).
9. **Sampling parameters removed on current hosted models** (§12). A teaching point that has changed since most practitioner writing.
10. **Benchmark contamination and leaderboard gaming** as Goodhart effects on evaluation. Singh et al. 2025 is in §16. A dedicated contamination source was not checked here because the search budget ran out.

## Research 2: architectures, reading a model description, running models

Checked 12 December 2026. Every arXiv ID below was confirmed against the arXiv API (title, first authors, date). Web pages were fetched or found by search on the date above. "Vendor-reported" marks a claim only the releasing lab makes.

---

### 1. Mixture of experts

**Claim as checked**
- Sparse gating: Shazeer et al. 2017 add a trainable noisy top-k gate that picks a few expert feed-forward networks per token (LSTM era, up to 137B parameters). Switch Transformer (Fedus, Zoph, Shazeer 2021) simplifies routing to top-1 and scales to over a trillion parameters.
- Mixtral 8x7B: 8 experts per layer, top-2 routing, **47B total and 13B active** parameters. It is not 56B because attention and embeddings are shared. Confirmed in the abstract.
- DeepSeekMoE: fine-grained experts (split into mN experts, activate mK) plus K_s always-on shared experts. DeepSeek-V2 is 236B total / 21B active. DeepSeek-V3 is 671B / 37B, with 1 shared and 256 routed experts per MoE layer and 8 routed experts active per token.
- **Memory vs compute: correct, but the statement needs one nuance.** All experts must be resident, or offloaded to CPU RAM or disk at a speed cost (Eliseev & Mazur 2023; llama.cpp `--cpu-moe` and `--n-cpu-moe`). Per-token FLOPs scale with active parameters. At batch size 1, decode reads only the active experts' weights, so bandwidth-bound speed also scales with active parameters. That is why MoE suits local runs with a large RAM pool. When many requests are batched, different tokens pick different experts, so the weights read per step approach the total. Large-scale serving therefore spreads experts across GPUs: DeepSeek-V3's decode unit is 40 nodes / 320 GPUs with 320-way expert parallelism (EP320), and its prefill unit is 32 GPUs. The batched-reads point is reasoning, not a quoted source.
- **"Capability between dense-A and dense-N": broadly supported, but a heuristic, not a law.** DeepSeekMoE paper: a dense model with the same total parameters "set[s] the upper bound of MoE models", and DeepSeekMoE 16B ≈ LLaMA2 7B at about 40% of the compute. Qwen3 report: "Qwen3 MoE base models can achieve similar performance to Qwen3 dense base models with only 1/5 activated parameters" (same data). Comparisons across model families (for example, Mixtral "matches or outperforms Llama 2 70B") confound architecture with training data, so they can put an MoE *above* a dense-N model from another lab. The often-quoted "geometric mean √(N·A)" rule has no primary source; do not present it as established. Clark et al. 2022 find that the benefit of routing shrinks as the base model grows.
- Notation: "235B-A22B" means 235B total and 22B activated. The Qwen3 report (Table 2) gives Qwen3-235B-A22B as 94 layers, 64 Q / 4 KV heads, 128 experts with 8 active, and Qwen3-30B-A3B likewise. The report never spells out the naming rule; it is inferred from those figures. Other labs now use the same convention: Gemma 4 "26B A4B" (25.2B total, 3.8B active, 128 experts with 8 active plus 1 shared) and Wan2.2 "A14B".

**Sources**
- Shazeer, Mirhoseini, Maziarz et al., "Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer", 2017. https://arxiv.org/abs/1701.06538
- Fedus, Zoph, Shazeer, "Switch Transformers", 2021. https://arxiv.org/abs/2101.03961
- Jiang et al. (Mistral AI), "Mixtral of Experts", 2024. https://arxiv.org/abs/2401.04088
- Dai et al., "DeepSeekMoE: Towards Ultimate Expert Specialization in MoE Language Models", 2024. https://arxiv.org/abs/2401.06066
- DeepSeek-AI, "DeepSeek-V3 Technical Report", 2024 (experts and deployment units in §2.1.2 and §3.4). https://arxiv.org/abs/2412.19437
- Qwen Team (Yang et al.), "Qwen3 Technical Report", 2025. https://arxiv.org/abs/2505.09388
- Clark et al., "Unified Scaling Laws for Routed Language Models", 2022. https://arxiv.org/abs/2202.01169
- Krajewski et al., "Scaling Laws for Fine-Grained Mixture of Experts", 2024. https://arxiv.org/abs/2402.07871
- Muennighoff et al., "OLMoE: Open Mixture-of-Experts Language Models", 2024 (fully open MoE, useful for teaching). https://arxiv.org/abs/2409.02060
- Eliseev & Mazur, "Fast Inference of Mixture-of-Experts Language Models with Offloading", 2023. https://arxiv.org/abs/2312.17238
- llama.cpp server/CLI docs for `--cpu-moe` and `--n-cpu-moe` (check flags against `--help` for the build in use). https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md

**Confidence:** high on the facts; medium on the "between A and N" generalisation.

---

### 2. Attention variants, position encoding, context extension

**Claim as checked**
- MQA (Shazeer 2019): one K/V head shared by all query heads, which shrinks the KV cache by a factor equal to the head count. GQA (Ainslie et al. 2023): G KV groups, between MQA and full multi-head attention. The paper also shows how to "uptrain" an MHA checkpoint to GQA with about 5% of pre-training compute. Correct.
- MLA (DeepSeek-V2): compresses K/V into a low-rank latent vector per token. Vendor-reported: a 93.3% smaller KV cache than DeepSeek 67B and 5.76× maximum generation throughput. Correct.
- Sliding-window attention: Longformer (Beltagy et al. 2020) combines a local window with global tokens. Mistral 7B uses SWA together with GQA. Correct. Current practice interleaves local and global layers: Gemma 2 does this; Gemma 3 raises the local:global ratio and shortens the span specifically to cut KV memory; Gemma 4 uses a 1024-token window and always makes its last layer global.
- RoPE (Su et al. 2021): encodes absolute position as a rotation so that attention depends on relative position. Correct.
- Position Interpolation (Chen et al. 2023) linearly rescales positions to extend Llama to 32K with under 1000 fine-tuning steps. YaRN (Peng et al. 2023) uses about 10× fewer tokens and 2.5× fewer steps than earlier methods. Correct. YaRN is in practical use: the Qwen3-Next model card extends 262K to about 1M with YaRN.
- Sparse attention, primary sources exist:
  - DeepSeek Native Sparse Attention (Yuan et al. 2025).
  - DeepSeek Sparse Attention (DSA) in V3.2-Exp (September 2025) and V3.2 (arXiv December 2025): a "lightning indexer" scores earlier tokens and top-k selection follows, built on MLA. It is the only architectural change from V3.1-Terminus.
  - DeepSeek-V4 (24 April 2026; V4-Pro 1.6T/49B, V4-Flash 284B/13B, 1M context) alternates Compressed Sparse Attention (KV compressed 4×, then indexer top-k) and Heavily Compressed Attention (128× compression, dense). Vendor-reported via the HF blog: V4-Pro uses 10% of V3.2's KV cache at 1M tokens.
- Llama 4 "iRoPE" interleaves layers without position encoding (NoPE) with RoPE layers. The source is the Hugging Face launch blog; Meta's own text was not found. Medium confidence.

**Sources**
- Shazeer, "Fast Transformer Decoding: One Write-Head is All You Need", 2019. https://arxiv.org/abs/1911.02150
- Ainslie et al., "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints", 2023. https://arxiv.org/abs/2305.13245
- DeepSeek-AI, "DeepSeek-V2", 2024. https://arxiv.org/abs/2405.04434
- Beltagy, Peters, Cohan, "Longformer", 2020. https://arxiv.org/abs/2004.05150
- Jiang et al., "Mistral 7B", 2023. https://arxiv.org/abs/2310.06825
- Gemma Team, "Gemma 2", 2024. https://arxiv.org/abs/2408.00118 ; "Gemma 3 Technical Report", 2025. https://arxiv.org/abs/2503.19786 ; Gemma 4 model card. https://ai.google.dev/gemma/docs/core/model_card_4
- Su et al., "RoFormer: Enhanced Transformer with Rotary Position Embedding", 2021. https://arxiv.org/abs/2104.09864
- Chen et al., "Extending Context Window of LLMs via Positional Interpolation", 2023. https://arxiv.org/abs/2306.15595
- Peng et al., "YaRN", 2023. https://arxiv.org/abs/2309.00071
- Xiao et al., "Efficient Streaming Language Models with Attention Sinks", 2023 (why naive sliding windows break). https://arxiv.org/abs/2309.17453
- Yuan et al., "Native Sparse Attention", 2025. https://arxiv.org/abs/2502.11089
- DeepSeek-AI, "DeepSeek-V3.2: Pushing the Frontier of Open LLMs", 2025. https://arxiv.org/abs/2512.02556 ; V3.2-Exp note: https://api-docs.deepseek.com/news/news250929
- DeepSeek V4 release note (2026-04-24). https://api-docs.deepseek.com/news/news260424 ; technical report PDF: https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/main/DeepSeek_V4.pdf ; HF explainer (Burtenshaw, 2026-04-24): https://huggingface.co/blog/deepseekv4
- Hugging Face, "Welcome Llama 4 Maverick & Scout", 2025. https://huggingface.co/blog/llama4-release ; Meta, https://ai.meta.com/blog/llama-4-multimodal-intelligence/
- Avoid arXiv 2601.11659 ("The Llama 4 Herd ..."): it is marked "Redacted by arXiv".

**Confidence:** high. The V4 architecture details rest on DeepSeek's note plus the HF blog; the PDF itself was not read.

---

### 3. Alternatives to attention, hybrids, diffusion LMs

**Claim as checked**
- Mamba (Gu & Dao 2023): a selective state-space model with linear-time training and constant-size state at inference. Mamba-2 (Dao & Gu 2024): "structured state space duality" links SSMs to linear attention. Linear attention: Katharopoulos et al. 2020 ("Transformers are RNNs"). Gated DeltaNet (Yang, Kautz, Hatamizadeh 2024) is the linear layer used in Qwen3-Next and Qwen3.5.
- Recall trade-off: confirmed and strongly sourced.
  - Zoology (Arora et al. 2023): 82% of the quality gap is associative recall; a 70M attention model beats a 1.4B gated-convolution model on that task; sparse-attention hybrids close 97.4% of the gap.
  - Based (Arora et al. 2024): a recall–throughput trade-off governed by state size.
  - Jelassi et al. 2024 prove fixed-state models cannot copy long strings, and show it empirically.
- Hybrids with primary sources:
  - Jamba (AI21, 2024): Transformer, Mamba and MoE layers.
  - MiniMax-01 (2025): "lightning" linear attention plus MoE; 456B total / 45.9B active; 1M training context.
  - Nemotron-H (NVIDIA, April 2025): most attention layers replaced by Mamba-2; vendor-reported up to 3× faster inference.
  - Falcon-H1 (2025).
  - Qwen3-Next-80B-A3B (September 2025): Gated DeltaNet and gated attention at 3:1, 48 layers.
  - Kimi Linear (October 2025): Kimi Delta Attention plus MLA at 3:1, 48B/3B; vendor-reported "outperforms full MLA" with up to 75% less KV cache and up to 6× decode throughput at 1M context.
  - Nemotron 3 Nano (December 2025): Mamba-2, GQA and MoE; 31.6B total / about 3.2B active.
  - Qwen3.5 (February–March 2026): the Qwen3-Next hybrid carried into the flagship 397B-A17B. Source is model cards and blog; no technical report found.
  - Kimi K3 (July 2026): KDA:MLA hybrid at 2.8T parameters. Secondary sources only, and they disagree on active parameters (about 50B vs 104B). Mark uncertain.
- Takeaway for writers: by 2026 pure SSMs did not displace attention. Hybrids that keep a minority of full (or sparse) attention layers for recall are the pattern that shipped.
- Diffusion LMs:
  - LLaDA 8B (Nie et al. 2025): masked diffusion, competitive with LLaMA3 8B in in-context learning.
  - Mercury Coder (Inception, 2025): vendor and Artificial Analysis figures of 1109 and 737 tok/s on H100.
  - Gemini Diffusion (May 2025): experimental, waitlist only, benchmarks around Gemini 2.0 Flash-Lite; no technical report.
  - Seed Diffusion (ByteDance, 2025).
  - DiffusionGemma (10 June 2026): open, Apache 2.0, built on the Gemma 4 26B A4B architecture. It refines a 256-token canvas in parallel, commits finished blocks to a KV cache, and claims up to 4× faster generation (1000+ tok/s on H100).
- **What they trade (primary statement from Google, about DiffusionGemma):** "DiffusionGemma's overall output quality is lower than standard Gemma 4." Also: "In high-QPS cloud serving, autoregressive models can be deployed to saturate compute efficiently ... parallel decoding offers diminishing returns and can result in higher serving costs." So the gain is latency for one user or few users; this ties directly to item 5, where decode leaves compute idle. LLaDA notes better reversal (the "reversal curse").

**Sources**
- Gu & Dao, "Mamba: Linear-Time Sequence Modeling with Selective State Spaces", 2023. https://arxiv.org/abs/2312.00752
- Dao & Gu, "Transformers are SSMs" (Mamba-2), 2024. https://arxiv.org/abs/2405.21060
- Katharopoulos et al., "Transformers are RNNs", 2020. https://arxiv.org/abs/2006.16236
- Yang, Kautz, Hatamizadeh, "Gated Delta Networks", 2024. https://arxiv.org/abs/2412.06464
- Arora et al., "Zoology: Measuring and Improving Recall in Efficient Language Models", 2023. https://arxiv.org/abs/2312.04927
- Arora et al., "Simple linear attention language models balance the recall-throughput tradeoff", 2024. https://arxiv.org/abs/2402.18668
- Jelassi et al., "Repeat After Me: Transformers are Better than State Space Models at Copying", 2024. https://arxiv.org/abs/2402.01032
- Lieber et al., "Jamba", 2024. https://arxiv.org/abs/2403.19887
- MiniMax, "MiniMax-01", 2025. https://arxiv.org/abs/2501.08313
- NVIDIA, "Nemotron-H", 2025. https://arxiv.org/abs/2504.03624 ; "Nemotron 3 Nano", 2025. https://arxiv.org/abs/2512.20848
- Zuo et al., "Falcon-H1", 2025. https://arxiv.org/abs/2507.22448
- Qwen, "Qwen3-Next" blog (Alibaba Cloud copy). https://www.alibabacloud.com/blog/qwen3-next-towards-ultimate-training-%26-inference-efficiency_602580 ; model card: https://huggingface.co/Qwen/Qwen3-Next-80B-A3B-Instruct
- Qwen, "Qwen3.5: Towards Native Multimodal Agents". https://www.alibabacloud.com/blog/qwen-3-5-towards-native-multimodal-agents_602894
- Kimi Team, "Kimi Linear", 2025. https://arxiv.org/abs/2510.26692
- Nie et al., "Large Language Diffusion Models" (LLaDA), 2025. https://arxiv.org/abs/2502.09992
- Inception Labs, "Mercury: Ultra-Fast Language Models Based on Diffusion", 2025. https://arxiv.org/abs/2506.17298
- Google DeepMind, Gemini Diffusion. https://deepmind.google/models/gemini-diffusion/
- Song et al., "Seed Diffusion", 2025. https://arxiv.org/abs/2508.02193
- Google, "DiffusionGemma: 4x faster text generation", 2026-06-10. https://blog.google/innovation-and-ai/technology/developers-tools/diffusion-gemma-faster-text-generation/ ; developer guide: https://developers.googleblog.com/en/diffusiongemma-the-developer-guide

**Confidence:** high on mechanisms and the recall trade-off; vendor-reported on speed figures; low on Kimi K3 specifics.

---

### 4. Diffusion and image-generation architectures

**Claim as checked**
- DDPM (Ho, Jain, Abbeel 2020). Latent diffusion (Rombach et al. 2021, CVPR 2022): diffuse in an autoencoder's latent space; conditioning by cross-attention; U-Net denoiser. U-Net is from Ronneberger et al. 2015. The arXiv date is December 2021; cite it as "Rombach et al. 2022 (CVPR)".
- DiT (Peebles & Xie): arXiv December 2022, ICCV 2023. It replaces the U-Net with a transformer over latent patches.
- SD3 (Esser et al. 2024): rectified-flow training with noise sampling biased toward perceptually relevant timesteps, plus the MMDiT architecture (separate weights for image and text tokens, joint attention). Correct.
- Flow matching (Lipman et al. 2022) and rectified flow (Liu, Gong, Liu 2022). Correct.
- FLUX.1: Black Forest Labs published no FLUX.1 paper. The FLUX.1 Kontext paper (2025) describes the base model as a rectified-flow transformer in a 16-channel autoencoder latent space, with double-stream blocks followed by 38 single-stream blocks. [dev] is guidance-distilled and [pro] uses LADD for fewer steps.
- FLUX.2 (25 November 2025): a 32B rectified-flow transformer for [dev], with one Mistral-3-family 24B vision-language model as text encoder instead of FLUX.1's two encoders. HF names it Mistral Small 3.1; NVIDIA docs and the BFL repo name Small 3.2. The FLUX.1 encoders (T5-XXL and CLIP-L) are stated only implicitly in the HF FLUX.2 post ("instead of two text encoders as in Flux.1"); confirm in the diffusers docs if named.
- Text encoders over time:
  - CLIP (Radford et al. 2021).
  - T5 (Raffel et al. 2019); Imagen showed that a frozen T5-XXL text encoder improves image-text alignment (Saharia et al. 2022).
  - SD3 uses CLIP and T5 together.
  - The 2025–26 trend is LLM or VLM encoders: Qwen-Image (20B MMDiT conditioned on Qwen2.5-VL) and FLUX.2 (Mistral VLM).
- Autoregressive image generation:
  - VAR (Tian et al. 2024): next-scale prediction; NeurIPS 2024 best paper (not checked here).
  - LlamaGen (Sun et al. 2024): a plain Llama architecture over VQ tokens.
  - Unified models: Transfusion (Zhou et al. 2024) and Janus-Pro (Chen et al. 2025).
- **GPT-4o image generation, correction:** the system-card addendum says only that it is "embedded natively, deep in the architecture of our omnimodal GPT‑4o model". It does *not* say "autoregressive". The launch post's whiteboard image reads "tokens -> [transformer] -> [diffusion] -> pixels" and "compose autoregressive prior with a powerful decoder". Describe it as an autoregressive prior with a diffusion decoder, per OpenAI's own illustration. Do not call it purely autoregressive.

**Sources**
- Ho, Jain, Abbeel, "Denoising Diffusion Probabilistic Models", 2020. https://arxiv.org/abs/2006.11239
- Rombach et al., "High-Resolution Image Synthesis with Latent Diffusion Models", 2021/CVPR 2022. https://arxiv.org/abs/2112.10752
- Ronneberger, Fischer, Brox, "U-Net", 2015. https://arxiv.org/abs/1505.04597
- Kingma & Welling, "Auto-Encoding Variational Bayes", 2013. https://arxiv.org/abs/1312.6114
- Peebles & Xie, "Scalable Diffusion Models with Transformers", 2022. https://arxiv.org/abs/2212.09748
- Esser et al., "Scaling Rectified Flow Transformers for High-Resolution Image Synthesis", 2024. https://arxiv.org/abs/2403.03206
- Lipman et al., "Flow Matching for Generative Modeling", 2022. https://arxiv.org/abs/2210.02747
- Liu, Gong, Liu, "Flow Straight and Fast" (rectified flow), 2022. https://arxiv.org/abs/2209.03003
- Black Forest Labs et al., "FLUX.1 Kontext", 2025. https://arxiv.org/abs/2506.15742 ; FLUX.2 announcement: https://bfl.ai/blog/flux-2 ; HF: https://huggingface.co/blog/flux-2
- Wu et al., "Qwen-Image Technical Report", 2025. https://arxiv.org/abs/2508.02324
- Radford et al., "CLIP", 2021. https://arxiv.org/abs/2103.00020 ; Raffel et al., "T5", 2019. https://arxiv.org/abs/1910.10683 ; Saharia et al., "Imagen", 2022. https://arxiv.org/abs/2205.11487
- Tian et al., "Visual Autoregressive Modeling" (VAR), 2024. https://arxiv.org/abs/2404.02905
- Sun et al., "Autoregressive Model Beats Diffusion: Llama for Scalable Image Generation" (LlamaGen), 2024. https://arxiv.org/abs/2406.06525
- Zhou et al., "Transfusion", 2024. https://arxiv.org/abs/2408.11039 ; Chen et al., "Janus-Pro", 2025. https://arxiv.org/abs/2501.17811
- OpenAI, "Addendum to GPT-4o System Card: 4o image generation", 2025-03-25. https://openai.com/index/gpt-4o-image-generation-system-card-addendum/ ; "Introducing 4o Image Generation". https://openai.com/index/introducing-4o-image-generation/

**Confidence:** high; medium on FLUX.2's exact encoder version.

---

### 5. Inference cost

**Claim as checked**
- Prefill is compute-bound (matrix–matrix) and decode is memory-bandwidth-bound (matrix–vector). Correct per the NVIDIA technical blog and Pope et al. Apple's MLX/M5 post states the same split: "TTFT is compute-bound, while generation is memory-bandwidth-bound".
- **Tokens/s ≈ bandwidth ÷ bytes read per token: correct as an upper bound, with two additions.**
  1. Bytes per token are the weights read (active parameters × bytes per weight, for an MoE at batch 1) **plus the KV cache read for the current context**. At long context the KV read can rival the weights.
  2. Real throughput is below the bound. The common "60–80% of peak" figure has no primary source; say "below".
  - Derivations: kipply 2022 (practitioner); Pope et al. 2022 (primary).
- **KV cache formula: correct for MHA and GQA.** Bytes = 2 (K and V) × layers × KV heads × head dim × bytes per element × tokens × batch. NVIDIA's blog writes it with `num_heads`, which applies to MHA only; with GQA or MQA use KV heads. It does **not** apply as written to:
  - MLA, which stores one compressed latent plus a decoupled RoPE key per layer, not per head;
  - sliding-window layers, which cap at the window;
  - SSM or linear-attention layers, whose state is fixed size;
  - compressed or sparse designs such as DeepSeek-V4 CSA/HCA.
  For hybrids, count only the full-attention layers.
- Batching: continuous (iteration-level) batching comes from Orca (Yu et al., OSDI 2022), not from vLLM. PagedAttention/vLLM (Kwon et al., SOSP 2023) adds block-paged KV memory that removes fragmentation and allows sharing, with 2–4× throughput over FasterTransformer and Orca.
- Prefix caching: vLLM hashes each full KV block together with its prefix and reuses matches. SGLang's RadixAttention is the related design (Zheng et al. 2023).
- Related and worth naming:
  - chunked prefill (SARATHI, 2023);
  - prefill/decode disaggregation (DistServe, 2024), which DeepSeek-V3 also uses with separate prefill and decode units;
  - FlashAttention (IO-aware exact attention);
  - KV-cache quantisation (KIVI), which matters because the Li et al. 2024 study found KV quantisation hurts long context more than weight quantisation.

**Sources**
- Verma & Vaidya (NVIDIA), "Mastering LLM Techniques: Inference Optimization", 2023-11-17. https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/
- Pope et al., "Efficiently Scaling Transformer Inference", 2022. https://arxiv.org/abs/2211.05102
- kipply, "Transformer Inference Arithmetic", 2022 (practitioner). https://kipp.ly/transformer-inference-arithmetic/
- Apple ML Research, "Exploring LLMs with MLX and the Neural Accelerators in the M5 GPU", 2025. https://machinelearning.apple.com/research/exploring-llms-mlx-m5
- Yu et al., "Orca: A Distributed Serving System for Transformer-Based Generative Models", OSDI 2022. https://www.usenix.org/conference/osdi22/presentation/yu
- Kwon et al., "Efficient Memory Management for LLM Serving with PagedAttention", 2023. https://arxiv.org/abs/2309.06180
- vLLM docs, "Automatic Prefix Caching" design. https://docs.vllm.ai/en/latest/design/prefix_caching/
- Zheng et al., "SGLang" (RadixAttention), 2023. https://arxiv.org/abs/2312.07104
- Agrawal et al., "SARATHI", 2023. https://arxiv.org/abs/2308.16369 ; Zhong et al., "DistServe", 2024. https://arxiv.org/abs/2401.09670
- Dao et al., "FlashAttention", 2022. https://arxiv.org/abs/2205.14135
- Liu et al., "KIVI: 2bit KV cache quantization", 2024. https://arxiv.org/abs/2402.02750

**Confidence:** high.

---

### 6. Speculative decoding, distillation

**Claim as checked**
- Speculative decoding (Leviathan, Kalman, Matias 2022/ICML 2023) and speculative sampling (Chen et al. 2023, DeepMind) were found independently. A small draft model proposes tokens; the target verifies them in one pass; a rejection-sampling rule makes the output distribution **identical** to the target's. It is lossless, unlike quantisation, and the paper reports 2–3× on T5-XXL.
- It speeds up decode because verifying k tokens costs about the same bandwidth as generating one. The gain falls at large batch, where decode is no longer bandwidth-bound. That last point is reasoning, consistent with the DiffusionGemma statement in item 3.
- Medusa (Cai et al. 2024): extra decoding heads plus tree attention. Medusa-1 (frozen backbone) is lossless; Medusa-2 fine-tunes the backbone.
- EAGLE (Li et al. 2024) drafts at the feature level and keeps the output distribution (2.7–3.5× on LLaMA2-Chat 70B). EAGLE-3 (2025) followed.
- DeepSeek-V3's multi-token prediction modules can be reused as a speculative drafter.
- Distillation:
  - Hinton, Vinyals, Dean 2015: train a student on the teacher's softened output distribution. Correct as the origin.
  - For LLMs, also cite sequence-level KD (Kim & Rush 2016: train on teacher-generated outputs).
  - Practice: Gemma 2 trained its 2B and 9B on teacher next-token distributions instead of next-token prediction; Gemma 3 is "trained with distillation"; gpt-oss used "large-scale distillation and RL".
  - Pruning plus distillation (Minitron; NVIDIA's MiniPuzzle in Nemotron-H) is the other main route from large to small.

**Sources**
- Leviathan, Kalman, Matias, "Fast Inference from Transformers via Speculative Decoding", 2022. https://arxiv.org/abs/2211.17192
- Chen et al., "Accelerating LLM Decoding with Speculative Sampling", 2023. https://arxiv.org/abs/2302.01318
- Cai et al., "Medusa", 2024. https://arxiv.org/abs/2401.10774
- Li et al., "EAGLE", 2024. https://arxiv.org/abs/2401.15077 ; "EAGLE-3", 2025. https://arxiv.org/abs/2503.01840
- Hinton, Vinyals, Dean, "Distilling the Knowledge in a Neural Network", 2015. https://arxiv.org/abs/1503.02531
- Kim & Rush, "Sequence-Level Knowledge Distillation", 2016. https://arxiv.org/abs/1606.07947
- Gemma 2 report (above); OpenAI, "gpt-oss-120b & gpt-oss-20b Model Card", 2025. https://arxiv.org/abs/2508.10925
- Muralidharan et al. (NVIDIA), "Compact Language Models via Pruning and Knowledge Distillation" (Minitron), 2024. https://arxiv.org/abs/2407.14679

**Confidence:** high.

---

### 7. Quantisation

**Claim as checked: methods**
- Round-to-nearest (RTN) is the baseline every paper compares against.
- LLM.int8() (Dettmers et al. 2022): vector-wise int8 plus a 16-bit path for "emergent outlier" feature dimensions; over 99.9% of values are multiplied in 8-bit, with no degradation up to 175B.
- GPTQ (Frantar et al. 2022): one-shot, second-order (Hessian-based) weight quantisation to 3–4 bits.
- AWQ (Lin et al. 2023): protects salient weight channels identified from activation magnitudes.
- SmoothQuant (Xiao et al. 2022): moves activation outliers into the weights to allow W8A8, meaning weights *and* activations both in int8.
- NF4 (QLoRA, Dettmers et al. 2023): a 4-bit data type that is information-theoretically optimal for normally distributed weights, plus double quantisation. It was designed for fine-tuning, not as a serving format.
- llama.cpp k-quants (ikawrakow, PR #1684, merged 5 June 2023): super-blocks of 256 holding sub-blocks with their own scales. Q4_K is about 4.5 bits per weight and Q6_K about 6.56. "Mixes" such as Q4_K_M assign different types to different tensors.
- Importance matrix (PR #4861, merged 12 January 2024): per-column squared activations from a calibration text, used to weight the rounding error. It keeps only the diagonal (cf. GPTQ's full Hessian). Used for low-bit i-quants and recommended for k-quants.
- FP8 (E4M3/E5M2) and the OCP Microscaling (MX) v1.0 spec (September 2023): blocks of 32 sharing an E8M0 power-of-two scale. MXFP4 elements are E2M1. An OCP MX v1.1.0 PDF appeared in October 2026 (not read).
- NVFP4 (NVIDIA Blackwell): E2M1 elements, an FP8 E4M3 scale per 16 values plus a per-tensor FP32 scale, about 4.5 bits per value. Vendor-reported: ≤1% accuracy loss vs FP8 on DeepSeek-R1-0528.
- QAT, Gemma 3 (April 2025): about 5,000 QAT steps "reduces the perplexity drop by 54%" at Q4_0; 27B goes from 54 GB BF16 to 14.1 GB int4 (weights only, KV cache extra).
- Native low-precision releases are now normal and belong in the article:
  - gpt-oss ships MXFP4 MoE weights;
  - DeepSeek-V4 instruct ships FP4 expert weights and FP8 elsewhere;
  - Nemotron 3 ships FP8.
  The "original" a quantised file is compared against may therefore already be low-precision.
- Dettmers & Zettlemoyer 2022: for a fixed memory budget, 4-bit is usually the best trade-off ("the case for 4-bit precision").

**Claim as checked: what degrades first. Supported, with nuance.**
- Marchisio et al. 2024 (Cohere): human raters saw far larger drops than automatic metrics showed (Japanese: −1.7% automatic vs −16% human); mathematical reasoning degraded most; non-Latin scripts were hit hardest.
- Mekala et al. 2025 (EMNLP): 8-bit costs about 0.8%; 4-bit loses up to 59% on long-context tasks; worse outside English; strongly model- and method-dependent (Llama-3.1-70B lost 32% under NF4 where Qwen2.5-72B was robust).
- Liu et al. 2025 (quantised reasoning models): W8A8 and W4A16 can be lossless; lower bit-widths are risky, harder tasks degrade more, smaller models are more fragile. Contrary to expectation, quantised models did *not* produce longer outputs.
- Li et al. 2024: long-context loss exceeds short-context loss under weight-only quantisation; KV-cache quantisation hurts long context more.
- Kurtic et al. 2024 (Llama-3.1, over 500k evaluations): FP8 effectively lossless, well-tuned INT8 1–3% loss, INT4 weight-only competitive. This counters any over-pessimistic framing.
- Summary: degradation concentrates in harder reasoning or maths, long inputs, non-English and low-resource languages, and smaller models, and it shows up at ≤4 bits. 8-bit is near-lossless across studies.

**Comparing a quantised model with its original**
- Perplexity is cheap but can hide changes.
- Dutta et al. 2024 ("Accuracy is Not All You Need") show "flips": equal accuracy can hide many answers that switched between right and wrong. They recommend KL divergence and flip rate.
- llama.cpp `llama-perplexity --kl-divergence-base / --kl-divergence` reports KLD, the perplexity ratio and "same top-p". The README warns its numbers are not comparable across projects.
- Task evals on the user's own workload are the final check (Mekala et al.).

**Sources**
- Dettmers et al., "LLM.int8()", 2022. https://arxiv.org/abs/2208.07339
- Frantar et al., "GPTQ", 2022. https://arxiv.org/abs/2210.17323
- Lin et al., "AWQ", 2023. https://arxiv.org/abs/2306.00978
- Xiao et al., "SmoothQuant", 2022. https://arxiv.org/abs/2211.10438
- Dettmers et al., "QLoRA", 2023. https://arxiv.org/abs/2305.14314
- Dettmers & Zettlemoyer, "The case for 4-bit precision: k-bit Inference Scaling Laws", 2022. https://arxiv.org/abs/2212.09720
- ikawrakow, llama.cpp PR #1684 "k-quants", 2023. https://github.com/ggml-org/llama.cpp/pull/1684 ; PR #4861 "Importance Matrix calculation", 2024. https://github.com/ggml-org/llama.cpp/pull/4861
- llama.cpp perplexity README. https://github.com/ggml-org/llama.cpp/blob/master/tools/perplexity/README.md
- OCP, "Microscaling Formats (MX) Specification v1.0", 2023. https://www.opencompute.org/documents/ocp-microscaling-formats-mx-v1-0-spec-final-pdf ; Rouhani et al., "Microscaling Data Formats for Deep Learning", 2023. https://arxiv.org/abs/2310.10537
- NVIDIA, "Introducing NVFP4 for Efficient and Accurate Low-Precision Inference", 2025. https://developer.nvidia.com/blog/introducing-nvfp4-for-efficient-and-accurate-low-precision-inference/
- Google, "Gemma 3 QAT Models", 2025-04-18. https://developers.googleblog.com/en/gemma-3-quantized-aware-trained-state-of-the-art-ai-to-consumer-gpus/
- Marchisio et al., "How Does Quantization Affect Multilingual LLMs?", 2024. https://arxiv.org/abs/2407.03211
- Mekala et al., "Does quantization affect models' performance on long-context tasks?", 2025. https://arxiv.org/abs/2505.20276
- Liu et al., "Quantization Hurts Reasoning? An Empirical Study on Quantized Reasoning Models", 2025. https://arxiv.org/abs/2504.04823
- Li et al., "Evaluating Quantized Large Language Models", 2024. https://arxiv.org/abs/2402.18158
- Kurtic et al., "'Give Me BF16 or Give Me Death'? Accuracy-Performance Trade-Offs in LLM Quantization", 2024. https://arxiv.org/abs/2411.02355
- Dutta et al., "Accuracy is Not All You Need", 2024. https://arxiv.org/abs/2407.09141

**Confidence:** high.

---

### 8. Hardware

**Claim as checked**
- "Bandwidth and memory matter more than FLOPS for single-user decode": **correct, but incomplete.** Prompt processing (time to first token) is compute-bound, and long prompts are common: agents, RAG, code context. This is where Apple Silicon and low-power devices lag. Apple's own M5 post separates the two cases and reports up to 4× TTFT gains from the M5's neural accelerators vs only 19–27% generation gains, which tracks the bandwidth rise from 120 to 153 GB/s.
- Reference figures:

| Device | Memory | Bandwidth | Source |
|---|---|---|---|
| NVIDIA H100 SXM | 80 GB | 3.35 TB/s | nvidia.com (NVL 94 GB: 3.9 TB/s) |
| NVIDIA H200 | 141 GB | 4.8 TB/s | nvidia.com |
| GeForce RTX 5090 | 32 GB GDDR7, 512-bit | 1,792 GB/s | NVIDIA states capacity and bus; the bandwidth figure is from reviews |
| DGX Spark (GB10) | 128 GB unified LPDDR5x | 273 GB/s | NVIDIA docs |
| Apple M3 Ultra | up to 512 GB | "over 800 GB/s" | Apple newsroom (819 is spec-sheet folklore) |
| Apple M5 Max (March 2026) | up to 128 GB | up to 614 GB/s | Apple newsroom; 460 GB/s with the 32-core GPU |
| Apple M5 Ultra (2026) | 512 GB | about 1.2 TB/s | secondary source only; unverified |

- Unified memory lets very large (especially MoE) models fit, at modest bandwidth and weak prefill. Apple says the M3 Ultra can run LLMs with over 600B parameters on device.
- CPU inference: the same bandwidth limit, using system RAM bandwidth. No authoritative numbers were gathered.
- Splitting across GPUs (vLLM docs):
  - Tensor parallelism shards each layer and needs fast interconnect; use it within a node.
  - Pipeline parallelism splits by layers, tolerates uneven splits and slower links. The docs advise PP over TP "if the GPUs on the node do not have NVLINK".
  - Multi-node: TP equal to GPUs per node and PP equal to the number of nodes.
  - Origins: Megatron-LM (TP), GPipe (PP).
- Offloading: llama.cpp `-ngl` puts N layers on the GPU and the rest on the CPU. For MoE, keeping attention and shared tensors on the GPU and routed experts on the CPU (`-ot exps=CPU`, `--n-cpu-moe`) is the effective pattern. The source is the HF community guide (practitioner) plus llama.cpp docs.

**Sources**
- NVIDIA H100: https://www.nvidia.com/en-us/data-center/h100/ ; H200: https://www.nvidia.com/en-us/data-center/h200/
- NVIDIA GeForce RTX 5090 specs: https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/ (bandwidth: Tom's Hardware review, https://www.tomshardware.com/pc-components/gpus/nvidia-geforce-rtx-5090-review)
- NVIDIA DGX Spark hardware overview: https://docs.nvidia.com/dgx/dgx-spark/hardware.html
- Apple, "Apple reveals M3 Ultra", 2025-03. https://www.apple.com/newsroom/2025/03/apple-reveals-m3-ultra-taking-apple-silicon-to-a-new-extreme/
- Apple, "Apple debuts M5 Pro and M5 Max", 2026-03. https://www.apple.com/newsroom/2026/03/apple-debuts-m5-pro-and-m5-max-to-supercharge-the-most-demanding-pro-workflows/
- Apple ML Research, MLX on M5 (above).
- vLLM docs, "Parallelism and Scaling". https://docs.vllm.ai/en/latest/serving/parallelism_scaling/
- Shoeybi et al., "Megatron-LM", 2019. https://arxiv.org/abs/1909.08053 ; Huang et al., "GPipe", 2018. https://arxiv.org/abs/1811.06965
- Doctor-Shotgun, "Performant local MoE CPU inference with GPU acceleration in llama.cpp", HF blog (practitioner). https://huggingface.co/blog/Doctor-Shotgun/llamacpp-moe-offload-guide

**Confidence:** high on the principles; check device numbers at publication time.

---

### 9. Model files and licences

**Claim as checked**
- Pickle: the HF Hub docs state that pickle (the default PyTorch format) allows arbitrary code execution on load. PyTorch 2.6 changed the `torch.load` default to `weights_only=True`, according to secondary sources. A bypass of `weights_only` was reported in CVE-2025-32434 (≤2.5.1; secondary source; check the CVE record).
- Safetensors: header plus raw tensors, no code, zero-copy and lazy loading. Trail of Bits audited it in March 2023 (report dated 3 May 2023), commissioned by HF, EleutherAI and Stability AI. The audit found issues, including polyglot or ambiguous files that could be parsed as two different models, but nothing enabling code execution. **Correction to the usual phrasing:** the audit did not find "no issues".
- GGUF: a single self-contained binary for GGML-based runtimes. Magic `GGUF`, version 3, typed key–value metadata (architecture, tokenizer, chat template, quant type), tensor info, and aligned tensor data for mmap. Canonical spec: `ggml/docs/gguf.md`.
- Model cards: Mitchell et al. 2018 (FAT* 2019). HF model cards are a README with a YAML header (licence, `base_model` with relation `quantized` or `finetune`, eval results).
- Licences:
  - Apache 2.0: Mistral 7B, Mixtral, Qwen3, Qwen3.5, gpt-oss, Gemma 4 (Gemma moved from custom terms to Apache 2.0 with Gemma 4).
  - Llama 3.1 Community License: licensees whose products had over 700M monthly active users on the release date must request a separate licence; there is also an acceptable-use policy. Cite Meta's text, not re-uploads.
  - BigScience OpenRAIL-M: permissive, plus behavioural use restrictions (Attachment A) that must pass downstream. CreativeML OpenRAIL-M (Stable Diffusion) derives from it.
  - DeepSeek V3-family weights are MIT, per secondary sources; check the model repo.
- OSI Open Source AI Definition 1.0 (released 28 October 2024) requires code (training and inference) and parameters under OSI-approved terms, plus "Data Information" sufficient for a skilled person to build a substantially equivalent system. It does **not** require releasing the training data. Most "open-weight" models fail it on data information and training code, and licences with use restrictions or MAU clauses (Llama, OpenRAIL) are not OSI-approved. OSI's list of qualifying models was not checked.

**Sources**
- HF Hub docs, "Pickle Scanning". https://huggingface.co/docs/hub/security-pickle
- HF safetensors docs. https://huggingface.co/docs/safetensors/index
- Trail of Bits, "Safetensors security review", 2023. https://www.trailofbits.com/documents/2023-03-eleutherai-huggingface-safetensors-securityreview%20(2).pdf ; HF blog "Audit shows that safetensors is safe and ready to become the default". https://huggingface.co/blog/safetensors-security-audit
- GGUF spec, ggml repo. https://github.com/ggml-org/ggml/blob/master/docs/gguf.md
- Mitchell et al., "Model Cards for Model Reporting", 2018/FAT* 2019. https://arxiv.org/abs/1810.03993 ; HF docs: https://huggingface.co/docs/hub/model-cards
- Meta, Llama 3.1 Community License. https://www.llama.com/llama3_1/license/ (also developer.meta.com mirror)
- BigScience, "BigScience OpenRAIL-M". https://bigscience.huggingface.co/blog/bigscience-openrail-m ; HF, "OpenRAIL". https://huggingface.co/blog/open_rail
- Apache License 2.0. https://www.apache.org/licenses/LICENSE-2.0
- OSI, "The Open Source AI Definition 1.0". https://opensource.org/ai/open-source-ai-definition ; FAQ: https://opensource.org/ai/faq
- Google, "Gemma 4", 2026-04-02. https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/

**Confidence:** high; medium on the PyTorch 2.6 default and the CVE detail.

---

### 10. Landscape, late 2026 (dated; check again at publication)

**Language**
- Open-weight leaders are sparse MoE transformers with very low active ratios:
  - DeepSeek-V4-Pro 1.6T/49B and Flash 284B/13B (April 2026);
  - Qwen3.5-397B-A17B (February 2026);
  - Gemma 4 26B A4B, alongside a 31B dense model (April 2026);
  - gpt-oss-120b (2025);
  - Kimi K3 at 2.8T (July 2026; secondary sources).
- The active frontier of design is attention cost at 1M context:
  - linear-attention hybrids at about 3:1 (Qwen3-Next and Qwen3.5 with Gated DeltaNet; Kimi Linear and K3 with KDA);
  - Mamba-2 hybrids (Nemotron-H, Nemotron 3);
  - compressed or sparse attention (DeepSeek DSA in V3.2, CSA/HCA in V4);
  - local:global sliding windows (Gemma).
- Native low-precision weights (FP8, MXFP4, FP4 experts) are shipping as the release format.
- Text diffusion is a speed niche with open weights (Mercury, Gemini Diffusion, DiffusionGemma). Google says it is lower quality and best at low concurrency.
- **Uncertain:** closed frontier models (OpenAI GPT-5.x, Google Gemini 3, Anthropic Claude) do not disclose architecture. Do not assert MoE or anything else for them.
- **Uncertain:** November 2026 releases reported by aggregators (Tencent "Hy4" 770B/49B, Thinking Machines "Inkling 2 Small", Ant "Ling-3.2-air" hybrid-linear) were not verified against lab sources.

**Image**
- Latent rectified-flow or flow-matching transformers (MMDiT, or double- then single-stream blocks), now with LLM/VLM text encoders: FLUX.2 (32B, Mistral 24B VLM encoder) and Qwen-Image (20B MMDiT with Qwen2.5-VL).
- Natively multimodal LMs also generate images: OpenAI 4o image generation, per OpenAI's illustration an AR prior with a diffusion decoder. Google's image models do not document their architecture.
- Few-step distillation (guidance distillation, ADD/LADD) is standard for fast variants.

**Video**
- Latent diffusion transformers over spacetime patches with 3D causal VAEs: Sora report 2024; Wan 2.1 (1.3B/14B); HunyuanVideo 1.5 (8.3B DiT, 3D causal VAE with 16× spatial and 4× temporal compression).
- Wan2.2 introduces MoE over timesteps: a high-noise and a low-noise 14B expert switched by SNR, 27B total with 14B active per step.
- Veo 3 / 3.1 and Sora 2 have no published architecture.

**3D**
- Structured 3D latents with rectified-flow transformers: TRELLIS (Microsoft, 2024; up to 2B parameters) and TRELLIS.2 (2025, O-Voxel representation).
- Two-stage shape DiT followed by PBR texture synthesis: Hunyuan3D 2.0 / 2.1 / 2.5.
- No 2026 primary 3D report was found. Mark this as the least settled modality.

**Emerging aims**
- Constant- or sub-linear-memory long context (hybrids, compressed attention).
- Higher sparsity (more, smaller experts; shared experts).
- Faster decoding (MTP, speculative drafting, diffusion LMs).
- Unified any-to-any models (Transfusion, Janus-Pro, 4o).
- Lower-precision training and serving (FP8 to FP4).

**Sources:** the reports cited in items 1–4, plus:
- Team Wan, "Wan: Open and Advanced Large-Scale Video Generative Models", 2025. https://arxiv.org/abs/2503.20314 ; Wan2.2 model card: https://huggingface.co/Wan-AI/Wan2.2-T2V-A14B
- Wu et al., "HunyuanVideo 1.5 Technical Report", 2025. https://arxiv.org/abs/2511.18870
- OpenAI, "Video generation models as world simulators", 2024. https://openai.com/research/video-generation-models-as-world-simulators
- Xiang et al., "Structured 3D Latents for Scalable and Versatile 3D Generation" (TRELLIS), 2024. https://arxiv.org/abs/2412.01506 ; TRELLIS.2: https://microsoft.github.io/TRELLIS.2
- Zhao et al., "Hunyuan3D 2.0", 2025. https://arxiv.org/abs/2501.12202 ; "Hunyuan3D 2.1", 2025. https://arxiv.org/abs/2506.15442 ; "Hunyuan3D 2.5", 2025. https://arxiv.org/abs/2506.16504
- Sauer et al., "Adversarial Diffusion Distillation", 2023. https://arxiv.org/abs/2311.17042 ; Song et al., "Consistency Models", 2023. https://arxiv.org/abs/2303.01469

**Confidence:** high for named open releases with reports; low for closed models and for the late-2026 aggregator items.

---

### Missing from the slice (recommended additions)

1. **KV cache reads in the decode formula, and long-context cost generally.** Bandwidth-bound speed falls as context grows. Sources: Pope et al.; the NVIDIA blog.
2. **Prefill speed as a hardware criterion** (time to first token for long prompts and agents). Source: Apple M5 MLX post.
3. **MoE under batching: expert parallelism, and why reads approach total parameters.** Source: DeepSeek-V3 §3.4.
4. **Native low-precision releases** (MXFP4 in gpt-oss, FP4 experts in DeepSeek-V4, FP8 in Nemotron). "The original" may already be quantised. Sources: gpt-oss model card; HF DeepSeek-V4 blog.
5. **Measuring quantisation by KL divergence and flips, not just accuracy.** Sources: Dutta et al. 2024; llama.cpp perplexity README.
6. **KV-cache quantisation and its long-context harm.** Sources: KIVI; Li et al. 2024.
7. **Diffusion-model inference cost** = steps × model cost, with step distillation (ADD/LADD, consistency models, guidance distillation) as the main lever, and the large text encoders (24B VLM in FLUX.2) adding memory. Sources: ADD; FLUX.1 Kontext; FLUX.2 blog.
8. **Serving-engine mechanics:** chunked prefill (SARATHI), prefill/decode disaggregation (DistServe), FlashAttention, RadixAttention.
9. **Multi-token prediction heads** (DeepSeek-V3, Qwen3-Next) as built-in speculative drafters.
10. **Pruning plus distillation** (Minitron, MiniPuzzle) as the other way small models are made.
11. **Reading a model description:** chat templates live in tokenizer config and GGUF metadata, and a wrong template silently degrades output. HF docs: https://huggingface.co/docs/transformers/chat_templating. Also the `base_model` lineage in HF metadata.
12. **Licence drift:** Gemma moved to Apache 2.0 with Gemma 4; OpenRAIL-style restrictions must pass downstream; OSAID requires data information, not data.
13. **Supply-chain caveats beyond pickle:** the `weights_only` bypass (CVE-2025-32434, verify), and `trust_remote_code` in Transformers executing repository Python (not checked here; verify in HF docs before citing).

## Research 3: adapting models, interpretability, image generation

Checked 12 December 2026 against arXiv abstract pages, paper PDFs (text extracted and searched), official library documentation and trainer repositories. "Verified" means the claim was read in the source this session. Venues are given only where the arXiv page or the PDF states them.

---

### 1. LoRA, QLoRA, DoRA, textual inversion, DreamBooth, LoRA on diffusion models

**Claim as checked**
- LoRA freezes W0 and learns ΔW = BA with B ∈ R^{d×r}, A ∈ R^{r×k}, r ≪ min(d,k). A has a Gaussian initialisation and B starts at zero, so ΔW = 0 at the start. Output: h = W0x + (α/r)·BAx. The paper says that with Adam, "tuning α is roughly the same as tuning the learning rate". The authors set α to the first r they tried and did not tune it; the scaling exists so that hyperparameters need less retuning when r changes. Verified in the PDF, §4.1.
- Which layers: the original paper adapted **only attention weights** (mostly Wq and Wv) and froze the MLPs "for simplicity". It found that r = 1–4 sufficed on GPT-3 for Wq+Wv. **Expert caveat: that choice is now outdated.** QLoRA found that "LoRA on all linear transformer block[s]" is needed to match 16-bit full fine-tuning, and that with all layers adapted r barely mattered. Thinking Machines (2025) found attention-only LoRA underperforms even at matched parameter count, and the PEFT library offers `target_modules="all-linear"`.
- Why adapters are small and composable: only A and B are stored. W = W0 + BA can be merged in for zero added latency, or subtracted to swap tasks (paper §4.1). Strength is a scalar on BA. Diffusers exposes this as `set_adapters(name, adapter_weights=…)` (0 = base model, 1 = full LoRA), with per-block dictionaries, per-step scale scheduling, `fuse_lora(lora_scale=…)`, hotswapping and multi-adapter combination. **Correction on "stacked":** adapters can be applied together because their deltas add. They are not independent, though, and combining a subject LoRA with a style LoRA "often compromise[s] either subject fidelity or style fidelity" (ZipLoRA). Diffusers also warns that `set_adapters` scales only attention weights; ResNet and sampler components stay at 1.0.
- QLoRA: frozen 4-bit NF4 base model, double quantisation and paged optimisers; a 65B model can be fine-tuned on one 48 GB GPU. Its appendix configuration was r = 64, α = 16, LoRA on all linear layers.
- DoRA: splits each weight into magnitude and direction, trains the magnitude directly and applies LoRA to the direction. ICML 2024 oral. PEFT: `use_dora=True`. It has more overhead than LoRA, so PEFT recommends merging before inference.
- Textual inversion: learns a new token embedding in the frozen text encoder from 3–5 images. The model weights do not change, so it is the smallest kind of adapter, but it can only reach what the model can already draw.
- DreamBooth: fine-tunes the whole model on 3–5 images bound to a rare identifier. **Correction on prior preservation:** in the paper, the "regularisation images" are generated by the **frozen model itself** from "a [class noun]" prompts (an "autogenous" loss), about 1,000 samples, λ = 1, about 1,000 iterations. They are not curated real photos. The purpose is to counter **language drift** (the class word collapsing onto the subject) and loss of diversity. Community trainers often use real class photos instead; that is a variant and should not be attributed to the paper.
- LoRA on diffusion models: the diffusers training script inserts LoRA into the attention projections `to_q`, `to_k`, `to_v` and `to_out.0` with `lora_alpha = rank`. It can also train text-encoder LoRA for SDXL. Its LR default of 1e-4 is noted as "higher than full fine-tuning". On DiT models (FLUX, SD3), LoRA targets `pipeline.transformer` instead of the UNet.

**Sources**
- Hu, Shen, Wallis, Allen-Zhu, Li, Wang, Wang, Chen. LoRA: Low-Rank Adaptation of Large Language Models. 2021 (ICLR 2022). https://arxiv.org/abs/2106.09685
- Dettmers, Pagnoni, Holtzman, Zettlemoyer. QLoRA: Efficient Finetuning of Quantized LLMs. 2023. https://arxiv.org/abs/2305.14314
- Liu, Wang, Yin, Molchanov, Wang, Cheng, Chen. DoRA: Weight-Decomposed Low-Rank Adaptation. 2024, ICML 2024. https://arxiv.org/abs/2402.09353
- Gal, Alaluf, Atzmon, Patashnik, Bermano, Chechik, Cohen-Or. An Image is Worth One Word (Textual Inversion). 2022. https://arxiv.org/abs/2208.01618
- Ruiz, Li, Jampani, Pritch, Rubinstein, Aberman. DreamBooth. 2022, CVPR 2023. https://arxiv.org/abs/2208.12242 (§3.3 for the prior-preservation loss)
- Hugging Face diffusers, LoRA training guide. https://huggingface.co/docs/diffusers/main/en/training/lora
- Hugging Face diffusers, LoRA inference (weights, merging, fusing, hotswapping). https://huggingface.co/docs/diffusers/main/en/tutorials/using_peft_for_inference
- Hugging Face PEFT, LoraConfig reference (`lora_alpha`, `use_rslora`, `use_dora`, `target_modules`). https://huggingface.co/docs/peft/main/en/package_reference/lora
- Shah, Ruiz, Cole, Lu, Lazebnik, Li, Jampani. ZipLoRA: Any Subject in Any Style by Effectively Merging LoRAs. 2023. https://arxiv.org/abs/2311.13600

**Confidence:** high.

---

### 2. Training a LoRA with existing software

**Claim as checked.** The steps are confirmed by trainer documentation: dataset → captions → buckets → settings → periodic checkpoints and samples. Setting by setting:

- **Dataset and captions.** ai-toolkit and kohya both use an image file plus a matching `.txt` caption. ai-toolkit supports a `[trigger]` placeholder. kohya has `class_tokens` as a fallback when an image has no caption file, and its tagger is the WD14 tagger.
- **Resolution buckets.** Images are grouped by aspect ratio rather than cropped.
  - kohya: `enable_bucket`, `min_bucket_reso` / `max_bucket_reso`, `bucket_reso_steps` (example 64), `bucket_no_upscale`.
  - ai-toolkit: "Images are never upscaled but they are downscaled and placed in buckets". Its FLUX example trains at `[512, 768, 1024]`.
- **Rank (network_dim).** The inner dimension r. kohya says "Values between 4 and 128 are commonly used". Higher rank means more capacity, a bigger file and faster overfitting (OneTrainer). **OneTrainer's wiki wrongly calls rank the "number of layers"; do not repeat that.**
- **Alpha.** The effective scale is alpha/rank, and it multiplies the effective update size, so it behaves like a learning-rate multiplier. Defaults and advice differ between tools:
  - kohya defaults to 1 and suggests about half of dim.
  - OneTrainer defaults to 1 and "strongly recommend[s] leaving it at 1".
  - ai-toolkit's FLUX example uses alpha = rank = 16.
  - diffusers sets alpha = rank.
  - The disagreement is itself the lesson: change rank and alpha together, and re-tune the learning rate if you change either. rsLoRA (alpha/√r) is the principled fix and is available in PEFT.
- **Learning rate.**
  - kohya: 1e-4 to 1e-3 with alpha = 1, and a lower text-encoder LR (example 1e-5).
  - ai-toolkit FLUX example: 1e-4.
  - diffusers: 1e-4.
  - For language models, LoRA's best LR is about 10× the full fine-tuning LR (Thinking Machines).
- **Steps, epochs and repeats.** kohya: `num_repeats` per subset; one epoch = repeats × number of training images. If `max_train_epochs` is set, `max_train_steps` is ignored. ai-toolkit example: `steps: 2000`, with the comment "500–4000 is a good range" (that is folklore and depends on the model).
- **Batch size.** Not well documented in the trainers. For LLMs, LoRA pays a larger loss penalty than full fine-tuning at large batch sizes, and more rank does not fix it (Thinking Machines). Image-side batch advice is folklore.
- **Regularisation images.** kohya: subsets with `is_reg`. Only repeats × training-image count of them are used per epoch, a few hundred is "ideal", and their repeats are usually 1 (Chinese train README). They exist to stop the class word drifting toward the subject (the DreamBooth rationale). Whether they help a LoRA is contested practice, not settled.
- **Network dropout.** kohya `network_dropout` "Can be effective in suppressing overfitting"; default is none. OneTrainer cites 0.1–0.5 from an external guide and says to cut it to about 1/10 with DoRA.
- **Caption dropout.**
  - kohya: `caption_dropout_rate`, `caption_dropout_every_n_epochs`, `caption_tag_dropout_rate`, `shuffle_caption`, `keep_tokens` (listed in the config docs but barely defined). These augmentations are disabled when text-encoder outputs are cached.
  - ai-toolkit: `caption_dropout_rate: 0.05`.
  - Purpose: some training on the empty caption, so the concept is partly learned unconditionally and the model is trained for the CFG unconditional branch. This rationale is folklore, inferred from CFG training (Ho & Salimans train with p_uncond); no trainer documentation states it.
- **Saving checkpoints.** kohya: `save_every_n_epochs` / `save_every_n_steps`; without them only the final model is saved. ai-toolkit: `save_every: 250`, `max_step_saves_to_keep: 4`.
- **Sampling during training.**
  - kohya: `--sample_prompts`, `--sample_every_n_steps/epochs` and `--sample_at_first` (a baseline before training). Per-prompt flags: `--n` (negative), `--w`/`--h`, `--d` (seed), `--l` (CFG), `--s` (steps). `--n` is ignored when CFG = 1.
  - ai-toolkit: `sample_every`, `seed: 42`, `walk_seed: true`, `guidance_scale`, `sample_steps`. **`walk_seed: true` changes the seed per prompt; keep it constant across checkpoints for comparison.**
- **Validation loss.** kohya now supports `validation_split` with a fixed validation seed and fixed timesteps, so that fluctuations reflect the weights. This is the only objective overfitting signal the trainers offer. Diffusion training loss is noisy and a poor guide.
- **Comparing checkpoints.** Use a fixed seed, sampler, steps, CFG and prompt set, and render each prompt × each saved checkpoint as a grid. Include prompts **without** the trigger, to detect bleed into the base class. The diffusers docs advise a CPU `Generator` for repeatability.
- **Under- and overfitting signs.** No trainer documentation lists them. These are practitioner folklore, consistent with the DreamBooth paper's language-drift and diversity findings:
  - Underfitting: the trigger has weak or no effect, and identity is not recognisable.
  - Overfitting:
    - training images are reproduced (pose, background, lighting);
    - prompts are ignored;
    - the concept bleeds into prompts without the trigger;
    - colours saturate or burn, and artefacts appear;
    - the LoRA only works at strength well below 1.

**Sources**
- kohya-ss sd-scripts: train_network.md https://github.com/kohya-ss/sd-scripts/blob/main/docs/train_network.md
- kohya-ss sd-scripts: train_network_advanced.md (network_dropout, sample prompt flags, scale_weight_norms) https://github.com/kohya-ss/sd-scripts/blob/main/docs/train_network_advanced.md
- kohya-ss sd-scripts: config_README-en.md (datasets, buckets, repeats, is_reg, caption dropout) https://github.com/kohya-ss/sd-scripts/blob/main/docs/config_README-en.md
- kohya-ss sd-scripts: validation.md https://github.com/kohya-ss/sd-scripts/blob/main/docs/validation.md
- kohya-ss sd-scripts: train_README-zh.md (regularisation-image arithmetic, sampler options) https://github.com/kohya-ss/sd-scripts/blob/main/docs/train_README-zh.md
- Ostris, ai-toolkit README https://github.com/ostris/ai-toolkit and FLUX example config https://raw.githubusercontent.com/ostris/ai-toolkit/main/config/examples/train_lora_flux_24gb.yaml
- OneTrainer wiki, LoRA page https://github.com/Nerogar/OneTrainer/wiki/LoRA (other pages: Concepts, Sampling, Backup and Save, Prior Prediction, How Validation works)
- diffusers, Reproducibility https://huggingface.co/docs/diffusers/main/en/using-diffusers/reusing_seeds
- Kalajdzievski. A Rank Stabilization Scaling Factor for Fine-Tuning with LoRA (rsLoRA). 2023. https://arxiv.org/abs/2312.03732
- Yeh et al. Navigating Text-To-Image Customization: From LyCORIS Fine-Tuning to Model Evaluation. 2023, ICLR 2024. https://arxiv.org/abs/2309.14859 (the closest thing to a systematic study of image-LoRA hyperparameters; also the source of the LoHa/LoKr variants that kohya supports)
- Schulman et al. (Thinking Machines). LoRA Without Regret. 29 September 2025. https://thinkingmachines.ai/blog/lora/

**Confidence:** high for what each setting does; low for "good values", which are folklore and model-specific.

---

### 3. Fine-tuning language models

**Claim as checked**
- **Fine-tuning reliably changes format, style and task behaviour.** Supported by:
  - LIMA: "almost all knowledge in large language models is learned during pretraining"; 1,000 curated examples taught the output style.
  - Google Vertex documentation: use cases are consistent format, shorter prompts and hard-to-describe tasks.
  - OpenAI documentation: start with evals and prompting; benefits of fine-tuning are more examples than fit in context, shorter prompts and a cheaper model.
- **Adding facts is weak and risky.** Gekhman et al. (EMNLP 2024):
  - new-knowledge examples are learned "significantly slower";
  - once learned, they "linearly increase the model's tendency to hallucinate";
  - mitigations are **early stopping** on a dev set and **filtering out unknown examples**.
  
  Ovadia et al. (2023): RAG "consistently outperforms" unsupervised fine-tuning for both seen and new knowledge, and many paraphrases of each fact help somewhat. Ovadia is an arXiv preprint (no venue shown).
- **Forgetting.**
  - Luo et al.: catastrophic forgetting is "generally observed" at 1–7B parameters and grows with scale in that range. Preprint.
  - Biderman et al. (TMLR 2024): LoRA "learns less and forgets less" than full fine-tuning, and full fine-tuning learns 10–100× higher-rank perturbations.
  - Shuttleworth et al.: LoRA introduces "intruder dimensions", which concentrate forgetting and accumulate across sequential fine-tunes.
- **Fine-tuning can erode safety and generalise oddly.**
  - Qi et al. 2023: 10 adversarial examples for under $0.20 jailbroke GPT-3.5 Turbo; benign data also degrades safety.
  - Betley et al. 2025 (emergent misalignment): narrow fine-tuning on insecure code produced broad misalignment. ICML 2025; extended version in Nature.
- **DPO** (Rafailov et al., 2023): turns RLHF into a classification loss on preference pairs, with no separate reward model or RL loop.
- **Hugging Face TRL** (v1.20 docs):
  - stable trainers: SFTTrainer, DPOTrainer, KTOTrainer, RewardTrainer, GRPOTrainer, AsyncGRPOTrainer, RLOOTrainer, DistillationTrainer;
  - experimental: ORPO, CPO, Online DPO, GKD and others.
- **Provider fine-tuning: material correction.** OpenAI is **ending self-serve fine-tuning on 15 December 2026**, three days from today:
  - timeline: 7 May 2026, organisations that never fine-tuned are blocked; 2 July 2026, organisations with no fine-tuned inference in 60 days are blocked; 15 December 2026, `/v1/fine_tuning` endpoints and the dashboard tab close;
  - existing fine-tuned models serve until their base model shuts down;
  - the current guide lists SFT and DPO on gpt-4.1 / gpt-4.1-mini and vision fine-tuning on gpt-4o-2024-08-06;
  - the article must not present OpenAI fine-tuning as available. Vertex AI (Gemini supervised tuning) remains documented. Recheck other providers before writing.

**Sources**
- Gekhman, Yona, Aharoni, Eyal, Feder, Reichart, Herzig. Does Fine-Tuning LLMs on New Knowledge Encourage Hallucinations? 2024, EMNLP 2024. https://arxiv.org/abs/2405.05904
- Ovadia, Brief, Mishaeli, Elisha. Fine-Tuning or Retrieval? Comparing Knowledge Injection in LLMs. 2023. https://arxiv.org/abs/2312.05934
- Zhou et al. LIMA: Less Is More for Alignment. 2023. https://arxiv.org/abs/2305.11206
- Luo, Yang, Meng, Li, Zhou, Zhang. An Empirical Study of Catastrophic Forgetting in LLMs During Continual Fine-tuning. 2023. https://arxiv.org/abs/2308.08747
- Biderman et al. LoRA Learns Less and Forgets Less. 2024, TMLR. https://arxiv.org/abs/2405.09673
- Shuttleworth, Andreas, Torralba, Sharma. LoRA vs Full Fine-tuning: An Illusion of Equivalence. 2024. https://arxiv.org/abs/2410.21228
- Qi et al. Fine-tuning Aligned Language Models Compromises Safety, Even When Users Do Not Intend To! 2023. https://arxiv.org/abs/2310.03693
- Betley et al. Emergent Misalignment. 2025. https://arxiv.org/abs/2502.17424
- Rafailov, Sharma, Mitchell, Ermon, Manning, Finn. Direct Preference Optimization. 2023. https://arxiv.org/abs/2305.18290
- Hugging Face TRL docs. https://huggingface.co/docs/trl/index
- OpenAI model optimisation guide. https://developers.openai.com/api/docs/guides/model-optimization
- OpenAI deprecations, "Update to OpenAI's self-serve fine-tuning". https://developers.openai.com/api/docs/deprecations
- Google Cloud, About supervised fine-tuning for Gemini models. https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini-supervised-tuning
- Schulman et al., LoRA Without Regret (as in §2). LoRA matches full fine-tuning on small and medium SFT datasets, and in RL even at rank 1.

**Confidence:** high. The provider landscape is volatile, so recheck it at writing time.

---

### 4. Model merging

**Claim as checked**
- **Model soups** (ICML 2022): averaging weights of models fine-tuned from the same pretrained model with different hyperparameters improves accuracy and robustness at no inference cost. The condition is that the models "lie in a single low error basin", which in practice means a shared pretrained initialisation.
- **Task arithmetic** (ICLR 2023): a task vector is θ_ft − θ_pre.
  - Adding task vectors combines skills.
  - Negating one removes a skill (forgetting), with little change on control tasks.
  - Analogies ("A is to B as C is to D") work.
- **TIES-Merging** (NeurIPS 2023): **trim** small deltas, **elect sign** per parameter, then **merge** only the deltas that agree with the elected sign. This reduces interference.
- **DARE** (ICML 2024): randomly drop a fraction p of delta parameters and rescale the rest by 1/(1−p); used before merging. The paper reports SFT deltas are tiny (about 0.002) and redundant, so 90–99% can be dropped. The implied caveat is that this relies on small deltas.
- **mergekit** (Goddard et al., Arcee, 2024): the open-source toolkit used for community LLM merges.
- **PEFT and diffusers:** `add_weighted_adapter` offers `combination_type` options including TIES and DARE for LoRAs (ranks must match).
- **Image community.** The AUTOMATIC1111 checkpoint merger (verified in source, `modules/extras.py`) offers:
  - weighted sum, (1−α)·A + α·B: a two-model soup;
  - add difference, A + α·(B − C): task arithmetic, used to graft a fine-tune's delta (for example an inpainting conversion) onto another checkpoint.
  - Both require models from the same base architecture.

**Sources**
- Wortsman et al. Model soups. 2022, ICML 2022. https://arxiv.org/abs/2203.05482
- Ilharco, Ribeiro, Wortsman, Gururangan, Schmidt, Hajishirzi, Farhadi. Editing Models with Task Arithmetic. 2022, ICLR 2023. https://arxiv.org/abs/2212.04089
- Yadav, Tam, Choshen, Raffel, Bansal. TIES-Merging. 2023, NeurIPS 2023. https://arxiv.org/abs/2306.01708
- Yu, Yu, Yu, Huang, Li. Language Models are Super Mario (DARE). 2023, ICML 2024. https://arxiv.org/abs/2311.03099
- Goddard et al. Arcee's MergeKit. 2024. https://arxiv.org/abs/2403.13257 ; https://github.com/arcee-ai/mergekit
- AUTOMATIC1111 stable-diffusion-webui, `modules/extras.py` (merger formulas). https://github.com/AUTOMATIC1111/stable-diffusion-webui/blob/master/modules/extras.py
- PEFT model merging guide. https://huggingface.co/docs/peft/developer_guides/model_merging

**Confidence:** high. **Missing:** merging works only between models sharing a base, and merged models need the same evaluation as any new model (leaderboard-chasing merges are a known contamination risk).

---

### 5. Interpretability for practitioners

**Claim as checked**
- **Ablation:** remove or zero a component and measure the change. It comes from neuroscience; Meyes et al. 2019 brought it to ANNs.
  - Causal intervention and activation patching are the refined forms. Patch activations from a clean run into a corrupted run, or the reverse; Heimersheim & Nanda 2024 cover how to choose metrics and the pitfalls.
  - ROME's causal tracing localised factual recall to mid-layer MLPs (NeurIPS 2022).
  - **Caution:** Hase et al. (NeurIPS 2023) showed that the localisation does **not** predict which layer is best to edit.
- **Probing classifiers:** Belinkov's survey (Computational Linguistics squib) covers promises and methodological shortcomings. A probe shows information is decodable, not that the model uses it.
- **Activation steering:**
  - ActAdd (Turner et al. 2023): difference of activations on a contrast prompt pair, added to the residual stream; no optimisation needed.
  - RepE (Zou et al. 2023): population-level reading and control of concepts such as honesty.
  - **Practitioner caveat:** AxBench (Wu et al., ICML 2025) found **prompting beats all steering methods, and SAEs lag simple baselines**. A May 2026 rebuttal argues SAEs come close with supervised feature selection.
- **Refusal direction** (Arditi et al., NeurIPS 2024): a single difference-in-means direction across 13 open chat models up to 72B. Ablating it stops refusals; adding it causes refusals. Section 4 turns this into **weight orthogonalisation**, a white-box jailbreak.
- **"Abliteration":** Labonne's Hugging Face blog (13 June 2024) popularised the term. He reports "a performance drop … across all benchmarks" and healed the model with DPO. Present it as evidence that safety tuning is shallow, and as a risk of open weights, not as a recipe.
- **SAEs and features.**
  - Towards Monosemanticity (Bricken et al., Oct 2023): one-layer transformer, 512-neuron MLP; dictionaries from 512 to 131,072 features; main run of 4,096 features; features more interpretable than neurons.
  - Scaling Monosemanticity (Templeton et al., 21 May 2024): Claude 3 Sonnet middle-layer residual stream; SAEs of about 1M, 4M and 34M features; Golden Gate Bridge feature steering. The authors say the feature set is "incomplete" and lacks faithfulness evaluation.
  - **Weaker than the slice implies:** Google DeepMind's interpretability team (26 March 2025) found SAE probes underperform dense linear probes out of distribution and is "deprioritising fundamental SAE research".
- **Superposition** (Elhage et al., Sept 2022): networks represent more sparse features than they have dimensions by using non-orthogonal directions. This explains polysemantic neurons. Toy ReLU models show phase changes depending on sparsity.
- **Circuit tracing and attribution graphs** (Anthropic, 27 March 2025):
  - Methods paper (Ameisen et al.): cross-layer transcoder → replacement model → attribution graphs, checked by interventions. Attention patterns are held fixed (unexplained), and error nodes hold the unexplained remainder.
  - Biology paper (Lindsey et al., Claude 3.5 Haiku): "satisfying insight for about a quarter of the prompts we've tried".
  - Open-sourced 29 May 2025: a library plus a Neuronpedia front end, supporting Gemma-2-2B and Llama-3.2-1B.
- **Why it is hard:**
  - superposition (no privileged basis);
  - features are incomplete and unfaithful ("dark matter", error nodes);
  - attention mechanisms go unexplained;
  - localisation ≠ control (Hase);
  - probes show correlation, not use;
  - methods lose to simple baselines on downstream tasks (AxBench, GDM);
  - large compute cost;
  - results are per-prompt and do not generalise.
  
  Sharkey et al. (2025) survey the open problems.

**Sources**
- Meyes, Lu, de Puiseau, Meisen. Ablation Studies in Artificial Neural Networks. 2019. https://arxiv.org/abs/1901.08644
- Heimersheim, Nanda. How to use and interpret activation patching. 2024. https://arxiv.org/abs/2404.15255
- Meng, Bau, Andonian, Belinkov. Locating and Editing Factual Associations in GPT. 2022, NeurIPS 2022. https://arxiv.org/abs/2202.05262
- Hase, Bansal, Kim, Ghandeharioun. Does Localization Inform Editing? 2023, NeurIPS 2023. https://arxiv.org/abs/2301.04213
- Belinkov. Probing Classifiers: Promises, Shortcomings, and Advances. 2021 (Computational Linguistics 2022). https://arxiv.org/abs/2102.12452
- Turner et al. Steering Language Models With Activation Engineering. 2023. https://arxiv.org/abs/2308.10248
- Zou et al. Representation Engineering. 2023. https://arxiv.org/abs/2310.01405
- Wu et al. AxBench: Steering LLMs? Even Simple Baselines Outperform Sparse Autoencoders. 2025, ICML 2025. https://arxiv.org/abs/2501.17148
- Arditi, Obeso, Syed, Paleka, Panickssery, Gurnee, Nanda. Refusal in Language Models Is Mediated by a Single Direction. 2024, NeurIPS 2024. https://arxiv.org/abs/2406.11717
- Labonne. Uncensor any LLM with abliteration. 2024. https://huggingface.co/blog/mlabonne/abliteration
- Bricken et al. Towards Monosemanticity. Anthropic, 2023. https://transformer-circuits.pub/2023/monosemantic-features/index.html
- Templeton et al. Scaling Monosemanticity. Anthropic, 2024. https://transformer-circuits.pub/2024/scaling-monosemanticity/index.html
- Elhage et al. Toy Models of Superposition. 2022. https://transformer-circuits.pub/2022/toy_model/index.html ; https://arxiv.org/abs/2209.10652
- Ameisen et al. Circuit Tracing: Revealing Computational Graphs in Language Models. 2025. https://transformer-circuits.pub/2025/attribution-graphs/methods.html
- Lindsey et al. On the Biology of a Large Language Model. 2025. https://transformer-circuits.pub/2025/attribution-graphs/biology.html
- Anthropic, Open-sourcing circuit tracing tools. 2025. https://www.anthropic.com/research/open-source-circuit-tracing
- Smith, Rajamanoharan, Conmy, McDougall, Lieberum, Kramár, Shah, Nanda. Negative Results for SAEs On Downstream Tasks and Deprioritising SAE Research. 2025. https://www.lesswrong.com/posts/4uXCAJNuPKtKBsi28/negative-results-for-saes-on-downstream-tasks
- Lieberum et al. Gemma Scope: open SAEs on Gemma 2. 2024. https://arxiv.org/abs/2408.05147
- Sharkey et al. Open Problems in Mechanistic Interpretability. 2025. https://arxiv.org/abs/2501.16496

**Confidence:** high for the facts; medium for any claim about the "state of the field", which moves fast.

---

### 6. Image generation pipeline and guidance

**Claim as checked**
- **Pipeline** (diffusers "Understanding pipelines, models and schedulers"):
  - tokenizer + text encoder → embeddings;
  - random latent at H/8 × W/8 from a seeded generator;
  - loop over the scheduler's timesteps: the denoiser (UNet, or a transformer in DiT models) predicts noise or velocity, and `scheduler.step` computes the next latent;
  - VAE decode (SD1.x scaling factor 0.18215) to pixels.
  
  The scheduler or sampler is separate from the trained model and can be swapped.
- **CFG** (Ho & Salimans 2022): one network is trained conditional and unconditional by dropping the condition with probability p_uncond (0.1–0.2). Sampling uses ε̃ = (1+w)·ε(z,c) − w·ε(z). This trades diversity for fidelity, the same trade-off as classifier guidance. Verified in the PDF.
  - **Convention trap:** diffusers' `guidance_scale` is the Imagen-paper w, so it equals Ho & Salimans' (1+w). The code is `uncond + s·(cond − uncond)`: s = 1 means no guidance, and guidance is "enabled when guidance_scale > 1".
  - CFG costs two forward passes per step.
  - High scales cause oversaturation and overexposure. Lin et al. (2023) propose `guidance_rescale` and zero-terminal-SNR schedules.
- **Negative prompts:** the authoritative source is the AUTOMATIC1111 wiki: "using the negative prompt for unconditional conditioning in the sampling process instead of an empty string". Diffusers implements the same thing (`negative_prompt_embeds` replace the empty-string unconditional embeddings), and negative prompts are ignored when guidance is off. Ban et al. (2024) find a delayed effect: negatives act only after the positive prompt has rendered the content, and they remove content by cancelling it out. There is no single canonical paper introducing negative prompts. They are a community technique (A1111, 2022).
- **Guidance-distilled models:**
  - FLUX.1 [dev] is a "12 billion parameter rectified flow transformer" trained with "guidance distillation". Its `guidance_scale` is an **embedded** input to the model, which "approximates true classifier-free guidance"; it is not a second unconditional pass. So the default pipeline has **no negative prompt**. Diffusers adds `true_cfg_scale > 1` plus `negative_prompt` to restore real CFG at double cost.
  - FLUX.1 [schnell] is timestep-distilled: 4 steps, `guidance_scale = 0`, `max_sequence_length ≤ 256`.
  - SDXL-Turbo "does not make use of guidance_scale or negative_prompt".

**Sources**
- diffusers, Understanding pipelines, models and schedulers. https://huggingface.co/docs/diffusers/main/en/using-diffusers/write_own_pipeline
- diffusers, StableDiffusionPipeline API (guidance_scale, negative_prompt, guidance_rescale, clip_skip). https://huggingface.co/docs/diffusers/main/en/api/pipelines/stable_diffusion/text2img
- Rombach et al. High-Resolution Image Synthesis with Latent Diffusion Models. 2021. https://arxiv.org/abs/2112.10752
- Ho, Salimans. Classifier-Free Diffusion Guidance. 2022 (NeurIPS 2021 workshop version). https://arxiv.org/abs/2207.12598
- Saharia et al. Imagen. 2022. https://arxiv.org/abs/2205.11487 (guidance-scale convention; a bigger text encoder helps more than a bigger diffusion model)
- AUTOMATIC1111 wiki, Features (Negative prompt) https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/Features and https://github.com/AUTOMATIC1111/stable-diffusion-webui/wiki/Negative-prompt
- Ban, Wang, Zhou, Cheng, Gong, Hsieh. Understanding the Impact of Negative Prompts. 2024. https://arxiv.org/abs/2406.02965
- Lin, Liu, Li, Yang. Common Diffusion Noise Schedules and Sample Steps are Flawed. 2023. https://arxiv.org/abs/2305.08891
- diffusers, Flux pipeline docs. https://huggingface.co/docs/diffusers/main/en/api/pipelines/flux
- Black Forest Labs, FLUX.1 [dev] model card. https://huggingface.co/black-forest-labs/FLUX.1-dev

**Confidence:** high.

---

### 7. Text-encoder limits

**Claim as checked**
- **77-token limit:** confirmed. OpenAI CLIP `tokenize(context_length=77, truncate=False)` raises an error on overflow, and diffusers pads or truncates to `tokenizer.model_max_length`. A1111 works around it by encoding 75-token chunks separately and concatenating them, which is a heuristic.
  - **Stronger point:** Long-CLIP (ECCV 2024) reports CLIP's *effective* length is "even less than 20" tokens.
- **Negation:** NegBench (Alhamoud et al., CVPR 2025) finds VLMs "often performing at chance level" on negation; fine-tuning on synthetic negated captions helps.
- **Attribute binding, relations and word order:** the ARO benchmark (Yuksekgonul et al., ICLR 2023 oral) shows CLIP-style models behave like bags of words. The cause is that contrastive retrieval on similar data gives no incentive to learn composition.
- **Counting and composition in generators — correction:** the original T2I-CompBench (2023) covers attribute binding (colour, shape, texture), spatial and non-spatial relations, and complex prompts. **Numeracy was added in T2I-CompBench++** (journal version, revised March 2025). For counting, cite T2I-CompBench++ or **GenEval** (Ghosh et al. 2023: object co-occurrence, position, count, colour). GenEval found models "still lacking in complex capabilities such as spatial relations and attribute binding".
- **Missing qualification:** these CLIP limits apply most to SD1.x/2.x and SDXL (two CLIP encoders, 77 tokens). Newer models replaced or supplemented CLIP with large language-model encoders:
  - FLUX.1: CLIP-L plus T5-XXL, 512 tokens on dev.
  - Qwen-Image: Qwen2.5-VL.
  - FLUX.2: a Mistral-family VLM. Sources disagree on the exact version (Mistral Small 3.1 vs 3.2, 24B).
  
  Imagen showed that encoder scale drives alignment. So "write prompts as CLIP tag lists" is model-specific advice. The negation and counting failures are reduced but not eliminated in newer models (GenEval and T2I-CompBench++ still find failures); verify per model.

**Sources**
- Radford et al. CLIP. 2021. https://arxiv.org/abs/2103.00020 ; tokenizer source https://github.com/openai/CLIP/blob/main/clip/clip.py
- Zhang, Zhang, Dong, Zang, Wang. Long-CLIP. 2024, ECCV 2024. https://arxiv.org/abs/2403.15378
- Alhamoud, Alshammari, Tian, Li, Torr, Kim, Ghassemi. Vision-Language Models Do Not Understand Negation. 2025, CVPR 2025. https://arxiv.org/abs/2501.09425
- Yuksekgonul, Bianchi, Kalluri, Jurafsky, Zou. When and why vision-language models behave like bags-of-words. 2022, ICLR 2023. https://arxiv.org/abs/2210.01936
- Huang, Duan, Sun, Xie, Li, Liu. T2I-CompBench / T2I-CompBench++. 2023/2025. https://arxiv.org/abs/2307.06350
- Ghosh, Hajishirzi, Schmidt. GenEval. 2023. https://arxiv.org/abs/2310.11513
- Black Forest Labs, FLUX.2 announcement (25 November 2025). https://bfl.ai/blog/flux-2 ; Hugging Face, Welcome FLUX.2 https://huggingface.co/blog/flux-2

**Confidence:** high, except medium on the exact FLUX.2 text encoder.

---

### 8. Samplers, steps, seeds, few-step models

**Claim as checked**
- **DDIM** (ICLR 2021): non-Markovian process with the same training as DDPM; 10–50× faster sampling. With η = 0 it is deterministic, so the same initial noise gives the same image and the latent space can be interpolated. η is exposed in diffusers.
- **DPM-Solver** (NeurIPS 2022): a high-order ODE solver giving good samples in 10–20 function evaluations.
- **DPM-Solver++** (2022): designed for guided sampling, where earlier high-order solvers became unstable at large CFG; "15 to 20 steps". The multistep variant is A1111's "DPM++ 2M".
- **Karras et al. (EDM, NeurIPS 2022) — correction on attribution:**
  - The paper separates the design choices. It shows Heun's 2nd-order method beats Euler's at equal compute.
  - It introduces the σ schedule with ρ = 7 (the "Karras" schedule) and a stochastic sampler with S_churn.
  - It does **not** name "Euler a" or "ancestral" samplers. Those names come from Katherine Crowson's **k-diffusion** library (an implementation of Karras et al.), as adopted by A1111. "Ancestral" sampling originates in DDPM.
  - The diffusers scheduler overview gives the authoritative mapping between A1111/k-diffusion names and diffusers classes (for example "DPM++ 2M Karras" = `DPMSolverMultistepScheduler(use_karras_sigmas=True)`; "Euler a" = `EulerAncestralDiscreteScheduler`).
  - Ancestral and SDE samplers inject fresh noise at each step, so their images keep changing as steps increase rather than converging. The A1111 wiki notes ancestral samplers behave worse for seed resize and variations.
- **Seeds and reproducibility:**
  - The seed fixes the initial latent noise (plus per-step noise for stochastic samplers).
  - PyTorch: "Completely reproducible results are not guaranteed across PyTorch releases, individual commits, or different platforms … between CPU and GPU executions, even when using identical seeds."
  - Diffusers: use a CPU `Generator` for cross-machine repeatability, re-create the generator per call (its state is consumed), and use `enable_full_determinism()` for deterministic kernels (at a speed cost).
  - Same seed + same model + same sampler + same steps + same resolution + same software ≈ same image. Changing any one of these changes the image.
- **Few-step distillation:**
  - LCM (Luo et al. 2023): distilled from CFG-guided models; 2–4 steps; about 32 A100-hours for 768 px; LCM-LoRA exists.
  - ADD / SDXL-Turbo (Sauer et al. 2023): score distillation plus an adversarial loss; 1–4 steps. The SDXL-Turbo card says 512×512, `guidance_scale = 0.0`, no negative prompt.
  - FLUX.1 [schnell]: timestep-distilled, 4 steps.
  - Consequence: on distilled models, steps, CFG and negative prompts no longer behave as on the base model.

**Sources**
- Song, Meng, Ermon. Denoising Diffusion Implicit Models. 2020, ICLR 2021. https://arxiv.org/abs/2010.02502
- Lu, Zhou, Bao, Chen, Li, Zhu. DPM-Solver. 2022, NeurIPS 2022. https://arxiv.org/abs/2206.00927
- Lu et al. DPM-Solver++. 2022. https://arxiv.org/abs/2211.01095
- Karras, Aittala, Aila, Laine. Elucidating the Design Space of Diffusion-Based Generative Models. 2022, NeurIPS 2022. https://arxiv.org/abs/2206.00364
- Crowson, k-diffusion. https://github.com/crowsonkb/k-diffusion
- diffusers, Schedulers overview (A1111 mapping table). https://huggingface.co/docs/diffusers/main/en/api/schedulers/overview
- PyTorch, Reproducibility notes. https://docs.pytorch.org/docs/stable/notes/randomness.html
- diffusers, Reproducibility. https://huggingface.co/docs/diffusers/main/en/using-diffusers/reusing_seeds
- Luo, Tan, Huang, Li, Zhao. Latent Consistency Models. 2023. https://arxiv.org/abs/2310.04378
- Sauer, Lorenz, Blattmann, Rombach. Adversarial Diffusion Distillation. 2023. https://arxiv.org/abs/2311.17042 ; SDXL-Turbo card https://huggingface.co/stabilityai/sdxl-turbo

**Confidence:** high.

---

### 9. Editing

**Claim as checked**
- **SDEdit** (Meng et al. 2021, ICLR 2022): add noise to a guide image, then denoise with the diffusion prior. "When we add more Gaussian noise and run the SDE for longer, the synthesized images are more realistic but less faithful."
  - This is the basis of image-to-image. Diffusers' `strength` sets how far into the noise schedule to start: steps run = strength × num_inference_steps, and strength 1.0 "more or less" ignores the image.
  - It interacts with CFG. On Turbo models, num_inference_steps × strength must be ≥ 1.
- **Inpainting.** Diffusers: mask white = repaint, black = keep. Dedicated inpainting checkpoints blend better but "are more likely to change your unmasked area", because the whole image round-trips through the VAE. `apply_overlay` forces unmasked pixels back. Other parameters: `padding_mask_crop` (inpaint at a higher resolution then paste back), mask blur, and strength. Regular checkpoints can inpaint but leave seams. Outpainting is inpainting on an extended canvas; diffusers documents it separately.
- **InstructPix2Pix** (Brooks, Holynski, Efros 2022): training pairs generated with GPT-3 plus Stable Diffusion, then a conditional model edits in one pass. Two guidance scales: `guidance_scale` (text) and `image_guidance_scale` (default 1.5, ≥ 1, "push the generated image towards the initial image").
- **Newer editing models:**
  - FLUX.1 Kontext (BFL, June 2025): flow matching with sequence concatenation of context-image tokens; local and global edits, character and style reference, text editing; KontextBench (1,026 pairs); claims consistency over repeated edits.
  - Qwen-Image (August 2025): the input image goes both to Qwen2.5-VL (semantics) and to the VAE encoder (reconstruction), balancing semantic consistency against visual fidelity. Qwen-Image-Edit is built on it.
  - FLUX.2 (November 2025): up to 10 reference images.
- **Upscaling:**
  - Real-ESRGAN (2021) is **GAN-based, not diffusion**; trained on synthetic high-order degradations.
  - Diffusion upscalers: SD ×4 upscaler and the ×2 latent upscaler (diffusers), and SUPIR (CVPR 2024, text-guided restoration with "negative-quality prompts" and restoration-guided sampling against fidelity loss).
  - **Expert point:** generative upscalers *invent* detail, so they are unsuitable where fidelity matters (evidence, documents, medical images).

**Sources**
- Meng, He, Song, Song, Wu, Zhu, Ermon. SDEdit. 2021. https://arxiv.org/abs/2108.01073
- diffusers, Image-to-image guide. https://huggingface.co/docs/diffusers/main/en/using-diffusers/img2img
- diffusers, Inpainting guide. https://huggingface.co/docs/diffusers/main/en/using-diffusers/inpaint
- Brooks, Holynski, Efros. InstructPix2Pix. 2022. https://arxiv.org/abs/2211.09800 ; diffusers API https://huggingface.co/docs/diffusers/main/en/api/pipelines/pix2pix
- Black Forest Labs et al. FLUX.1 Kontext: Flow Matching for In-Context Image Generation and Editing in Latent Space. 2025. https://arxiv.org/abs/2506.15742
- Wu et al. Qwen-Image Technical Report. 2025. https://arxiv.org/abs/2508.02324
- Wang, Xie, Dong, Shan. Real-ESRGAN. 2021. https://arxiv.org/abs/2107.10833
- Yu et al. SUPIR. 2024, CVPR 2024. https://arxiv.org/abs/2401.13627

**Confidence:** high. The Qwen-Image-Edit model card itself was not fetched.

---

### 10. Control and consistency

**Claim as checked**
- **ControlNet** (Zhang, Rao, Agrawala 2023): a locked copy plus a trainable copy of the encoder, joined by zero-initialised convolutions so that training starts as a no-op. Conditions include edges, depth, segmentation and pose. It trains on datasets under 50k images up to over 1M. Its spatial conditioning is complementary to prompts.
- **T2I-Adapter** (Mou et al. 2023, tech report): lightweight, separately trained, composable adapters; base model frozen. The 77M parameter figure was not verified on the arXiv page.
- **IP-Adapter** (Ye et al. 2023): decoupled cross-attention adds image-prompt features alongside text. About 22M parameters, base model frozen. It works with community fine-tunes of the same base and with control tools. Diffusers has `load_ip_adapter` and `ip_adapter_image`.
- **Identity:**
  - InstantID (2024): a single face photo, ID embedding plus IdentityNet (landmarks), tuning-free on SD1.5 and SDXL.
  - PhotoMaker (2023): any number of ID photos stacked into one embedding, no test-time tuning.
  - Both trade per-subject fine-tuning (DreamBooth or LoRA) for speed. Fidelity is generally lower than a trained LoRA (practitioner view; no head-to-head primary source found).
- **Consistency across a set:**
  - Fixed conditioning: same seed, sampler, model, LoRA strength and prompt template.
  - Reference adapters: IP-Adapter. InstantStyle injects reference features only into style-specific blocks, to stop content leaking.
  - Training-free shared attention: StyleAligned for style; ConsiStory (SIGGRAPH 2024) for subject.
  - Native reference conditioning: FLUX.1 Kontext character and style reference; FLUX.2 multi-reference with up to 10 images; Qwen-Image-Edit.
  - A trained LoRA remains the most reliable route for strict identity.

**Sources**
- Zhang, Rao, Agrawala. Adding Conditional Control to Text-to-Image Diffusion Models. 2023. https://arxiv.org/abs/2302.05543
- Mou et al. T2I-Adapter. 2023. https://arxiv.org/abs/2302.08453
- Ye, Zhang, Liu, Han, Yang. IP-Adapter. 2023. https://arxiv.org/abs/2308.06721
- Wang et al. InstantID. 2024. https://arxiv.org/abs/2401.07519
- Li et al. PhotoMaker. 2023. https://arxiv.org/abs/2312.04461
- Wang et al. InstantStyle. 2024. https://arxiv.org/abs/2404.02733
- Hertz, Voynov, Fruchter, Cohen-Or. Style Aligned Image Generation via Shared Attention. 2023. https://arxiv.org/abs/2312.02133
- Tewel et al. Training-Free Consistent Text-to-Image Generation (ConsiStory). 2024. https://arxiv.org/abs/2402.03286
- FLUX.1 Kontext and FLUX.2: as in §9 and §7.

**Confidence:** high for mechanisms. The comparative quality of the identity methods is practitioner opinion.

---

### Missing from the slice

1. **OpenAI self-serve fine-tuning closes 15 December 2026.** Any provider-fine-tuning material must reflect this. Sources: https://developers.openai.com/api/docs/deprecations ; https://developers.openai.com/api/docs/guides/model-optimization
2. **Flow matching and rectified flow have replaced DDPM-style noise prediction in current models** (SD3, FLUX, Qwen-Image). Samplers and schedules for these (velocity prediction, shift and `sgm_uniform`/"simple" schedules) differ from the DDIM/Karras vocabulary. Esser et al., Scaling Rectified Flow Transformers for High-Resolution Image Synthesis, 2024, https://arxiv.org/abs/2403.03206 (not fetched this session; verify). Lipman et al., Flow Matching, 2022, https://arxiv.org/abs/2210.02747 (not fetched; verify).
3. **The text encoder has moved from CLIP to LLM/VLM encoders** (T5, Qwen2.5-VL, Mistral). CLIP-era prompt folklore (tag lists, 77-token chunks, emphasis syntax) is model-specific. Sources in §7.
4. **LoRA target-module choice.** All linear layers, including the MLP, is now the evidence-based default for LLMs; LoRA's LR is about 10× full fine-tuning; there is a batch-size penalty. Sources: QLoRA; Thinking Machines; Biderman et al.; Shuttleworth et al.
5. **Alpha conventions conflict across trainers** (1, rank/2 and rank all appear as defaults), and rsLoRA scales by α/√r. Writers should explain alpha as a multiplier on the effective LR and tell readers to change rank and alpha together.
6. **Evaluating adapters and fine-tunes** objectively:
   - held-out validation loss (kohya `validation_split`);
   - prompts without the trigger, to detect concept bleed;
   - an LLM eval set before and after fine-tuning, plus a safety regression check (Qi et al.; Betley et al.).
7. **Safety implications of adaptation.** Fine-tuning and abliteration strip safety cheaply; emergent misalignment. Sources in §3 and §5.
8. **Interpretability methods often lose to simple baselines** (AxBench; GDM SAE negative results). This is essential for setting practitioner expectations. Sources in §5.
9. **Tooling for doing interpretability on open models:**
   - Gemma Scope SAEs and Neuronpedia (https://arxiv.org/abs/2408.05147);
   - Anthropic's circuit-tracer library (https://www.anthropic.com/research/open-source-circuit-tracing);
   - TransformerLens / nnsight (not checked this session).
10. **CFG convention mismatch** (w versus w+1), CFG's doubled compute cost, and `guidance_rescale` / zero-terminal-SNR for over-exposure. Sources in §6.
11. **Distilled models change the controls.** CFG and negative prompts are absent or ignored on SDXL-Turbo, FLUX schnell and FLUX dev without `true_cfg_scale`; fixed or limited steps. Sources in §6 and §8.
12. **Generative upscaling invents detail** (a fidelity risk); Real-ESRGAN is a GAN. Sources in §9.
13. **LyCORIS variants** (LoHa, LoKr, LoCon) are widespread in image trainers; kohya documents them in docs/loha_lokr.md. Yeh et al. 2023, https://arxiv.org/abs/2309.14859
14. **Licences of base models constrain adapters and merges.** For example, FLUX.1 [dev] is under a "Non-Commercial License" (model card), and SDXL-Turbo's card has mixed licence wording. Check per model.

### Items not fully verified this session
- T2I-Adapter "77M parameters" (not on the abstract page).
- ControlNet and T2I-Adapter venues (the arXiv pages list none).
- The exact Mistral version of the FLUX.2 encoder (sources conflict).
- The Qwen-Image-Edit model card, and the SD3 and Flow Matching papers (cited from IDs, not fetched).
- The web-search budget ran out before checking TransformerLens/nnsight documentation.

## Research 4: media generation, systems, responsible use

Checked 12 December 2026. Each citation below was confirmed by fetching the arXiv page, official docs or vendor page, except where marked "not re-fetched". The web-search budget ran out near the end, so a few late items rest on direct fetches only (noted).

---

### 1. 3D representations

**Claim as checked.** Confirmed, with one sharpening. Meshes are the delivery format. Implicit fields (SDF, occupancy) are turned into meshes by isosurface extraction: marching cubes (Lorensen & Cline 1987), or FlexiCubes, a differentiable scheme built on Dual Marching Cubes. Its extra per-cell parameters let geometry and connectivity be optimised through gradients, which is why reconstruction models such as InstantMesh use it during training. NeRF maps a 5D input (position plus view direction) to density and view-dependent colour, and renders by ray marching. 3DGS uses explicit anisotropic Gaussians with a differentiable rasteriser and adaptive density control, and renders 1080p at 30 fps or more. Turning splats into meshes is a separate research problem, not a by-product: SuGaR adds a regulariser that pulls Gaussians onto the surface, then uses Poisson reconstruction; 2DGS replaces them with planar disks for view-consistent geometry. Writers should say outright that a radiance field or splat cloud is *not* a mesh, and that turning one into the other loses quality.

**Sources.**
- Lorensen & Cline, "Marching cubes: a high resolution 3D surface construction algorithm", SIGGRAPH 1987, https://doi.org/10.1145/37402.37422 (ACM page returned 403. The citation is standard but was not re-fetched.)
- Shen et al., "Flexible Isosurface Extraction for Gradient-Based Mesh Optimization" (FlexiCubes), ACM TOG 42(4) / SIGGRAPH 2023, https://arxiv.org/abs/2308.05371 ; https://research.nvidia.com/labs/toronto-ai/flexicubes
- Mildenhall et al., "NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis", ECCV 2020, https://arxiv.org/abs/2003.08934
- Kerbl, Kopanas, Leimkühler, Drettakis, "3D Gaussian Splatting for Real-Time Radiance Field Rendering", ACM TOG 42(4) 2023, https://arxiv.org/abs/2308.04079
- Guédon & Lepetit, "SuGaR", CVPR 2024, https://arxiv.org/abs/2311.12775
- Huang et al., "2D Gaussian Splatting for Geometrically Accurate Radiance Fields", SIGGRAPH 2024, https://arxiv.org/abs/2403.17888

**Confidence.** High.

---

### 2. 3D from generated views

**Claim as checked.** Confirmed.
- Zero-1-to-3 fine-tunes Stable Diffusion to render an object from a new relative camera pose, given one image.
- MVDream is text-to-multi-view. It was used as a prior for SDS.
- Zero123++ generates 6 views tiled 3×2 in a single image, from one input view.
- DreamFusion introduced Score Distillation Sampling: optimise a NeRF so that its renders score well under a frozen 2D diffusion model, with no 3D training data. It is slow (per-asset optimisation), and the paper itself needed extra regularisers to get good geometry. The writer can mention the "Janus" multi-face problem as a known SDS failure, but this was not sourced here.
- LRM is a feed-forward transformer (about 500M parameters, DINO encoder, triplane NeRF) that reconstructs a shape from one image in about 5 s on an A100.
- InstantMesh = multi-view diffusion (6 fixed views) + sparse-view LRM + FlexiCubes, about 10 s.
- TripoSR builds on LRM (Stability AI + Tripo AI, MIT licence), under 0.5 s on an A100. Stability calls its output "draft quality".
- SF3D adds fast box-projection UV unwrapping, delighting and per-object roughness/metallic, about 0.5 s on an H100.
- SPAR3D adds a point-diffusion stage before meshing (under 0.7 s; the points can be edited).
- Licensing: SF3D and SPAR3D are under the Stability AI Community License, which needs an Enterprise licence at US$1M or more annual revenue.

The article should state the progression clearly: per-asset optimisation (SDS), then two-stage "generate views, then reconstruct" (feed-forward), then native 3D latents (item 3). It should also give the main failure of the view-based route: the generated views are not exactly 3D-consistent, so reconstruction inherits blur and errors, especially on the unseen back.

**Sources.**
- Liu et al., "Zero-1-to-3: Zero-shot One Image to 3D Object", ICCV 2023, https://arxiv.org/abs/2303.11328
- Shi et al., "MVDream: Multi-view Diffusion for 3D Generation", 2023, https://arxiv.org/abs/2308.16512
- Shi et al., "Zero123++: a Single Image to Consistent Multi-view Diffusion Base Model", 2023, https://arxiv.org/abs/2310.15110
- Poole, Jain, Barron, Mildenhall, "DreamFusion: Text-to-3D using 2D Diffusion", ICLR 2023, https://arxiv.org/abs/2209.14988
- Hong et al., "LRM: Large Reconstruction Model for Single Image to 3D", ICLR 2024, https://arxiv.org/abs/2311.04400
- Xu et al., "InstantMesh", 2024, https://arxiv.org/abs/2404.07191
- Tochilkin et al. (Stability AI, Tripo AI), "TripoSR", 2024, https://arxiv.org/abs/2403.02151
- Boss et al., "SF3D: Stable Fast 3D Mesh Reconstruction with UV-unwrapping and Illumination Disentanglement", 2024, https://arxiv.org/abs/2408.00653 ; model card https://huggingface.co/stabilityai/stable-fast-3d
- Huang et al., "SPAR3D: Stable Point-Aware Reconstruction of 3D Objects from Single Images", 2025, https://arxiv.org/abs/2501.04689

**Confidence.** High.

---

### 3. Native 3D generation

**Claim as checked.** Confirmed, with additions.

The dominant open-weight recipe since 2024 has three parts: a 3D VAE that encodes shapes into latents, a diffusion or rectified-flow transformer over those latents, and an isosurface extraction step that produces the mesh. The latents are either a vector set (VecSet), as in 3DShape2VecSet, CLAY, Hunyuan3D-DiT and TripoSG, or a sparse voxel latent, as in TRELLIS, TRELLIS.2 and Direct3D-S2. The decoder predicts an SDF or occupancy, and marching cubes or a variant turns it into a mesh.

- **TRELLIS** (Microsoft, CVPR 2025). It uses Structured LATents (SLAT) with rectified-flow transformers of up to 2B parameters, trained on 500K assets. It decodes to Gaussians, radiance fields or meshes.
- **TRELLIS.2** (arXiv 2512.14692, Dec 2025). It is *released*: 4B parameters, MIT licence. It uses the "O-Voxel" field-free sparse voxel representation, which carries geometry and PBR attributes including opacity, at 512³ to 1536³. The output is a mesh with PBR materials. The model card says raw meshes may have small holes and need post-processing, and that it needs at least 24 GB of GPU memory.
- **Hunyuan3D 2.0** (Jan 2025) explicitly separates Hunyuan3D-DiT (bare mesh) from Hunyuan3D-Paint (texture). **2.1** (Jun 2025) makes Paint a multi-view PBR model (albedo, metallic, roughness). Shape is 3.3B parameters and Paint 2B; weights and training code are open.
- **Hunyuan3D 3.0** (Sep 2025) and **3.1** (Jan 2026) are platform and API releases. No open-weight release of either was found. Tencent sources were not fetched for these, so treat this as uncertain.
- **TripoSG** (VAST, Feb 2025): a 1.5B rectified-flow model with an SDF VAE, open.
- **Step1X-3D** (May 2025): a TSDF VAE-DiT for geometry, meshed by marching cubes, then a separate texture stage.
- **Direct3D-S2** (NeurIPS 2025): spatial sparse attention allows 1024³ training on 8 GPUs.
- **Meta.** Meta 3D Gen (Jul 2024) chains AssetGen (text to mesh with PBR) and TextureGen (texture refinement). The newer "AssetGen: Deployable 3D Asset Generation at Interactive Speed" (arXiv 2605.26137, May 2026) uses a coarse-to-refine VecSet for geometry, then GPU mesh simplification, normal baking and UV unwrapping, then multi-view texture generation, back-projection and 3D inpainting. It takes about 30 s, or 14 s for the "Flash" variant. AssetGen 2.0 has only a blog post.
- **Recent open recipe.** BLIP-3D (arXiv 2612.04855, Dec 2026) claims a "fully open recipe and data". It was not verified beyond its title and snippet.

**Autoregressive mesh generation.**
- **MeshGPT** (CVPR 2024): learned triangle tokens and a decoder-only transformer, giving compact, artist-like triangulation.
- **MeshAnything** (2024): conditioned on shape, it turns any 3D representation into an artist-style mesh with far fewer faces. It acts as a remesher, not a generator from scratch.
- **NVIDIA Meshtron** (Dec 2024): up to 64K faces at 1024-level coordinate resolution, conditioned on a point cloud. NVIDIA positions it as a remesher or a companion to text- or image-to-3D.
- **NVIDIA LLaMA-Mesh** (Nov 2024): meshes written as plain-text OBJ inside an LLM. It works only at low face counts.

**"Shape first, texture second": confirmed as the norm**, with explicit statements in Hunyuan3D 2.0/2.1, Step1X-3D, Meta 3D Gen and AssetGen (2026), and implicit in CLAY (geometry DiT, then a separate material diffusion). Exceptions to mention: TRELLIS and TRELLIS.2 generate structure and appearance in one latent (still in two stages, sparse structure then local latents), and the feed-forward LRM family predicts colour together with geometry. So "often" is the right word, not "always".

**Sources.**
- Zhang, Tang, Nießner, Wonka, "3DShape2VecSet", SIGGRAPH 2023, https://arxiv.org/abs/2301.11445
- Zhang et al., "CLAY: A Controllable Large-scale Generative Model for Creating High-quality 3D Assets", ACM TOG 43 (SIGGRAPH 2024), https://arxiv.org/abs/2406.13897
- Xiang et al., "Structured 3D Latents for Scalable and Versatile 3D Generation", CVPR 2025, https://arxiv.org/abs/2412.01506
- Xiang et al., "TRELLIS.2: Native and Compact Structured Latents for 3D Generation", 2025, https://arxiv.org/abs/2512.14692 ; https://microsoft.github.io/TRELLIS.2 ; https://huggingface.co/microsoft/TRELLIS.2-4B
- Tencent Hunyuan3D Team, "Hunyuan3D 2.0", 2025, https://arxiv.org/abs/2501.12202
- Tencent Hunyuan3D Team, "Hunyuan3D 2.1: From Images to High-Fidelity 3D Assets with Production-Ready PBR Material", 2025, https://arxiv.org/abs/2506.15442
- Li et al., "TripoSG", 2025, https://arxiv.org/abs/2502.06608
- Li et al., "Step1X-3D", 2025, https://arxiv.org/abs/2505.07747
- Wu et al., "Direct3D-S2", NeurIPS 2025, https://arxiv.org/abs/2505.17412
- Bensadoun et al., "Meta 3D Gen", 2024, https://arxiv.org/abs/2407.02599 ; Siddiqui et al., "Meta 3D AssetGen", 2024, https://arxiv.org/abs/2407.02445
- Wang et al. (Meta), "AssetGen: Deployable 3D Asset Generation at Interactive Speed", 2026, https://arxiv.org/abs/2605.26137
- Siddiqui et al., "MeshGPT", CVPR 2024, https://arxiv.org/abs/2311.15475
- Chen et al., "MeshAnything", 2024, https://arxiv.org/abs/2406.10163
- Hao, Romero, Lin, Liu (NVIDIA), "Meshtron", 2024, https://arxiv.org/abs/2412.09548 ; https://research.nvidia.com/labs/cosmos-lab/meshtron
- Wang et al. (NVIDIA/Tsinghua), "LLaMA-Mesh", 2024, https://arxiv.org/abs/2411.09595

**Confidence.** High for papers and the shape-then-texture claim. Medium on which open model "leads" in late 2026: no neutral leaderboard was found, so name the representative families without ranking them.

---

### 4. Texturing and materials

**Claim as checked.** Confirmed.
- **The basic loop.** Render the mesh's depth or normals from a viewpoint, generate an image with a depth-conditioned diffusion model, back-project it into the UV texture, and repeat for more views. Inpaint regions no view saw. TEXTure (iterative, with trimap-based view blending) and Text2Tex (generate, then refine, with automatic view selection) are the canonical papers. TEXTure itself notes that stochastic sampling causes inconsistency across views.
- **Paint3D** names baked-in lighting as the problem directly. It produces a coarse texture from multiple views, then UV-space inpainting and a "UVHD" diffusion model that removes illumination, giving "lighting-less" 2K textures that can be relit.
- **Hunyuan3D-Paint 2.1** generates multi-view albedo, metallic and roughness under the Disney principled BRDF. It uses illumination-invariant training to remove lighting and shadow from albedo, and a "3D-aware RoPE" whose stated purpose is to fix "texture seams and ghosting artifacts caused by local inconsistencies" between neighbouring views.
- **Material Anything** generates materials for any mesh, textured or not, in two stages: image space, then UV refinement.
- **Typical failures, all sourced:** seams and ghosting where views meet, lighting and shadows baked into albedo, inconsistency across views, gaps in occluded regions that need inpainting, and implausible metal or roughness values. Also note that SF3D predicts a single roughness and metallic value per object, not per-texel maps.

**Sources.**
- Richardson et al., "TEXTure: Text-Guided Texturing of 3D Shapes", SIGGRAPH 2023, https://arxiv.org/abs/2302.01721
- Chen et al., "Text2Tex: Text-driven Texture Synthesis via Diffusion Models", ICCV 2023, https://arxiv.org/abs/2303.11396
- Zeng et al., "Paint3D: Paint Anything 3D with Lighting-Less Texture Diffusion Models", CVPR 2024, https://arxiv.org/abs/2312.13913
- Hunyuan3D 2.1 (above), https://arxiv.org/abs/2506.15442
- Huang, Wang, Liu, Wang, "Material Anything: Generating Materials for Any 3D Object via Diffusion", 2024, https://arxiv.org/abs/2411.15138

**Confidence.** High.

---

### 5. Commercial 3D services (documented features only)

**Claim as checked.** Confirmed that all three offer image- and text-to-3D, texturing, PBR and polycount or topology controls. None documents its model architecture. Do not assert internals. Rodin's maker, Deemos, co-authored CLAY, but the Hyper3D docs do not say Rodin is CLAY. Version names and parameters change monthly, so writers should describe features, not version numbers.

- **Meshy** (API docs, fetched Dec 2026):
  - `ai_model` options include `meshy-7.5` (latest), `meshy-7.1`, `meshy-6` and `meshy-6-lite`. Separate "Smart Topology" models are `meshy-t2`, `meshy-t2.5` and `meshy-t3-preview`.
  - `topology` is quad or triangle. `target_polycount` and `should_remesh` control the mesh, and `decimation_mode` overrides polycount.
  - `enable_pbr` adds metallic, roughness and normal maps. `texture_prompt` and a reference image steer the texture, and `remove_lighting` is offered.
  - `pose_mode` gives an A- or T-pose. Low-poly add-on. Exports GLB, FBX, OBJ, USDZ, STL and 3MF. The docs note that GLB, USDZ and STL triangulate quads.
  - Rigging has its own endpoint.
- **Tripo** (developer docs):
  - Tasks: text, image and multi-view to model; AI texture; segmentation; retopology; auto-rig and animation retarget.
  - Request parameters: `texture`, `pbr` (base colour, metallic, roughness, normal), `quad` (forces FBX), `face_limit`, `smart_low_poly` ("hand-crafted-style topology", may fail on complex inputs), `generate_parts` (segmented parts), `auto_size` (real-world metres), `negative_prompt`.
  - Model versions are dated strings, e.g. `v3.1-20260211`; the landing page also shows `v3.5-20261108` and "P2.0 native quad".
- **Rodin / Hyper3D** (Deemos; docs.hyper3d.ai):
  - Gen-2.5 API: `tier` (omitting it falls back to the Gen-1/1.5 `Regular` tier), 1 to 5 input `images` (the first drives materials), `mesh_mode`, `quality`, `quality_override`, `geometry_file_format`, `texture_mode`, `uhd_texture` (4K base colour), and the `HighPack` add-on.
  - The Gen-2.5 page shows only `Raw` for `mesh_mode`. Earlier company material advertised native quad output.
  - Gen-1.5 retires 23 Dec 2026, per the Hyper3D blog.

**Sources.**
- Meshy, "Image to 3D" API docs, https://docs.meshy.ai/en/api/image-to-3d
- Tripo, Developer docs, https://developers.tripo3d.ai/ ; Text to 3D parameters, https://developers.tripo3d.ai/en/docs/generation-text-to-model/standard
- Hyper3D, Rodin API docs, https://docs.hyper3d.ai/ ; Gen-2.5 spec, https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5 ; Features, https://docs.hyper3d.ai/en/get-started/features
- Hyper3D blog, "Rodin Gen-1.5 Farewell", https://hyper3d.ai/blog/its-leaving-us-rodin-gen-1-5-farewell

**Confidence.** High for the documented parameters as of today. Low for their durability.

---

### 6. Video generation

**Claim as checked.** The technical framing is confirmed. Product facts have changed: **Sora has been discontinued.**
- **The Sora report** (Feb 2024) is still the clearest primary statement of the design. A compression network gives a spatio-temporal latent, which is cut into spacetime patches used as tokens. A diffusion transformer predicts clean patches. Training uses native durations, resolutions and aspect ratios, with recaptioning. The report says "Model and implementation details are not included" and lists physics failures and incoherence in long samples.
- **Sora's status.** OpenAI's help centre says the Sora web and app experiences were discontinued on 26 April 2026 and the Sora API on 24 September 2026. The Sora 2 system card (Sep 2025) is still a source on provenance (C2PA plus a visible watermark).
- **Open models.**
  - Wan 2.1: a DiT with a 3D causal VAE (Wan-VAE), 1.3B and 14B, open.
  - Wan 2.2: mixture-of-experts, with a high-noise expert for layout and a low-noise expert for detail; about 27B total and 14B active. The 5B TI2V model generates 720p at 24 fps.
  - HunyuanVideo (Dec 2024): over 13B parameters, open.
  - HunyuanVideo 1.5 (Nov 2025): 8.3B, aimed at consumer GPUs.
  - Stable Video Diffusion (Nov 2023): three training stages (image pretraining, low-res video, high-res fine-tune), data curation, image-to-video, camera-motion LoRAs, and use as a multi-view 3D prior.
- **Google (official docs).**
  - Veo 3.1 on Vertex (GA 17 Nov 2025): clips of 4, 6 or 8 s, 24 fps, 720p/1080p (4K output on the full model), 16:9 or 9:16. It supports first/last frame, extension, reference images and sound generation. The Vertex page lists C2PA.
  - The Gemini API Veo 3.1 *preview* IDs were shut down on 22 Oct 2026 in favour of **Gemini Omni Flash** (`gemini-omni-1.2-flash`). Omni Flash generates 3 to 15 s with native audio; extension totals up to 30 s; up to 6 subject reference images; multi-turn editing. SynthID is on every output. Negative prompts and audio input are not supported.
- **Length limits.** These are a real, documented constraint (seconds per clip; longer video comes from extension or stitching). Long-video coherence degrades, as the Sora report and Genie 3's "few minutes" show.
- **Control.**
  - Camera control: CameraCtrl (camera pose embedding plug-in) and MotionCtrl (camera plus object trajectories).
  - Image-to-video and first/last-frame conditioning are now standard API features.
- **World models.** Genie 3 (DeepMind blog, 5 Aug 2025): real-time, 720p at 24 fps, interactive, consistent for "a few minutes", with visual memory reaching back about 1 minute. It was a limited research preview, with no paper.
- **Motion for 3D characters.** MDM (ICLR 2023): a transformer diffusion model that predicts the clean motion sample, not the noise, which allows geometric losses such as foot contact. It does text-to-motion, action-to-motion, and inpainting-style completion and editing. Output is skeleton motion, which still has to be retargeted onto a rig. Retargeting belongs to the other series.

**Sources.**
- Brooks et al. (OpenAI), "Video generation models as world simulators", 15 Feb 2024, https://openai.com/index/video-generation-models-as-world-simulators/
- OpenAI, "What to know about the Sora discontinuation", https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation
- OpenAI, "Sora 2 System Card", 30 Sep 2025, https://openai.com/index/sora-2-system-card/
- Wan Team (Alibaba), "Wan: Open and Advanced Large-Scale Video Generative Models", 2025, https://arxiv.org/abs/2503.20314 ; Wan2.2 repo https://github.com/Wan-Video/Wan2.2
- Kong et al. (Tencent), "HunyuanVideo: A Systematic Framework For Large Video Generative Models", 2024, https://arxiv.org/abs/2412.03603 ; "HunyuanVideo 1.5 Technical Report", 2025, https://arxiv.org/abs/2511.18870
- Blattmann et al., "Stable Video Diffusion", 2023, https://arxiv.org/abs/2311.15127
- Google Cloud, "Veo 3.1" model docs, https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/veo/3-1-generate
- Google AI Studio, "Generate videos with Veo" (shutdown notice), https://aistudio.google.com/docs/video ; "Gemini Omni Flash", https://aistudio.google.com/docs/omni ; https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-omni/
- He et al., "CameraCtrl", 2024, https://arxiv.org/abs/2404.02101 ; Wang et al., "MotionCtrl", 2023, https://arxiv.org/abs/2312.03641
- Google DeepMind, "Genie 3: A new frontier for world models", 5 Aug 2025, https://deepmind.google/discover/blog/genie-3-a-new-frontier-for-world-models/
- Tevet et al., "Human Motion Diffusion Model", ICLR 2023, https://arxiv.org/abs/2209.14916
- Huang et al., "Self Forcing: Bridging the Train-Test Gap in Autoregressive Video Diffusion", NeurIPS 2025, https://arxiv.org/abs/2506.08009 (fetched directly; see Missing)

**Confidence.** High on mechanisms and official docs. Product line-ups are volatile: Sora is gone, and Veo preview has been superseded by Omni in the Gemini API.

---

### 7. Audio

**Claim as checked.** Confirmed.
- **Neural codecs.**
  - SoundStream: convolutional encoder and decoder with a residual vector quantiser (RVQ), trained end to end with adversarial losses. At 3 kbps it beats Opus at 12 kbps.
  - EnCodec: streaming; 1.5 to 24 kbps.
  - DAC: improved RVQGAN; 44.1 kHz audio to 8 kbps tokens, with a fix for codebook collapse.
  - Together they turn audio into a few parallel streams of discrete tokens per frame. That is what makes "audio as language modelling" possible.
- **Autoregressive audio LMs.**
  - AudioLM: hierarchy of semantic tokens, then acoustic (codec) tokens. It continues a prompt while keeping the speaker and recording conditions.
  - MusicGen: a single-stage LM over EnCodec tokens, using codebook interleaving patterns; conditioned on text or melody.
  - VALL-E: TTS treated as conditional codec language modelling. Trained on 60K hours, it clones a voice from a 3-second enrolment.
- **Diffusion.** AudioLDM: latent diffusion conditioned on CLAP. Stable Audio: latent diffusion with timing conditioning. Stable Audio Open: up to 47 s of 44.1 kHz stereo, trained only on CC-licensed Freesound and FMA audio, with T5 conditioning.
- **ASR.** Whisper: 680,000 hours of weakly supervised multilingual audio, zero-shot robustness. Add its known failure: hallucinated whole phrases in about 1% of transcriptions (Koenecke et al., FAccT 2024), concentrated in long non-speech pauses, and 38% of those hallucinations were harmful.
- **Speech-native.** Moshi: full-duplex, models user and system audio as parallel streams. An "inner monologue" of time-aligned text tokens precedes the audio tokens. Latency is 160 ms theoretical and about 200 ms in practice. It replaces the VAD, ASR, LLM and TTS cascade.
- **Watermarking.** AudioSeal: a jointly trained generator and detector, localised to individual samples (1/16k s), with optional multi-bit attribution. SynthID also covers audio (item 13).

**Sources.**
- Zeghidour et al., "SoundStream: An End-to-End Neural Audio Codec", 2021, https://arxiv.org/abs/2107.03312
- Défossez et al., "High Fidelity Neural Audio Compression" (EnCodec), 2022, https://arxiv.org/abs/2210.13438
- Kumar et al., "High-Fidelity Audio Compression with Improved RVQGAN" (DAC), NeurIPS 2023, https://arxiv.org/abs/2306.06546
- Borsos et al., "AudioLM: a Language Modeling Approach to Audio Generation", 2022, https://arxiv.org/abs/2209.03143
- Copet et al., "Simple and Controllable Music Generation" (MusicGen), NeurIPS 2023, https://arxiv.org/abs/2306.05284
- Wang et al., "Neural Codec Language Models are Zero-Shot Text to Speech Synthesizers" (VALL-E), 2023, https://arxiv.org/abs/2301.02111
- Liu et al., "AudioLDM", ICML 2023, https://arxiv.org/abs/2301.12503
- Evans et al., "Fast Timing-Conditioned Latent Audio Diffusion" (Stable Audio), 2024, https://arxiv.org/abs/2402.04825 (ID from memory and search snippet; abstract not fetched)
- Evans et al., "Stable Audio Open", 2024, https://arxiv.org/abs/2407.14358
- Radford et al., "Robust Speech Recognition via Large-Scale Weak Supervision" (Whisper), 2022, https://arxiv.org/abs/2212.04356
- Koenecke et al., "Careless Whisper: Speech-to-Text Hallucination Harms", FAccT 2024, https://arxiv.org/abs/2402.08021
- Défossez et al., "Moshi: a speech-text foundation model for real-time dialogue", 2024, https://arxiv.org/abs/2410.00037
- San Roman et al., "Proactive Detection of Voice Cloning with Localized Watermarking" (AudioSeal), ICML 2024, https://arxiv.org/abs/2401.17264

**Confidence.** High.

---

### 8. Retrieval-augmented generation

**Claim as checked.** Confirmed, with nuance on long context.
- **Lewis et al. (2020)** pair a seq2seq generator (BART) with a DPR dense retriever over Wikipedia. RAG-Sequence and RAG-Token differ in how they use retrieved passages. Swapping the index updates the model's knowledge.
- **Embedding benchmarks.** MTEB (2022) has 8 task types across 58 datasets; those counts are from memory and the abstract was not fetched. MMTEB (ICLR 2025) extends it to 500+ tasks in 250+ languages. Benchmark rank should not stand in for testing on your own corpus.
- **Hybrid search.** BM25 plus vectors, typically fused with Reciprocal Rank Fusion (Cormack et al., SIGIR 2009).
- **Reranking.** A cross-encoder reads query and passage together in one transformer pass and scores relevance. Nogueira & Cho (2019) beat the previous best MS MARCO MRR@10 by 27% relative. The term "cross-encoder" is from later literature (Sentence-BERT), not that paper.
- **Contextual retrieval** (Anthropic, 19 Sep 2024): prepend an LLM-written context to each chunk before embedding and BM25 indexing. Top-20 retrieval failure (1 − recall@20) falls by 35% with contextual embeddings, 49% when contextual BM25 is added, and 67% with reranking on top (5.7% → 1.9%). The post also advises that a knowledge base under about 200K tokens can go straight into the prompt, using prompt caching.
- **Chunking.** Evidence is thin and task-dependent. Qu et al. (NAACL Findings 2025) found semantic chunking's gains inconsistent and not worth the compute against fixed-size chunks on real data.
- **Long context vs retrieval.**
  - Li et al. (EMNLP 2024 industry track): long context beats RAG on average when resources allow; their "Self-Route" hybrid matches it at much lower cost.
  - Liu et al. "Lost in the Middle" (TACL 2024): U-shaped dependence on where the relevant text sits.
  - Chroma "Context Rot" (Jul 2025): 18 models degrade non-uniformly as input grows. This is a vendor study, not peer-reviewed.
  - The honest summary: it depends on corpus size, cost, latency and how often the data changes; long windows do not remove the need to select context.

**Sources.**
- Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", NeurIPS 2020, https://arxiv.org/abs/2005.11401
- Muennighoff et al., "MTEB: Massive Text Embedding Benchmark", EACL 2023, https://arxiv.org/abs/2210.07316 (ID confirmed via citing papers; abstract not fetched)
- Enevoldsen et al., "MMTEB: Massive Multilingual Text Embedding Benchmark", ICLR 2025, https://arxiv.org/abs/2502.13595
- Cormack, Clarke, Büttcher, "Reciprocal Rank Fusion outperforms Condorcet and individual rank learning methods", SIGIR 2009, https://doi.org/10.1145/1571941.1572114 ; PDF https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf
- Nogueira & Cho, "Passage Re-ranking with BERT", 2019, https://arxiv.org/abs/1901.04085
- Anthropic, "Introducing Contextual Retrieval", 19 Sep 2024, https://www.anthropic.com/news/contextual-retrieval
- Qu, Tu, Bao, "Is Semantic Chunking Worth the Computational Cost?", NAACL Findings 2025, https://arxiv.org/abs/2410.13070
- Liu et al., "Lost in the Middle: How Language Models Use Long Contexts", TACL 2024, https://arxiv.org/abs/2307.03172
- Li et al., "Retrieval Augmented Generation or Long-Context LLMs? A Comprehensive Study and Hybrid Approach", EMNLP 2024 Industry, https://arxiv.org/abs/2407.16833
- Hong, Troynikov, Huber (Chroma), "Context Rot", 14 Jul 2025, https://research.trychroma.com/context-rot

**Confidence.** High for sources. Medium for any general rule on chunking or long context.

---

### 9. Agents and tools

**Claim as checked.** Confirmed, with one correction.
- **Building effective agents** (Anthropic, 19 Dec 2024, Erik Schluntz and Barry Zhang).
  - It distinguishes workflows ("LLMs and tools are orchestrated through predefined code paths") from agents, which direct their own process.
  - Five workflow patterns: prompt chaining, routing, parallelisation, orchestrator-workers, evaluator-optimiser.
  - Its advice: use the simplest solution that works; put care into the agent-computer interface (tool design); use stopping conditions such as an iteration cap. It warns of compounding errors and recommends testing in a sandbox.
  - The page now notes that much of the tooling has changed since publication.
- **ReAct** (ICLR 2023): interleaves reasoning traces with actions. It reduces hallucination on HotpotQA and FEVER, and adds 34 and 10 points of absolute success on ALFWorld and WebShop respectively.
- **MCP.** The current spec version is **2026-07-28**. It uses JSON-RPC 2.0 between hosts, clients and servers.
  - Server features are resources, prompts and tools; the client feature is elicitation.
  - The base protocol is now described as "stateless, self-contained requests" with per-request capability negotiation and `server/discover`.
  - Opt-in extensions include Tasks (long-running work), Skills over MCP, and MCP Apps.
  - Sampling and roots no longer appear in the core feature list. This was not checked further; writers should read the spec before naming client features.
  - The security section requires user consent before any tool invocation and treats tool descriptions and annotations as untrusted unless the server is trusted.
- **Error compounding / METR. Correction needed.**
  - METR measures a "50% time horizon": the human expert time of tasks the model completes half the time. It measures task difficulty, not how long an agent runs.
  - The original paper (arXiv 2503.14499) found a doubling of roughly every 7 months over 2019 to 2025, and **80% horizons 4 to 6 times shorter than 50% horizons**. That gap is the reliability point a writer wants.
  - It also found worse performance on "messier" tasks. It does *not* frame its results as "error compounding"; it reports that newer models are markedly better at recovering from mistakes.
  - METR's Q4 2026 update (20 Nov 2026): the combined TH1.1 + TH2 suite gives about 40 h for GPT-6 Astra and 39 h for Opus 5.5 at the 50% level, with very wide confidence intervals (e.g. 13 to 2645 h). The doubling time is about 3.6 months (110 days).
  - Use METR as evidence that reliability falls with task length and that the trend is fast, not as a measure of compounding per step.

**Sources.**
- Schluntz & Zhang (Anthropic), "Building effective agents", 19 Dec 2024, https://www.anthropic.com/engineering/building-effective-agents
- Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models", ICLR 2023, https://arxiv.org/abs/2210.03629
- Model Context Protocol Specification 2026-07-28, https://modelcontextprotocol.io/specification/latest
- Kwa et al. (METR), "Measuring AI Ability to Complete Long Software Tasks", NeurIPS 2025, https://arxiv.org/abs/2503.14499 ; METR, "Q4 2026 capability update", 20 Nov 2026, https://metr.org/blog/2026-11-20-q4-2026-capability-update/

**Confidence.** High, apart from the 80% values in the 2026 update, which were not read.

---

### 10. Security

**Claim as checked.** Confirmed.
- **Indirect prompt injection** (Greshake et al., Feb 2023): instructions planted in retrieved content, demonstrated against Bing Chat. Consequences include data theft, worming and contamination of the information ecosystem.
- **Simon Willison.** He coined "prompt injection" on 12 Sep 2022. His "lethal trifecta" post (16 Jun 2025) names the combination of private data, exposure to untrusted content, and a channel to communicate externally. His argument: "95% detection" is a failing grade for security, so avoid the combination.
- **OWASP Top 10 for LLM Applications 2025.**
  - Entries: LLM01 Prompt Injection, LLM02 Sensitive Information Disclosure, LLM03 Supply Chain, LLM04 Data and Model Poisoning, LLM05 Improper Output Handling (previously "Insecure Output Handling", LLM02 in 2023-24), LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector and Embedding Weaknesses, LLM09 Misinformation, LLM10 Unbounded Consumption.
  - The OWASP site also links an "LLM Top 10 for 2026" and an "Agentic Top 10 2026", which were not read. Writers should check them before citing an ID.
- **Data exfiltration through tools.** For example, markdown image URLs or web fetches carrying data out. This is the third leg of the trifecta and is covered by Greshake and Willison.
- **Design defences.**
  - CaMeL (Debenedetti et al., 2025): derives control and data flow from the trusted user query, so untrusted data "can never impact the program flow". Capabilities enforce policy at tool calls. On AgentDojo it completes 77% of tasks with provable security, against 84% undefended. It extends Willison's dual-LLM pattern; the abstract does not use the privileged/quarantined terms, so check the full paper before using them.
  - Beurer-Kellner et al. (2025): six design patterns, such as action-selector and context-minimisation, on the principle that once an agent has ingested untrusted input it must be unable to trigger side effects.
  - Add Nasr et al. (USENIX Security 2026): adaptive attacks broke all 12 published defences tested, most with over 90% success, against originally reported rates near zero. Filters and classifiers are not a boundary.

**Sources.**
- Greshake et al., "Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection", AISec 2023, https://arxiv.org/abs/2302.12173
- Willison, "The lethal trifecta for AI agents", 16 Jun 2025, https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ ; "Prompt injection attacks against GPT-3", 12 Sep 2022, https://simonwillison.net/2022/Sep/12/prompt-injection/
- OWASP GenAI Security Project, "Top 10 for LLM Applications 2025", https://genai.owasp.org/llm-top-10/
- Debenedetti et al., "Defeating Prompt Injections by Design" (CaMeL), 2025, https://arxiv.org/abs/2503.18813
- Beurer-Kellner et al., "Design Patterns for Securing LLM Agents against Prompt Injections", 2025, https://arxiv.org/abs/2506.08837
- Nasr, Carlini et al., "The Attacker Moves Second", USENIX Security 2026, https://arxiv.org/abs/2510.09023

**Confidence.** High.

---

### 11. Evaluation

**Claim as checked.** Confirmed.
- **Zheng et al.** (NeurIPS 2023 Datasets and Benchmarks) name position, verbosity and self-enhancement biases plus limited reasoning, and propose mitigations such as swapping positions. GPT-4 as judge agrees with humans over 80% of the time, about the same as humans agree with each other.
- **Self-preference.** Panickssery et al. (NeurIPS 2024) show judges recognise and favour their own outputs, with self-recognition linearly correlated with self-preference.
- **Contamination.** Sainz et al. (Findings of EMNLP 2023) argue contamination must be measured for every benchmark. Golchin & Surdeanu (ICLR 2024) detect it by guided instance completion, and found GPT-4 contaminated with AG News, WNLI and XSum.
- **Chatbot Arena** (Chiang et al., 2024; ICML 2024 per common citation, but the arXiv page shows no venue): crowdsourced pairwise votes (240K at the time of writing), ranked with established statistical methods (Bradley–Terry in the paper body).
- **The Leaderboard Illusion** (Singh et al., 2025; NeurIPS 2025):
  - undisclosed private testing, e.g. 27 private Llama-4 variants;
  - providers can retract scores;
  - data asymmetry: Google 19.2% and OpenAI 20.4% of Arena data, against 29.7% for 83 open-weight models combined;
  - up to 112% relative gains from Arena data;
  - the result is overfitting to the Arena rather than general quality.
  - LMArena disputed parts of the paper. Present it as a contested critique.

**Sources.**
- Zheng et al., "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena", NeurIPS 2023, https://arxiv.org/abs/2306.05685
- Panickssery, Bowman, Feng, "LLM Evaluators Recognize and Favor Their Own Generations", NeurIPS 2024, https://arxiv.org/abs/2404.13076
- Sainz et al., "NLP Evaluation in trouble: On the Need to Measure LLM Data Contamination for each Benchmark", Findings of EMNLP 2023, https://aclanthology.org/2023.findings-emnlp.722 ; https://arxiv.org/abs/2310.18018
- Golchin & Surdeanu, "Time Travel in LLMs: Tracing Data Contamination in Large Language Models", ICLR 2024, https://arxiv.org/abs/2308.08493
- Chiang et al., "Chatbot Arena: An Open Platform for Evaluating LLMs by Human Preference", 2024, https://arxiv.org/abs/2403.04132
- Singh et al., "The Leaderboard Illusion", 2025, https://arxiv.org/abs/2504.20879

**Confidence.** High.

---

### 12. On-device and real-time inference

**Claim as checked.** Confirmed in principle: memory capacity, memory bandwidth and power limit it. Make the mechanism explicit. Autoregressive decoding at small batch sizes is bound by memory bandwidth: every token re-reads all the weights plus the KV cache (Pope et al., MLSys 2023). Tokens per second are therefore roughly bandwidth divided by model bytes. That is why quantisation and KV-cache reduction matter more than FLOPs. Prefill, by contrast, is bound by compute.

Vendor documentation:
- **Apple** (2025 tech report): about 3B on-device model, 2-bit quantisation-aware training, and KV-cache sharing (block 2 reuses block 1's KV cache, cutting KV memory and time-to-first-token by 37.5%). Exposed to apps through the Foundation Models framework.
- **Apple, "LLM in a flash"** (ACL 2024): runs models up to twice the size of DRAM by streaming weights from flash.
- **NVIDIA In-Game Inferencing SDK (NVIGI) 1.8.**
  - In-process C++ plugins over TensorRT, ONNX Runtime, llama.cpp and a CPU/GPU executor.
  - "CUDA in Graphics" runs AI and rendering "simultaneously at low latency".
  - Listed LMs: Nemotron 3 Nano 4B, Nemotron 2 Nano 9B, Qwen3-0.6B, Qwen3.5-4B and 8B. Also Riva ASR/TTS, Chatterbox TTS and E5 embeddings.
  - No VRAM budget or benchmarks are published.
  - The practical point for games: inference competes with rendering for the same GPU memory and time.
- **llama.cpp.** The README states its goal ("minimal setup and state-of-the-art performance on a wide range of hardware"), built on ggml, with the GGUF format. The fetched README text did not show the backend list or the quantisation bit widths, so cite those only from the repo's docs after checking.

**Sources.**
- Pope et al., "Efficiently Scaling Transformer Inference", MLSys 2023, https://arxiv.org/abs/2211.05102
- Apple, "Apple Intelligence Foundation Language Models Tech Report 2025", https://arxiv.org/abs/2507.13575 ; https://machinelearning.apple.com/research/apple-foundation-models-tech-report-2025
- Alizadeh et al. (Apple), "LLM in a flash", ACL 2024, https://arxiv.org/abs/2312.11514
- NVIDIA, "In-Game Inferencing SDK", https://developer.nvidia.com/rtx/in-game-inferencing ; "NVIDIA ACE for Games", https://developer.nvidia.com/ace
- ggml-org, llama.cpp, https://github.com/ggml-org/llama.cpp

**Confidence.** High on the principle and the Apple and NVIDIA docs. Medium on llama.cpp specifics.

---

### 13. Responsible use

**Claim as checked.** Confirmed, with concrete licence facts that matter to a UK readership.
- **Open-weight is not open source.**
  - The OSI Open Source AI Definition 1.0 (Oct 2024) requires weights, code, and enough "data information" for a skilled person to build a substantially equivalent system.
  - **Llama 4 Community License:** above 700M MAU you need Meta's permission; "Built with Llama" must be shown; derivative models must be named starting with "Llama"; the Acceptable Use Policy applies. The AUP withholds the Section 1(a) rights for *multimodal* Llama 4 models from EU-domiciled individuals and companies, though end users of products are exempt.
  - **Tencent Hunyuan 3D 2.1 Community License:** "DOES NOT APPLY IN THE EUROPEAN UNION, UNITED KINGDOM AND SOUTH KOREA". Above 1M MAU you need permission. Outputs may not be used to improve other models. Military use is banned. This is directly relevant to UK readers using Hunyuan3D.
  - **Stability AI Community License:** an Enterprise licence is required at US$1M or more annual revenue.
  - **TRELLIS.2** and **TripoSR** are MIT.
- **Provenance.**
  - C2PA Content Credentials: a signed manifest bound to the asset. A hard binding is required. Soft bindings (watermark or fingerprint) let a stripped manifest be found again in a repository; these are "durable credentials". Spec 2.2.
  - Vertex Veo lists C2PA. OpenAI said Sora 2 used C2PA plus a visible watermark.
- **Watermarking.**
  - SynthID covers images, audio, text and video. Google claims it survives cropping, filters, frame-rate changes, compression and MP3 conversion. The SynthID Detector is open to everyone for images, video and audio from Google and partners.
  - SynthID-Text (Nature, Oct 2024) uses tournament sampling, can be non-distortionary, and was deployed in Gemini. The authors themselves say paraphrasing defeats it.
  - AudioSeal covers audio.
- **Voice and likeness: durable principles.**
  - Get explicit, informed consent from the person whose voice or likeness is used; disclose that the output is synthetic; do not impersonate.
  - OpenAI's Voice Engine post (29 Mar 2024) makes these partner terms, holds back wide release, watermarks output, and urges phasing out voice-based authentication.
  - Examples that show the law varies:
    - US: FCC declaratory ruling (adopted 2 Feb 2024), under which AI-generated voices count as "artificial" under the TCPA, so robocalls need prior consent.
    - Tennessee ELVIS Act (in force 1 Jul 2024), which adds "voice" to statutory publicity rights.
    - Games: the SAG-AFTRA 2025 Interactive Media Agreement, ratified July 2025, has digital-replica consent and disclosure terms. Its exact clauses were not read.
- **EU AI Act Article 50.**
  - It covers AI-interaction disclosure, machine-readable marking of synthetic output, and labelling of deepfakes. It applies from 2 Aug 2026.
  - The Commission's voluntary Code of Practice on marking and labelling AI-generated content was published 10 Jun 2026. Providers commit to machine-readable marks and detection tools; deployers to labelling, with an optional EU icon.
  - Several law-firm sources say the Digital Omnibus gave generative systems already on the market until 2 Dec 2026 for Art. 50(2) marking. This was not verified in the Official Journal.
  - State it as "law varies and changes; not legal advice".

**Sources.**
- OSI, "The Open Source AI Definition 1.0", 2024, https://opensource.org/ai/open-source-ai-definition
- Meta, "Llama 4 Community License Agreement", https://dev.meta.ai/llama/llama4/license/ ; "Llama 4 Acceptable Use Policy", https://developer.meta.com/ai/llama4/use-policy/
- Tencent, "Tencent Hunyuan 3D 2.1 Community License Agreement", https://huggingface.co/tencent/Hunyuan3D-2.1/blob/main/LICENSE
- C2PA, "Content Credentials: C2PA Technical Specification 2.2", https://c2pa.org/specifications/specifications/2.2/specs/C2PA_Specification.html ; Soft Binding API https://c2pa.org/specifications/specifications/2.2/softbinding/Decoupled.html
- Google DeepMind, "SynthID", https://deepmind.google/models/synthid/
- Dathathri et al., "Scalable watermarking for identifying large language model outputs", Nature 634, 818–823 (2024), https://doi.org/10.1038/s41586-024-08025-4
- OpenAI, "Navigating the challenges and opportunities of synthetic voices", 29 Mar 2024, https://openai.com/index/navigating-the-challenges-and-opportunities-of-synthetic-voices/
- FCC, Declaratory Ruling FCC 24-17 (CG Docket 23-362), 2024, https://docs.fcc.gov/public/attachments/FCC-24-17A1.pdf (the A4 attachment was seen in search; the A1 filename is inferred)
- Tennessee ELVIS Act, Public Chapter 588 (2024). Secondary sources only; the state text was not fetched.
- SAG-AFTRA, "A.I. for Interactive" contract bulletin, https://sagaftra.org/files/sa_documents/Contract%20Bulletin%20-%20A.I.%20for%20Interactive.pdf
- Regulation (EU) 2024/1689 (AI Act), Art. 50, https://eur-lex.europa.eu/eli/reg/2024/1689/oj (page did not render in the fetch tool)
- European Commission, "Code of Practice on marking and labelling of AI-generated content", https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content

**Confidence.** High for licence texts, C2PA, SynthID and OpenAI. Medium for the Omnibus date and the SAG-AFTRA clauses.

---

### Missing from the slice

1. **Licence territory exclusions for 3D models.** Hunyuan3D's licence excludes the UK and EU; Llama 4 multimodal excludes the EU. For a British publication this belongs in both the 3D articles and the responsible-use article. Sources: item 13.
2. **Autoregressive and causal video for real time and streaming.** This links video generation to world models and games. Self Forcing (NeurIPS 2025) gives sub-second-latency streaming on one GPU and names exposure bias (train on ground truth, infer on its own outputs) as the core problem. Source: https://arxiv.org/abs/2506.08009 . Search ran out before CausVid and others could be checked.
3. **Product volatility as a teaching point.** Sora app and API are discontinued (Apr and Sep 2026). Gemini API Veo previews were replaced by Gemini Omni (Oct 2026). Commercial 3D APIs version their models monthly. Articles should teach mechanisms and how to read docs, and date any product claim.
4. **Reliability vs capability.** METR's 80% horizons are about 5 times shorter than its 50% horizons, and messier tasks fare worse. This is a better-sourced framing than "error compounding". Source: https://arxiv.org/abs/2503.14499
5. **Adaptive-attack evidence.** Defences evaluated only on static attacks fail; design-level isolation is what holds. Sources: https://arxiv.org/abs/2510.09023 and https://arxiv.org/abs/2506.08837
6. **ASR hallucination.** Whisper inserts text that was never spoken, mostly during non-speech audio. This matters for any pipeline that runs speech recognition and then an LLM. Source: https://arxiv.org/abs/2402.08021
7. **Mesh-quality output controls vs raw generation.** Generators output dense triangle soup from marching cubes. Remeshing and retopology (Meshtron, MeshAnything, vendor `quad`, `face_limit` and `smart_low_poly`) are separate steps. The collection should explain *why* (isosurface extraction) and leave asset criteria to the games series. Sources: items 3 and 5.
8. **Judge self-preference.** Missing from the item 11 list. Source: https://arxiv.org/abs/2404.13076
9. **Provenance stripping.** Metadata (C2PA) is lost when files are re-encoded or screenshotted. Watermarks are the durable layer, and text watermarks fall to paraphrase. Sources: C2PA soft-binding spec, SynthID-Text paper.
10. **MCP spec drift.** The 2026-07-28 spec is stateless with `server/discover`, and its extensions include Tasks, Skills and Apps. Writers must cite the dated spec version, not 2024-25 descriptions. Source: https://modelcontextprotocol.io/specification/latest

Not verified because the search budget ran out:
- CausVid
- Stable Audio (2402.04825) and MTEB (2210.07316) abstracts, beyond their IDs
- llama.cpp backend and quantisation list
- OWASP 2026 and Agentic Top 10 entries
- NO FAKES Act status
- Hunyuan3D 3.x licensing from Tencent's own pages

