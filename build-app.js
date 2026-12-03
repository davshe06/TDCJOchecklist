#!/usr/bin/env node
/* Package the checklist as something you can send.
   ------------------------------------------------------------------
   Produces offline/TDC-Job-Order-Checklist.zip containing the
   single-file HTML, a launcher for Windows and one for macOS, and a
   README.

   The launchers open the page in a chrome-less browser window
   (--app=), so it looks like a desktop app: no tabs, no address bar,
   its own taskbar icon. Nothing is installed, and it uses the Edge or
   Chrome already on the machine.

   A zip, because a bare .html download is blocked on many corporate
   networks — and an .exe is blocked harder still.

   Run it with:  node build-app.js   (needs build-offline.js to have run)
*/

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PAGE = path.join(ROOT, "offline", "tdc-job-order-checklist.html");
const SRC = path.join(ROOT, "launcher");
const OUT = path.join(ROOT, "offline", "TDC-Job-Order-Checklist.zip");
const STAGE = path.join(ROOT, "offline", ".stage");

const fail = m => { console.error("build-app: " + m); process.exit(1); };

if (!fs.existsSync(PAGE)) fail("offline/tdc-job-order-checklist.html is missing — run build-offline.js first");
if (spawnSync("zip", ["-v"]).status !== 0) fail("the `zip` command is not available");

fs.rmSync(STAGE, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });

fs.copyFileSync(PAGE, path.join(STAGE, path.basename(PAGE)));

for (const name of fs.readdirSync(SRC)) {
  const from = path.join(SRC, name);
  const to = path.join(STAGE, name);
  let body = fs.readFileSync(from, "utf8");

  /* Windows batch needs CRLF: cmd.exe mis-parses LF-only files, and the
     failure is obscure (labels and `for` blocks silently misbehave). */
  if (name.endsWith(".cmd")) body = body.replace(/\r?\n/g, "\r\n");

  fs.writeFileSync(to, body);
  /* keep the mac launcher double-clickable — zip preserves the bit */
  if (name.endsWith(".command")) fs.chmodSync(to, 0o755);
}

/* A zip stores each entry's modification time, so copying the files afresh
   each build would change the archive every time and have CI re-commit it on
   every run. Pin every staged file to a fixed timestamp; with -X (which
   drops machine-specific extra fields) the archive is then byte-identical
   for identical input. */
const EPOCH = new Date("2020-01-01T00:00:00Z");
for (const name of fs.readdirSync(STAGE)) fs.utimesSync(path.join(STAGE, name), EPOCH, EPOCH);

/* -X drops extra attributes that change between machines, so an unchanged
   build produces an unchanged zip. */
fs.rmSync(OUT, { force: true });
const zip = spawnSync("zip", ["-q", "-9", "-X", "-r", OUT, "."], { cwd: STAGE, encoding: "utf8" });
if (zip.status !== 0) fail("zip failed:\n" + (zip.stderr || zip.stdout));

fs.rmSync(STAGE, { recursive: true, force: true });

const kb = fs.statSync(OUT).size / 1024;
console.log(`build-app: wrote ${path.relative(ROOT, OUT)} (${kb.toFixed(0)} KB)`);
