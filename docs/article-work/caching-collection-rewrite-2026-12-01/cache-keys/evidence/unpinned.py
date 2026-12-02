"""What the Node updater would see if keys.py hashed Python's default json.dumps."""
import hashlib, json, sys
print("Python", sys.version.split()[0])
parts = ["café crème", "{tasse}", 1]
default = json.dumps(parts)
pinned = json.dumps(parts, separators=(",", ":"), ensure_ascii=False)
print("default bytes:", default)
print("pinned bytes: ", pinned)
print("default digest:", hashlib.sha256(default.encode()).hexdigest()[:16])
print("pinned digest: ", hashlib.sha256(pinned.encode()).hexdigest()[:16])
