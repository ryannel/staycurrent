# Figure 3, base model: sample continuations of a story prompt and count the number each one picks.
# Usage: python numbers_sampled.py. Float32, plain sampling at temperature 1 (no top-k or top-p), seed 0.
import re, torch, collections
from transformers import AutoTokenizer, AutoModelForCausalLM
torch.set_num_threads(2); torch.manual_seed(0)
B = 'Qwen/Qwen2.5-0.5B'
tok = AutoTokenizer.from_pretrained(B); m = AutoModelForCausalLM.from_pretrained(B, dtype=torch.float32).eval()
PROMPT = "I asked my friend to pick a random number between 1 and 10. She picked"
# A pick is a number from 1 to 10 at the start of the continuation, optionally after "the number" or "number".
PICK = re.compile(r'^\s*(?:the\s+)?(?:number\s+)?(10|[1-9])\b', re.I)
ids = tok(PROMPT, return_tensors='pt').input_ids; c = collections.Counter(); n = 0; examples = []
for _ in range(4):
    out = m.generate(ids.repeat(100, 1), attention_mask=torch.ones_like(ids).repeat(100, 1), do_sample=True, temperature=1.0, top_k=0, top_p=1.0, max_new_tokens=8, pad_token_id=151643)
    for o in out[:, ids.shape[1]:]:
        s = tok.decode(o, skip_special_tokens=True); n += 1
        if len(examples) < 12: examples.append(s)
        k = PICK.match(s)
        if k: c[int(k.group(1))] += 1
hit = sum(c.values())
print('prompt', repr(PROMPT)); print('samples', n, 'starting with a pick', hit, f'({hit / n:.2f})')
print('shares', {k: round(c[k] / hit, 3) for k in range(1, 11)})
print('first continuations', examples)
