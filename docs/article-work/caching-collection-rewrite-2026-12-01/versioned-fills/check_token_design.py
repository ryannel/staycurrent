"""Check that the collection's three token articles and the practice downloads use one
fill token: the same scripts, byte for byte, and the same lifetime.

    python check_token_design.py        (from this directory; standard library only)

Compares Versioned cache fills (fill_token.py), Handling cache misses (misses.py),
Caching with Redis (north_cache.py) and the practice lab versioned_lab.py.
"""
import ast
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
FILES = {
    "Versioned cache fills": HERE / "fill_token.py",
    "Handling cache misses": HERE.parent / "cache-misses" / "evidence" / "misses.py",
    "Caching with Redis": ROOT / "docs/article-work/application-caching-2026-10-28/practice/north_cache.py",
    "practice versioned_lab.py": ROOT / "docs/article-work/application-caching-2026-10-28/practice/versioned_lab.py",
}
# The name each file gives the token's three scripts, and its lifetime constant.
NAMES = {
    "Versioned cache fills": ("RESERVE", "PUBLISH_ON_RUN", "RELEASE", "FILLING_MS", 1),
    "Handling cache misses": ("RESERVE", "PUBLISH", "RELEASE", "TOKEN_MS", 1),
    "Caching with Redis": ("RESERVE", "PUBLISH", "RELEASE", "TOKEN_LIFETIME", 1000),
    "practice versioned_lab.py": ("RESERVE", "PUBLISH_ON_RUN", "RELEASE", "FILLING_MS", 1),
}


def constants(path):
    found = {}
    for node in ast.parse(path.read_text()).body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1 \
                and isinstance(node.targets[0], ast.Name):
            try:
                found[node.targets[0].id] = ast.literal_eval(node.value)
            except ValueError:
                pass
    return found


reference = None
problems = []
for label, path in FILES.items():
    c = constants(path)
    reserve, publish, release, life, scale = NAMES[label]
    scripts = tuple(c[name].strip() for name in (reserve, publish, release))
    lifetime_ms = round(c[life] * scale)
    print(f"{label:28} {path.relative_to(ROOT)}: token lifetime {lifetime_ms} ms")
    if reference is None:
        reference = (label, scripts, lifetime_ms)
        continue
    for name, mine, theirs in zip(("reserve", "publish", "release"), scripts, reference[1]):
        if mine != theirs:
            problems.append(f"{label}: its {name} script differs from {reference[0]}'s")
    if lifetime_ms != reference[2]:
        problems.append(f"{label}: lifetime {lifetime_ms} ms, not {reference[2]} ms")
    if "'filling:' .. ARGV[1] .. ':' .. run" not in scripts[0]:
        problems.append(f"{label}: placeholder is not filling:<token>:<run_id>")

print("\n".join(problems) if problems else
      "One design: identical reserve, publish and release scripts, and one lifetime.")
raise SystemExit(1 if problems else 0)
