# Architecture

Budget HP is five static pages sharing one small component library. There is no
framework and no backend: the browser holds the data, and the build only bundles
what is already plain JavaScript and CSS.

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Pages | `src/js/pages/*.js` | Vite entry points. Boot the page, read the URL, render, wire navigation. |
| Components | `src/js/components/**` | Render one piece of UI and report back through callbacks. No routing. |
| Content | `src/js/content/**` | Lesson bodies and quiz items sourced from journal articles; coach tips placeholder. Imports nothing. |
| UI helpers | `src/js/ui/**` | DOM access, announcements, page boot, query-string helpers. |
| Core | `src/js/core/**` | Constants, dates, formatting, storage validation, pure feature rules, the store. |
| Styles | `src/css/**` | Tokens, base, layout, one file per component, responsive rules last. |

Dependencies point downward only: pages import components, components import
core and ui, core imports nothing from the UI. `core/rules.js` and the other rule
modules never import the store; they take the ledger and dates as arguments.

## Data flow

```
localStorage ──load()──► store.db ──► rules (pure) ──► components ──► DOM
                              ▲                                        │
                              └──────── commit() / replace() ◄─────────┘
                                      tick + save
```

- `core/store.js` exports `db` as a **live ES module binding**. Importers always
  read the current object; `replace()` swaps it after an import.
- Mutations happen in components (`entry-form`, `week` tags, `budget`), then call
  `commit()` from the store. `commit()` runs `tick(db)` and persists.
- `core/rules.js` never imports the store. Every function takes the ledger it
  reads (`budgetFor(db, mk)`), which keeps the rules testable in Node.

## Page lifecycle

1. The page module calls `boot({ page, title })` from `ui/boot.js`. This sets the
   title, fills `[data-app-name]`, marks the current nav link, runs the
   month-closing `tick`, and renders the header stats.
2. The page reads its query string with `ui/url.js` and renders its components.
3. Transient flags (`?added`, `?deleted`) are announced once and then removed
   with `history.replaceState`.

There is no global application state. The selected week day, the edit target,
and the "just added" highlight all live in the URL or in a page-local variable.

## URLs

| Page | Parameters | Notes |
| --- | --- | --- |
| `index.html` | `added`, `deleted`, `#budget` | `added` highlights a line and announces it, then is consumed. |
| `add.html` | `id`, `from=week`, `day` | `id` opens the edit mode; `from=week` returns to the week page after saving. |
| `week.html` | `day` | Rewritten with `replaceState` when another day is selected. |
| `belajar.html` | `id`, `quiz=pre\|post`, `tool=cicilan` | `id` opens a lesson, `quiz` runs a test, `tool=cicilan` opens the simulator; no params shows the lesson list. |
| `settings.html` | — | Notification toggles, HP thresholds, reminder time, and `.ics` download. |

Links are relative (`add.html`, `index.html#budget`) so the same build works at a
domain root and under a GitHub Pages project path.

## Storage

One key, `budget-hp.v1`, holding:

```json
{
  "version": 1,
  "settings": { "startDate": "2026-11-16", "budgets": { "2026-11": 3100000 } },
  "transactions": [
    {
      "id": "m3k9-4f2a1c",
      "amount": 25000,
      "category": "food",
      "note": "warung",
      "date": "2026-11-16",
      "regretTag": "worth",
      "createdAt": 1763270400000
    }
  ],
  "game": { "xp": 120, "streak": 2, "longestStreak": 3, "lastProcessedMonth": "2026-10" },
  "learning": {
    "pre": null,
    "post": null,
    "lessons": {},
    "lastShownDate": null,
    "preInviteDismissedAt": null
  },
  "notif": {
    "enabled": { "hp": true, "jatah": true, "streak": true, "akhir-bulan": true, "review": true, "quest": true, "harian": true },
    "hpThresholds": [50, 20, 0],
    "reminderTime": "20:00",
    "shown": {},
    "last": null
  },
  "quests": { "claims": [] },
  "profile": null
}
```

`core/storage.js#normalize` is the only place that trusts imported data. It
validates months, transactions and counters, and produces defaults when the file
is missing or malformed. The optional `learning`, `notif`, `quests`, and
`profile` blocks are added with safe defaults for old backups; a corrupted block
is reset on its own, so transactions, budgets, game data, and the other blocks
are never lost. The export format is the same object, so old backups keep
working.

## Feature rules

All rule modules in `src/js/core/` are pure and testable in Node:

- `rules.js`: HP, monthly XP, levels, daily allowance, and monthly scoring.
- `literacy.js`: pre/post-test score, literacy level, post-test requirements,
  contextual lesson triggers, and cooldowns. Constants live in `config.js`.
- `notices.js`: in-app notification priority, cooldowns, and message text
  (no currency amounts).
- `quests.js`: weekly quest status and XP claims (Monday–Sunday, 5 XP, at most
  two XP claims per week).
- `coach.js`: 28-day Regret Coach insights from tagged transactions only; tips
  come from `content/coach.js` and are marked placeholder.
- `simulator.js`: flat-rate installment math with validation; never stored.
- `profile.js`: profile normalization and lesson ordering.
- `ics.js`: daily calendar reminder file builder.

Regret Coach and the simulator do not persist anything. Lesson and quiz content
is sourced from the journal articles in `materi/`; coach tips remain placeholders.

## Game rules

- `hpThisMonth = budget - spendInMonth`; it may go negative.
- A closed month banks `xpForMonth(leftover, budget)`: the leftover percentage,
  clamped to 1–100 (one level step per perfect month).
- `levelInfo(xp)` follows `level = floor((1 + sqrt(1 + 0.08·xp)) / 2)`, with
  thresholds `50·(n−1)·n` and `50·n·(n+1)`.
- `tick(db)` scores every completed month that has a budget and has not been
  scored, advancing `lastProcessedMonth`. A fresh ledger starts at the previous
  month so legacy XP is not rescored.

## Adding a page

1. Create `pages/<name>.js` calling `boot({ page: '<name>', title: '…' })`.
2. Create `<name>.html` at the repository root with the shared partials and a
   `<script type="module" src="/src/js/pages/<name>.js">`.
3. Register it in `vite.config.js` under `build.rollupOptions.input`.
4. Add `body.page-<name>` rules to `src/css/responsive.css` if the layout
   differs, and a nav link with `data-nav="<name>"` if it belongs in the tabs.

## Adding a chart

Charts live in `components/charts/` and receive already-computed data from
`components/insights.js`. Keep them stateless: take a host element and numbers,
draw, return nothing. Add the markup to `index.html` and the CSS to
`components/insights.css`.

## CSS

`src/css/main.css` imports the modules in cascade order; there is no preprocessor.
Tokens are plain custom properties in `tokens.css`. Component files follow the
markup order, and all media queries live in `responsive.css` so breakpoints can
be reviewed together. Page-specific layout is keyed on `body.page-board`,
`body.page-add`, `body.page-week`, `body.page-belajar`, and `body.page-settings`.
The nav tabs stay visible on desktop and become a two-column control below 720px.

## Testing

`npm test` runs `node --test` against the pure modules: date math, formatting,
game rules, storage normalization, literacy rules, notifications, `.ics` output,
quests, Regret Coach, simulator, and profile ordering. Components are thin DOM
writers, so they are covered end to end instead: `npm run test:smoke` drives the
built site in headless Chrome/Edge with CDP (board render, add, edit, delete,
week selection, settings saves, quest claims, Regret Coach, profile onboarding
and lesson order, simulator, paylater link, legacy backup import through the
file input, 320/390/1024/1280 layouts, and console errors) and writes
screenshots to `tooling/smoke/output/`.

## Conventions

- ES modules, named exports, no default exports.
- Two-space indent, single quotes, semicolons; Prettier owns JS/JSON formatting.
- CSS stays hand-tuned, one rule per line, and is excluded from Prettier.
- Comments explain intent or a constraint, not the syntax.
