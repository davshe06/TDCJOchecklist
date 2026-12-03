#!/usr/bin/env node
/* Build the printable PDF of the checklist.
   ------------------------------------------------------------------
   Renders every role's sheet through the app's own print stylesheet,
   one role per A4 page, and merges them behind a contents page with
   bookmarks nested by catalog.

   The PDF exists because downloading a raw .html file is blocked on
   many corporate networks. It carries the same content as the page —
   role explainer, coaching note, role questions, universal block —
   minus the two things that only make sense on screen: the reference
   rail and persisted ticks. Boxes print as boxes, to tick by hand.

   Rendering happens in ONE print pass rather than one per role: the
   per-role approach embeds a font subset 36 times over and quadruples
   the file size (4.9 MB vs 1.2 MB), which matters because this gets
   emailed.

   Run it with:  node build-pdf.js
   Needs playwright (devDependency) and pypdf for the merge step.
*/

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SHELL = pathToFileURL(path.join(ROOT, "index.html")).href;
const OUT = path.join(ROOT, "offline", "TDC-Job-Order-Checklist.pdf");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "tdc-pdf-"));

const A4 = {
  format: "A4",
  printBackground: true,
  margin: { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" }
};

const fail = msg => { console.error("build-pdf: " + msg); process.exit(1); };

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });

await page.goto(SHELL);
await page.waitForTimeout(500);

/* ---------- collect every role's sheet ---------- */

const sheets = [];
const roles = [];

const businesses = await page.locator(".topnav .seg-group").first().locator(".seg-btn").count();
for (let b = 0; b < businesses; b++) {
  await page.locator(".topnav .seg-group").first().locator(".seg-btn").nth(b).click();
  await page.waitForTimeout(150);
  const groups = await page.locator(".topnav .seg-group").count();
  const forms = groups > 2 ? await page.locator(".topnav .seg-group").nth(1).locator(".seg-btn").count() : 1;

  for (let f = 0; f < forms; f++) {
    if (forms > 1) {
      await page.locator(".topnav .seg-group").nth(1).locator(".seg-btn").nth(f).click();
      await page.waitForTimeout(150);
    }
    const catalog = await page.locator(".brand-title").innerText();
    const cards = await page.locator(".role-card").count();

    for (let r = 0; r < cards; r++) {
      await page.locator(".role-card").nth(r).click();
      await page.waitForTimeout(110);
      const role = (await page.locator(".role-title").innerText()).replace(/\n/g, " ").trim();
      /* data-form drives the accent colour, so carry it onto each sheet */
      const form = await page.evaluate(() => document.documentElement.getAttribute("data-form"));
      sheets.push(`<section class="jo-sheet" data-form="${form}">${await page.locator(".sheet").innerHTML()}</section>`);
      roles.push({ catalog, role });
      await page.locator(".back-btn").click();
      await page.waitForTimeout(70);
    }
  }
}

if (errors.length) fail("the app logged errors while rendering: " + errors.join("; "));
if (!roles.length) fail("found no roles to render");

/* ---------- one document, one print pass ---------- */

const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
const rolesHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<title>TDC Job Order Checklist</title><style>
${css}
@page { size: A4; margin: 12mm; }
body { background: #fff; }
.jo-sheet { break-after: page; }
.jo-sheet:last-child { break-after: auto; }
</style></head><body>${sheets.join("\n")}</body></html>`;

fs.writeFileSync(path.join(TMP, "roles.html"), rolesHtml);
const rolesPage = await browser.newPage();
await rolesPage.goto(pathToFileURL(path.join(TMP, "roles.html")).href);
await rolesPage.waitForTimeout(600);
await rolesPage.pdf({ path: path.join(TMP, "roles.pdf"), ...A4 });

/* ---------- contents page ---------- */

const byCatalog = new Map();
roles.forEach((r, i) => {
  if (!byCatalog.has(r.catalog)) byCatalog.set(r.catalog, []);
  byCatalog.get(r.catalog).push({ ...r, page: i + 2 });   /* contents is page 1 */
});

const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const tocHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><style>
@page { size: A4; margin: 12mm; }
body { font-family: -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif; color:#111; margin:0; line-height:1.3; }
h1 { font-size:19px; margin:0 0 2px; }
.sub { color:#666; font-size:10.5px; margin:0 0 14px; }
h2 { font-size:9px; text-transform:uppercase; letter-spacing:1px; color:#666;
     margin:13px 0 5px; padding-bottom:3px; border-bottom:1px solid #ddd; }
ul { list-style:none; margin:0; padding:0; column-count:2; column-gap:22px; }
li { display:flex; justify-content:space-between; gap:8px; font-size:10.5px; padding:2px 0; break-inside:avoid; }
li span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
li b { font-weight:600; color:#555; font-variant-numeric:tabular-nums; }
.foot { margin-top:16px; padding-top:7px; border-top:1px solid #ddd; color:#666; font-size:9px; }
</style></head><body>
<h1>TDC Job Order Checklist</h1>
<p class="sub">One page per role — the questions to ask on a live client intake call.
Use your reader's bookmarks panel to jump straight to a role.</p>
${[...byCatalog].map(([cat, items]) => `<h2>${esc(cat)}</h2><ul>${
  items.map(i => `<li><span>${esc(i.role)}</span><b>${i.page}</b></li>`).join("")}</ul>`).join("")}
<p class="foot">Generated ${new Date().toISOString().slice(0, 10)} · ${roles.length} roles ·
Notes come from the Teams call transcription and follow-up email — this sheet is a prompt, not a form.</p>
</body></html>`;

fs.writeFileSync(path.join(TMP, "toc.html"), tocHtml);
const tocPage = await browser.newPage();
await tocPage.goto(pathToFileURL(path.join(TMP, "toc.html")).href);
await tocPage.waitForTimeout(300);
await tocPage.pdf({ path: path.join(TMP, "toc.pdf"), ...A4 });

await browser.close();

/* ---------- merge + bookmarks ---------- */

fs.writeFileSync(path.join(TMP, "roles.json"), JSON.stringify(roles));
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const py = spawnSync(process.env.PYTHON || "python3",
  [path.join(ROOT, "merge-pdf.py"), TMP, OUT], { encoding: "utf8" });

if (py.status !== 0) fail("merge step failed:\n" + (py.stderr || py.stdout || "(no output)"));
process.stdout.write(py.stdout);

fs.rmSync(TMP, { recursive: true, force: true });
