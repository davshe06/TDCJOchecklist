# TDC Job Order Checklist

A **one-page checklist** for staffing reps to work during a live client intake
call, forked from [RHJOForm](https://github.com/davshe06/RHJOForm).

It captures nothing. The notes come from the Teams call transcription and the
follow-up email — this page exists so the rep can confirm they asked
everything needed to write the job order afterwards.

Pick a business, pick a role, and you get:

- a plain-language explainer of what that role actually does,
- a recruiter coaching note on where the role varies,
- the questions worth asking for that role, drawn from the role catalogs,
- and the fixed block every job order needs — work model and address, start
  date, interview process, pay rate, contract length and conversion, C2C/1099.

Alongside it, a **reference rail** holds whatever the client sent beforehand —
paste the job description or prior notes and read them next to the checklist
instead of switching windows. It persists across reloads, role changes and
catalog switches, because it belongs to the job order being worked rather than
to the role that was picked.

Every role renders 14–16 items and prints to a single page. The reference rail
is not printed.

## Downloads

Two copies live in `offline/`, both linked from the page itself:

| File | What it is | Use it when |
| --- | --- | --- |
| `TDC-Job-Order-Checklist.zip` | the checklist plus a Windows and a macOS launcher (~94 KB) | you want to send it to someone — this is the one to share |
| `TDC-Job-Order-Checklist.pdf` | 37 pages — contents plus one page per role, bookmarked by catalog (~1.2 MB) | you want to print it, email it, or your network blocks `.html` downloads |
| `tdc-job-order-checklist.html` | the whole app inlined into one self-contained file (~359 KB) | you want the real interactive checklist with no internet |

The PDF carries the same content as the page — role explainer, coaching note,
role questions, universal block — minus the two things that only make sense on
screen: the reference rail and persisted ticks. The boxes print as boxes.

The zip's launchers open the page in a chrome-less window — no tabs, no
address bar, its own taskbar icon — using the Edge or Chrome already on the
machine. Nothing is installed, and if a launcher does not work the `.html`
inside still opens normally in a browser.

All three are generated, never hand-edited:

```
npm install          # playwright, for the PDF render
pip install pypdf    # for the PDF merge
npm run build        # all three; or build:offline / build:app / build:pdf
```

A GitHub Action rebuilds and commits them on every push to `main` that touches
the app, so they cannot drift from the hosted version.

Because the offline copy runs from a `file://` URL with no network, the app
must never `fetch`, use ES modules, a service worker, or a CDN asset. Tick
state and the reference text use `localStorage`, which a few browsers refuse
on `file://` — every call is wrapped in try/catch, so the worst case is that
the downloaded copy forgets ticks between reloads rather than breaking.

## Running it

There is no build step. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

For GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `/ (root)`.

## Layout

| File | Purpose |
| --- | --- |
| `index.html` | Page shell; loads the catalogs, then the engine |
| `app.js` | Generic render engine — nav, role picker, checklist, theming |
| `styles.css` | Styling, including light/dark and per-business accents, and the print rules |
| `roles-management.js` | Management Resources catalog (PTS) — 14 roles |
| `roles-tech.js` | Tech & Engineering catalog (TTS) — 13 roles |
| `roles-digital.js` | Digital & Marketing catalog (TTS) — 9 roles |
| `build-offline.js` | Generates the single-file offline copy |
| `build-app.js` | Packages that file with launchers into the sendable zip |
| `launcher/` | The Windows and macOS launchers, and the README that ships in the zip |
| `build-pdf.js` | Renders the PDF, one page per role |
| `merge-pdf.py` | Merges the PDF and adds bookmarks |
| `offline/` | The generated downloads (committed, served by Pages) |

`api/analyze.js` and `vercel.json` are left over from the long-form app and are
no longer referenced by the page.

### How the forms are wired

Each `roles-*.js` file is an IIFE that registers itself into `window.FORMS`:

```js
window.FORMS.management = {
  id: "management",
  label: "Management Resources",
  business: "pts",          // which business selector tab hosts it
  brand: APP_BRAND,
  common: COMMON,           // retained, no longer rendered
  roles: ROLES,
  roleOrder: ROLE_ORDER
};
```

`app.js` is generic: it reads whatever is registered and renders it. To add or
remove a catalog, add or delete the file and its `<script>` tag — no engine
changes needed.

### How the checklist is built

Each role contributes one item per **focus area**, plus its "top 3 priorities"
prompt. For each area the app shows the area's framing question and one
question that drives a coaching tip in the catalog, so the checklist keeps the
decision-tree's judgement about what separates candidates without asking all
512 drill-down questions the long form contained.

The catalogs still hold that full depth (`COMMON`, `stackCategories`,
`profileRules`, `metrics`, `backgrounds`). Nothing was deleted from them — they
are the source if a question needs promoting back onto the sheet.

## Storage

Tick state, theme and the reference text are kept in `localStorage` under
`tdc-jo-checklist-*` (`-ticks`, `-theme`, `-reference`) so they do **not**
collide with RHJOForm, which shares the `davshe06.github.io` origin.

No answers are stored, because none are collected. The reference text is the
one thing typed into the page, and nothing reads it back out — it is not
scored, printed or exported.

## Cache busting

`index.html` appends `?v=N` to every asset. Bump `N` on each deploy so browsers
and the GitHub Pages CDN fetch fresh files instead of serving a stale copy.
