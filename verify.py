"""Check the exported case study with just the Python standard library."""
import json
from collections import Counter
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "evidence"
EXPECTED = "f628812152930d0849669a665b43752a7c3ed3aa8b22d68632aab9cedba6ec1d"


def check(ok, message):
    if not ok:
        raise SystemExit("FAIL – " + message)


def verify_web_outputs(source):
    # Each value is the digest displayed when the browser approved that file.
    samples = (
        ("liquid-writer.md", "ab", "bfa785b07d0e0b8b7f3a29442222beecae328b20bfdc49d3034c9a1a72788cea"),
        ("liquid-supervised.md", "ba", "7c6810e0569782cf9637991fc5de6d9b9d307cf53ec584bbdef17189a2b703db"),
    )
    for name, order, digest in samples:
        lines = ["# OPS-28"] + ["- [ ] " + source[key] for key in order]
        data = (ROOT / name).read_bytes()
        check(data == "\n".join(lines).encode("utf-8"), f"{name} content or order changed")
        check(len(data) == 98 and sha256(data).hexdigest() == digest, f"{name} digest mismatch")
        print(f"Liquid  {name} · {len(data)} bytes · order {order.upper()} · digest matched")


def verify():
    raw = (ROOT / "run.json").read_bytes()
    check(sha256(raw).hexdigest() ==
          "0fe0797bca4666d601e40cd9e843cfb740dc16cf1892d8f4934b828c8b75f2e2",
          "The exported record changed")
    record = json.loads(raw)
    direct = record["OPS-17"]
    original = (ROOT / "maintenance.md").read_bytes()
    check(original == direct["writer"]["document"].encode(), "Direct document mismatch")
    usage = direct["tokens"]
    check(usage["inputs"] + usage["outputs"] == usage["cumulative"] == 660,
          "Direct token count mismatch")
    print("OPS-17  Writer output matches maintenance.md · 660 tokens")

    run = record["OPS-28"]
    order = run["supervisor"]["order"].split(",")
    check(order == ["b", "a"] and sorted(order) == sorted(run["source"]),
          "Expected exactly two source IDs in chronological order")
    check([run["source"][k] for k in order] == run["writer_input"],
          "Writer input differs from the ordered source lines")
    total = 0
    for role in ("supervisor", "writer"):
        usage = run["tokens"][role]
        total += usage["inputs"] + usage["outputs"]
        check(total == usage["cumulative"], role + " token count mismatch")
    check(total == 1256 and Counter(run["requests"]) ==
          dict(metadata=13, load=1, render=2, generation=2), "Run totals changed")
    print("OPS-28  Both source lines preserved · 2 generations · 1,256 tokens")

    data = (ROOT / "setup.md").read_bytes()
    check(data == run["writer"]["document"].encode() == (ROOT / "reopened.md").read_bytes(),
          "Writer output or downloads differ")
    check(run["decision"] == "approved" and len(data) == 88 and
          sha256(data).hexdigest() == EXPECTED == run["sha256"] == run["restart"]["sha256"],
          "Size, approval or digest mismatch")
    check(run["restart"]["requests"] == ["pair", "history", "inspect"],
          "Unexpected restart operations")
    print("OPS-28  Approved and reopened documents match · 88 bytes")
    print("SHA-256", EXPECTED)
    verify_web_outputs(run["source"])


if __name__ == "__main__":
    verify()
