# Runs behind "Pre-training, fine-tuning and preference training".
# Usage: python runs.py <part> where part is one of: replies, numbers, weights, teacher, pixels <imgdir>
# Language models in float32 except where noted; greedy decoding; Qwen2.5 tokenizer shared by both 0.5B models.
import sys, math, torch
from transformers import AutoTokenizer, AutoModelForCausalLM
torch.set_num_threads(2)
B, I, T = 'Qwen/Qwen2.5-0.5B', 'Qwen/Qwen2.5-0.5B-Instruct', 'Qwen/Qwen2.5-1.5B-Instruct'
tok = AutoTokenizer.from_pretrained(I)
chat = lambda m: tok.apply_chat_template([{"role": "user", "content": m}], tokenize=False, add_generation_prompt=True)
NAME = "Suggest a name for a Python function that removes duplicates from a list. Reply with the name only."
NUM = "Pick a random number between 1 and 10. Reply with the number only."
STORY = "I asked my friend to pick a random number between 1 and 10. She said, \""
CODE = "# Remove duplicates from a list, keeping the original order\ndef"
load = lambda n, dt=torch.float32: AutoModelForCausalLM.from_pretrained(n, dtype=dt).eval()

def top(m, text, k=5):
    ids = tok(text, return_tensors='pt').input_ids
    with torch.no_grad(): p = m(ids).logits[0, -1].float().softmax(-1)
    v, i = p.topk(k); return [(tok.decode([int(a)]), round(float(b), 4)) for a, b in zip(i, v)]
def greedy(m, text, n=60):
    ids = tok(text, return_tensors='pt').input_ids
    # An explicit attention mask, and <|endoftext|> as padding: with <|im_end|> as padding,
    # generate() would mask the template's own end-of-turn markers.
    out = m.generate(ids, attention_mask=torch.ones_like(ids), max_new_tokens=n, do_sample=False, pad_token_id=151643)
    return repr(tok.decode(out[0, ids.shape[1]:])) + '  tokens: ' + repr([tok.decode([int(x)]) for x in out[0, ids.shape[1]:]][:24])
def seqprob(m, prompt, cands):
    p_ids = tok(prompt, return_tensors='pt').input_ids; res = {}
    for c in cands:
        c_ids = tok(c, add_special_tokens=False, return_tensors='pt').input_ids
        with torch.no_grad(): lp = m(torch.cat([p_ids, c_ids], 1)).logits[0].log_softmax(-1)
        res[c] = math.exp(sum(float(lp[p_ids.shape[1] - 1 + j, c_ids[0, j]]) for j in range(c_ids.shape[1])))
    return res

part = sys.argv[1]
print('torch', torch.__version__, 'transformers', __import__('transformers').__version__)
print('chat template for the naming request:', repr(chat(NAME)))
if part == 'replies':
    for n in [B, I]:
        m = load(n)
        for label, text in [('bare', NAME), ('chat', chat(NAME))]:
            print(f'== {n} {label} top:', top(m, text, 4)); print('   reply:', (greedy(m, text)))
        if n == B:
            print(f'== {n} chat random number reply:', greedy(m, chat(NUM), 40))
            print(f'== {n} code comment top:', top(m, CODE)); print('   reply:', (greedy(m, CODE, 30)))
        del m
elif part == 'numbers':
    for n, prompt, suf in [(I, chat(NUM), '<|im_end|>'), (B, STORY, '"'), (B, chat(NUM), '<|im_end|>')]:
        m = load(n); r = seqprob(m, prompt, [f'{i}{suf}' for i in range(1, 11)]); z = sum(r.values())
        print(f'== {n} suffix {suf!r} mass {z:.4f} shares', {k.replace(suf, ''): round(v / z, 3) for k, v in r.items()}); del m
elif part == 'weights':
    from safetensors import safe_open
    from huggingface_hub import hf_hub_download
    fb = safe_open(hf_hub_download(B, 'model.safetensors'), 'pt'); fi = safe_open(hf_hub_download(I, 'model.safetensors'), 'pt')
    tot = diff = 0; ad = aw = num = den = 0.0
    assert set(fb.keys()) == set(fi.keys())
    for k in fb.keys():
        a = fb.get_tensor(k).float(); b = fi.get_tensor(k).float()
        tot += a.numel(); diff += int((a != b).sum()); ad += float((b - a).abs().sum()); aw += float(a.abs().sum())
        num += float(((b - a) ** 2).sum()); den += float((a ** 2).sum())
    print('stored weights', tot, 'fraction differing', round(diff / tot, 4), 'mean|dw|/mean|w|', round(ad / aw, 4), 'overall norm ratio', round((num / den) ** .5, 4))
elif part == 'teacher':
    # Run at 16 bits to stay under 4 GB of memory on a shared machine; probabilities in float32 softmax.
    # float16 rather than bfloat16: the same memory, with more precision in each value.
    dt = {'fp16': torch.float16, 'bf16': torch.bfloat16, 'fp32': torch.float32}[sys.argv[2] if len(sys.argv) > 2 else 'fp16']
    m = load(T, dt); print('dtype', dt, 'params', sum(x.numel() for x in m.parameters()))
    print('== teacher chat top:', top(m, chat(NAME))); print('   reply:', (greedy(m, chat(NAME), 12)))
elif part == 'pixels':
    import numpy as np; from PIL import Image
    d = sys.argv[2]
    for s in (7, 8):
        a = np.asarray(Image.open(f'{d}/lighthouse-{s}-base.png').convert('RGB'), dtype=float)
        b = np.asarray(Image.open(f'{d}/lighthouse-{s}-dpo.png').convert('RGB'), dtype=float)
        print('seed', s, 'pixels changed noticeably (mean RGB diff > 20/255):', round(float((np.abs(a - b).mean(-1) > 20).mean()), 4))
