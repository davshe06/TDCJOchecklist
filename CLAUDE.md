# TDC Job Order Checklist — working notes

## What this is

A **one-page checklist** a staffing rep works during a live client intake
call. It does **not** capture data: the notes come from the Teams call
transcription and follow-up email. The page's only job is to make sure the
rep has *asked* everything needed to write the job order afterwards.

Picking a role surfaces an explainer plus the questions worth asking for
that role. Every job order also carries a fixed block (work model, address,
start date, interview process, pay rate, contract length, C2C/1099).

A **reference rail** on the right holds the job description or prior notes the
rep pastes in, so they can read them beside the checklist. It is reference
material only — see below.

There are also **downloadable copies** — a single-file HTML and a printable
PDF — for reps without reliable internet. See the note under Conventions.

This repo was forked from [RHJOForm](https://github.com/davshe06/RHJOForm)
(the full long-form intake app). The role catalogs are inherited wholesale;
the wizard, the answer capture and the exports were removed.
**The parent repo is a separate project — do not edit it from here.**

## Stack

Vanilla JS, vanilla CSS, no build step, no dependencies, no framework. Open
`index.html` directly or `python3 -m http.server 8000`.

Keep it that way unless asked — the whole point is that a rep can open a file
and it works, and that it deploys to GitHub Pages as static files.

## Architecture

`app.js` is a **generic render engine**. It knows nothing about specific
roles; it renders whatever the catalogs register. Role knowledge lives
entirely in data.

Each `roles-*.js` is an IIFE registering into `window.FORMS`:

```js
window.FORMS.management = {
  id: "management",
  label: "Management Resources",
  business: "pts",        // which business tab hosts it (pts | tts)
  brand: APP_BRAND,
  common: COMMON,         // retained by the catalogs, no longer rendered
  roles: ROLES,
  roleOrder: ROLE_ORDER
};
```

The IIFE wrapper matters: every catalog declares top-level `COMMON`, `ROLES`,
`ROLE_ORDER`, so without it they collide.

Two-level nav: **business selector** (PTS / TTS) → **form toggle** (only shown
when a business hosts more than one form) → **role picker** → the checklist.

### What the page renders from a role config

| Field | Used for |
| --- | --- |
| `label`, `icon`, `tagline` | role picker card and sheet heading |
| `about` | the plain-language explainer under the title |
| `blurb` | the recruiter coaching note |
| `timePrompt` | the "top 3 priorities" checklist item |
| `focusAreas[]` | **one checklist item each** — label, `deepDive.intro` as the note, and up to two prompts |

`COMMON`, `stackCategories`, `specialists`, `profileRules`, `metrics` and
`backgrounds` are still present in the catalogs but are **not rendered**. They
are left in place deliberately: they are the source of truth if a question
ever needs promoting back onto the sheet.

### How prompts are chosen

`areaPrompts()` condenses each focus area's `deepDive.questions` (512 across
the corpus) down to two: the area's **opening framing question**, then the
first question that **drives a coaching tip** (detected by scanning the tip
`when` closures for `a.<id>` references). This keeps the catalogs' judgement
about what actually separates candidates without rendering the long form.

To change how much surfaces, change the `max` passed to `areaPrompts()` — not
the catalogs.

## Conventions

**It stays one page.** Every role currently renders 14–16 checklist items and
prints to a single A4 page (worst case ~985px against ~1030px usable). If you
add items, re-measure in print media before committing. The reference rail is
hidden in print (`@media print`), so pasted material never costs a page.

**No data capture.** Checkboxes store tick state only. Never add a summary or
an export — the transcript is the record.

The reference rail is the **one** text input, and it is deliberately inert:
the rep pastes context *in* to read it, and nothing reads it back out. It is
never collected, scored, printed or exported. Keep it that way — the moment
something consumes it, this is a capture form again.

**The rail must not re-render on input.** `render()` rebuilds the DOM, so a
re-render mid-keystroke drops the caret. `renderReference()`'s input handler
saves and returns; it never calls `render()`. The parent app hit this exact
bug, which is why its notes rail carries the same warning.

**The downloads are generated, never edited.** Two files in `offline/`,
both committed so Pages serves them next to `index.html`, which is where the
download links point:

| File | Built by | What it is |
| --- | --- | --- |
| `tdc-job-order-checklist.html` | `build-offline.js` | the whole app as one self-contained file |
| `TDC-Job-Order-Checklist.zip` | `build-app.js` | that file plus launchers — **the one to send people** |
| `TDC-Job-Order-Checklist.pdf` | `build-pdf.js` + `merge-pdf.py` | one page per role, bookmarked by catalog |

`npm run build` makes both. A GitHub Action
(`.github/workflows/build-downloads.yml`) rebuilds and commits them on every
push to `main` that touches the app, so they never drift.

**The downloads exist because many corporate networks block a raw `.html`
download, silently.** The zip is the answer to that: zips pass where `.html`
does not, and an `.exe` would be blocked harder still, which is why there is
no packaged desktop build.

**The zip's launchers open the page with `--app=`**, so it runs in a
chrome-less window — no tabs, no address bar, its own taskbar icon — using
the Edge or Chrome already installed. Nothing is installed by the zip.

Two things in `build-app.js` are load-bearing and easy to undo by accident:

- **The `.cmd` is converted to CRLF.** `cmd.exe` mis-parses LF-only batch
  files, and it fails obscurely rather than cleanly.
- **Staged files are pinned to a fixed mtime before zipping.** A zip records
  each entry's timestamp, so without this the archive differs on every build
  and CI re-commits it on every run.

The Windows launcher finds a browser with sequential `if exist`, not a `for`
list: `%ProgramFiles(x86)%` contains parentheses, which break a parenthesised
for-block in `cmd.exe` silently. Both launchers fall back to opening the page
normally when no Edge or Chrome is found.

The HTML builder parses `index.html` for its asset list rather than
hard-coding one, so adding a catalog stays a one-line change to the shell. It
exits non-zero if a referenced file is missing, or if an asset contains a
literal `</script>` or `</style>` that cannot be inlined.

The PDF builder renders every role through the app's own `@media print`
rules — so the print stylesheet is the PDF's layout, and breaking one breaks
the other. It renders all roles in **one** print pass: rendering them
separately embeds a font subset per page and quadruples the file (4.9 MB vs
1.2 MB), which matters because this gets emailed. `merge-pdf.py` fails loudly
if the rendered page count stops matching the role count, since that means a
sheet no longer fits one page and every bookmark after it would point at the
wrong page.

Both builders are ESM — `package.json` sets `"type": "module"`.

**Build tooling has dependencies; the app still has none.** `playwright` is a
devDependency and `merge-pdf.py` needs `pypdf`. Nothing ships to the browser:
`index.html` still loads plain files, and the offline copy is still inert HTML.

The committed PDF is ~1.2 MB of binary that git cannot delta-compress, so each
rebuild adds roughly that to history. Fine at this repo's rate of change; if it
ever becomes a problem, attach it to a release
(`/releases/latest/download/...` is a stable URL) instead of committing it.

**Nothing in the app may fetch at runtime.** No `fetch`, no ES modules, no
service worker, no CDN asset: the offline copy is a `file://` page with no
network, and any of those would break it. This is also why `localStorage` is
wrapped in try/catch everywhere — on `file://` some browsers refuse it, and
the checklist has to keep working without persistence rather than fail.

**Cache busting is mandatory.** `index.html` appends `?v=N` to every asset.
**Bump `N` on every deploy** — GitHub Pages sits behind a CDN and browsers cache
JS hard, so without a bump users keep running old code. This has bitten before.

**Storage keys are namespaced** `tdc-jo-checklist-*` (`-ticks`, `-theme`,
`-reference`). The reference text lives in its own key so clearing the
checklist never drops it, and so a long paste cannot blow the tick record's
storage quota.
RHJOForm and this app are both served from `davshe06.github.io`, and
`localStorage` is per-**origin**, not per-path. Never revert these to the
parent's keys.

**Verify in a real browser before committing.** Playwright is available at
`/opt/pw-browsers/chromium-1194/chrome-linux/chrome`; drive `file://` against
`index.html`, assert the behavior, and check `pageerror` + console errors are
empty. Syntax checks alone have missed real bugs here — the last two (an
`&amp;` rendering literally in a brand title, and a half-stripped curly quote)
were both invisible to `node --check`.

**Catalog strings are plain text, not HTML.** `app.js` renders via
`textContent`. Never put HTML entities (`&amp;`) in a catalog string — write
the literal character.

**Theming.** Colors are CSS custom properties. Light lives on bare `:root`; dark
is duplicated across `@media (prefers-color-scheme: dark)` and
`:root[data-theme="dark"]`, with `:root[data-theme="light"]` pinning light. The
active form is stamped on `<html>` as `data-form`, and per-business accents key
off it — Management Resources is red (`#ad0019`), Tech/Digital blue (`#2456d6`).
Never hard-code an accent color in a component; use the tokens (including
`--accent-ring` for focus rings) so both themes follow.

## Deployment

**GitHub Pages:** Settings → Pages → branch `main`, folder `/ (root)`.

`api/analyze.js` and `vercel.json` are left over from the long-form app's AI
analysis and are no longer referenced by the page.

## Commit trailer

```
Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
Claude-Session: <session url>
```

Never put a model identifier in code comments, PR titles/bodies, or any other
pushed artifact — commit trailers only.
