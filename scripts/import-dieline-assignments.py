"""Build the shared assignment defaults from the comparison sheet and gift box DOCX (python-docx)."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

from docx import Document

public = Path(__file__).resolve().parents[1] / "public"
sheet = (public / "dieline-comparison.html").read_text()
tasks = {}
known = set()
rigid = regular = 0
for row in sheet.splitlines():
    if not row.startswith("<tr") or 'data-review-slug="' not in row:
        continue
    slug = re.search(r'data-review-slug="([^"]+)"', row)[1]
    model = re.search(r'class="id">(\d+)<', row)[1]
    known.add(model)
    if 'data-rigid="true"' in row:
        rigid += 1
        owner, group, position = "Hassan", "Rigid", rigid
    else:
        regular += 1
        owner = "Sarim" if regular <= 25 else "Hassan" if regular <= 50 else "Faruk"
        group, position = "Non-rigid", regular
    assert 'data-done="true"' in row and slug not in tasks
    tasks[slug] = dict(model=model, group=group, position=position, owner=owner, status="Done")
assert (regular, rigid) == (76, 12)
assert Counter(t["owner"] for t in tasks.values()) == {"Sarim": 25, "Hassan": 37, "Faruk": 26}

table, = [t for t in Document(sys.argv[1]).tables if [c.text for c in t.rows[0].cells][:3] == ["No.", "Page.Box", "Model"]]
pending = {}
for row in list(table.rows)[1:]:
    number, page, model, name = [c.text.strip() for c in row.cells]
    assert model.isdigit() and number.isdigit() and re.fullmatch(r"\d+\.\d+", page)
    name = re.sub(r"\s*\(Pacdora par do dafa\)$", "", name).strip()
    item = pending.setdefault(model, dict(name=name, sources=[]))
    assert item["name"] == name
    item["sources"].append([int(number), page])
assert len(pending) == 570 and len(known.intersection(pending)) == 5
owners = ["Abdullah"] * 7 + ["Faruk"] * 7 + [n for n in ("Sarim", "Hassan", "Asad", "Usama") for _ in range(10)]
for i, model in enumerate(m for m in pending if m not in known):
    tasks["gift-" + model] = dict(model=model, **pending[model], position=i+1, group="Gift",
                                 owner=owners[i] if i < len(owners) else "", status="Pending")
assert len(tasks) == 653 and sum(not t["owner"] for t in tasks.values()) == 511
(public / "dieline-assignments.json").write_text("{\n" + ",\n".join(
    "  " + json.dumps(slug) + ": " + json.dumps(item, ensure_ascii=False) for slug, item in tasks.items()
) + "\n}\n")
