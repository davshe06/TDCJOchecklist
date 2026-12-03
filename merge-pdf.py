#!/usr/bin/env python3
"""Merge the rendered contents page and role pages into one bookmarked PDF.

Called by build-pdf.js, which leaves toc.pdf, roles.pdf and roles.json in a
temp directory. Kept in Python because pypdf is pure-Python and installs in a
second anywhere; the JS PDF libraries need the outline dictionary hand-built.

Usage: merge-pdf.py <tmpdir> <output.pdf>
"""

import json
import pathlib
import sys

try:
    from pypdf import PdfReader, PdfWriter
except ImportError:
    sys.exit("merge-pdf: pypdf is not installed — run: python3 -m pip install pypdf")

if len(sys.argv) != 3:
    sys.exit("usage: merge-pdf.py <tmpdir> <output.pdf>")

tmp = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])

roles = json.loads((tmp / "roles.json").read_text())
toc = PdfReader(tmp / "toc.pdf")
body = PdfReader(tmp / "roles.pdf")

# Each sheet carries break-after: page, so one role must occupy exactly one
# page. If that ever stops holding, the bookmarks would silently point at the
# wrong pages — fail instead.
if len(body.pages) != len(roles):
    sys.exit(f"merge-pdf: {len(body.pages)} rendered pages for {len(roles)} roles — "
             "a role sheet no longer fits one page")

writer = PdfWriter()

for page in toc.pages:
    writer.add_page(page)
writer.add_outline_item("Contents", 0)

offset = len(toc.pages)
for page in body.pages:
    writer.add_page(page)

current = parent = None
for i, role in enumerate(roles):
    if role["catalog"] != current:
        current = role["catalog"]
        parent = writer.add_outline_item(current, offset + i)
    writer.add_outline_item(role["role"], offset + i, parent=parent)

writer.add_metadata({
    "/Title": "TDC Job Order Checklist",
    "/Subject": "One page per role — questions to ask on a live client intake call",
    "/Creator": "TDC Job Order Checklist",
})
# open on the bookmarks panel, so the role list is the first thing a rep sees
writer.page_mode = "/UseOutlines"
writer.compress_identical_objects()

out.parent.mkdir(parents=True, exist_ok=True)
previous = out.read_bytes() if out.exists() else None

with open(out, "wb") as fh:
    writer.write(fh)

size = out.stat().st_size / 1024
if previous == out.read_bytes():
    print(f"build-pdf: {out.name} already up to date ({size:.0f} KB)")
else:
    print(f"build-pdf: wrote {out.name} ({len(writer.pages)} pages, {size:.0f} KB) "
          f"for {len(roles)} roles")
