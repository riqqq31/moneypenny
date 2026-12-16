# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS, and vanilla JavaScript modules built with Vite. No framework, no
backend, no runtime third-party libraries. Five pages — `index.html` (board),
`add.html` (entry), `week.html` (weekly review and Regret Coach), `belajar.html`
(literasi keuangan: lessons, tests, quests, simulator, profile), and
`settings.html` (notification settings and calendar download) — with shared
components under `src/`. Deploys to any static host (Vercel, Netlify, GitHub Pages).

## Users

One person: the owner of the app. No accounts, no sharing, no other roles.

Two distinct contexts, both confirmed:

- **At the point of payment, on a phone, standing, one-handed.** One transaction is
  entered in a few seconds. The Board is the landing view, but Add is always one tap away
  in the footer; the entry page opens with the amount focused and the numeric keyboard up.
- **At the end of the week, on a desktop.** The weekly review is read and regret tags
  are applied. Comparatively patient, scanning, comparing.

## Product Purpose

Turn a monthly budget into hit points. Spend under it and the leftover becomes XP
when the month closes; overspend and HP (and the streak) take the hit. The point is
not bookkeeping for its own sake: it is to make this month's spending feel like it
has a consequence in the next.

Success means the owner opens it at the moment of paying without dreading it, and the
weekly review names spending they regret rather than just totalling it.

Alongside the budget loop, `belajar.html` carries a local-only financial-literacy
layer for students: short lessons surfaced by the ledger, a pre/post-test score,
weekly quests, profile-based lesson ordering, and a paylater installment
simulator. Lessons and quiz items are drawn from six journal articles kept in
`materi/`; coach tips remain placeholders pending validation.

## Positioning

The monthly budget is treated as a life bar rather than a category total. Overspending
costs HP and breaks a streak; finishing under pays XP. Every transaction also carries a
regret tag, so the weekly review answers "which of this money do I wish I had back"
instead of only "how much did I spend". A spreadsheet or a standard expense tracker
cannot reproduce that loop because it has no cost for the month and no verdict on a
purchase.

## Operating Context

- Entered on a phone at a counter, often one-handed, and reviewed on a desktop later.
  Responsiveness is not cosmetic: the two contexts have different priorities.
- Five pages share one document shell and component library: Board (HP, this month,
  budget, data), Add (the entry form), Week (trailing seven days and Regret Coach),
  Belajar (lessons, tests, quests, simulator, profile), and Pengaturan
  (notification settings). Each page is its own static HTML entry with relative
  links; on phones the nav tabs become a two-column control below the header, on
  desktop they stay in the header.
- Money is rupiah (IDR). All amounts are whole rupiah. Display formatting is `id-ID`.
- No network dependency at runtime. Everything works offline by virtue of being local.
- Data lives only in this browser's `localStorage` under `budget-hp.v1`. Export to a
  JSON file is the only backup and the only way to move devices; import restores it.
  Older backups without the newer optional blocks load with safe defaults.
- The owner may not open the app for several days at a stretch. Missed days must be
  handled without punishing the user retroactively.
- A month boundary closes the month: leftover budget becomes XP, the streak advances,
  and the new month starts with a bar only once its budget is set.

## Capabilities and Constraints

Confirmed rules:

- `HP this month` = `monthly budget for that month - total spending in that month`; it
  may go negative.
- Monthly XP = `0` when HP <= 0, otherwise
  `clamp(round(HP / monthly budget * 100), 1, 100)`, awarded once when the month closes.
- `dailyAllowance` = `floor(monthly budget / number of days in that month)`. It is
  guidance only — the week strip's over marker, the charts' allowance rule and day bars,
  and the "safe to spend per day" line — never the HP value.
- Level thresholds are cumulative and rising: 100 / 300 / 600 / 1,000 / 1,500 XP
  (100 XP per level step, growing by 100 each level).
- The streak advances for every closed month that ended under budget and resets on a
  closed month at or over budget. Months with no budget set are skipped entirely.
- Monthly budgets are stored per month (`YYYY-MM`), so past months stay correct.
- Transactions may be backdated. XP already awarded for a closed month is never
  recomputed.
- Regret tags: `worth` / `neutral` / `regret` / `null`.
- Weekly review covers the trailing 7 days including today, and shows total spend, the
  share of transactions tagged regret, and the category with the largest regret amount.
- Literasi keuangan (fase 1): pre-test dan post-test dengan satu set soal yang sama,
  materi topik mahasiswa (termasuk waspada pinjol ilegal, paylater, investasi bodong),
  dan skor literasi (Pemula 0–39, Menengah 40–69, Mahir 70–100) yang terpisah dari
  level XP. Post-test hanya dibuka setelah minimal 5 materi dibaca dan 14 hari sejak
  pre-test. Materi dan soal diambil dari artikel jurnal dan dokumen OJK di folder `materi/`
  dengan kutipan tersimpan di `source`; saran Regret Coach masih placeholder.
- In-app notifications (fase 2): one dismissible banner on the Board at most once per
  day, computed when the app opens, in priority order `hp`, `jatah`, `streak`,
  `akhir-bulan`, `review`, `quest`, `harian`, each with its own cooldown. Budget-based
  kinds are skipped when the month has no budget; banner text never includes a
  currency amount. Pengaturan has per-kind toggles, HP thresholds (default 50/20/0%),
  and a daily reminder time (default 20:00). No web push or background notifications.
- Calendar reminder (fase 2): Pengaturan downloads a `VCALENDAR` 2.0 `.ics` with one
  daily floating-time event "Catat pengeluaran hari ini" and a display alarm. Changing
  the reminder time does not edit previously downloaded events.
- Weekly quests (fase 2): Monday–Sunday, resetting each week. Four quests (`no-spend`,
  `review-tags`, `sisihkan-10`, `cek-langganan`); claiming gives 5 XP, with at most two
  XP claims per week and later claims still marked done without XP. Quest claims are
  the only new XP source; reading lessons and taking tests give no XP.
- Regret Coach (fase 2): section on Week over the trailing 28 days using only tagged
  transactions. Fewer than 5 tagged shows a tagging invitation; otherwise up to three
  insights in order: top regret category (at least 2 regret purchases), regret nominal
  share of tagged spending, weekend vs weekday regret-rate gap of at least 20 points,
  and trend against the previous 28 days when that period also has at least 5 tagged.
  Each insight includes a placeholder tip labelled "Example, not validated". Nothing
  is stored.
- Paylater installment simulator (fase 3): only on `belajar.html?tool=cicilan`. Inputs
  are price, tenor 1–24 months, flat monthly interest entered by the user (no default
  rate), and a one-time admin fee; `total = price + price × monthlyRate × tenor +
  admin`, with the monthly installment rounded up to whole rupiah. Shows monthly
  payment, total paid, difference from the cash price, and share of this month's
  budget when a budget exists. It states the calculation is flat and provider terms
  can differ; invalid input shows messages, never `NaN`; nothing is stored. The
  `paylater` lesson links to it.
- Student profile (fase 3): onboarding before the pre-test when no profile exists;
  skippable and editable from Belajar. Two questions: money source (`kiriman`,
  `beasiswa`, `kerja`, `campuran`) and housing (`kos`, `rumah`). Used only for lesson
  order: `kos` puts `kos-kuota` first; `kiriman` or `beasiswa` puts
  `budgeting-kiriman` next. It does not change score, triggers, or budget; users who
  already took the pre-test are not forced to fill it.
- The Board's "This month" section shows three read-only views of the current month:
  a daily-spend line through today with a dashed daily allowance, a category donut
  with a fixed muted pigment per category plus an amount/share legend, and a
  Monday-first calendar with each date's spend,
  over-allowance mark, and today marker. Charts cover the current month only, are static,
  and stay visible with empty axes plus a one-line note when nothing has been spent in that
  month (naming the latest month that does have purchases). They do not replace the HP bar,
  zone ramp, week strip, or regret ramp.

Explicit constraints:

- Five static pages sharing one component library. No service worker, no manifest, not
  installable as a PWA. No web push or background browser notifications; notices are
  in-app only.
- No backend, no accounts, no leaderboard, no extra chart types, and no recurring bills.
- No charts library, no icon library, no CSS framework, no web fonts from a CDN. The
  month charts are hand-built SVG, HTML tables, and the existing chalk styles.
- No analytics, no network calls.
- Lesson and quiz content comes from the six journal articles in `materi/` and keeps
  its citations in `source`; coach tips remain placeholders. No invented financial
  facts, interest rates, testimonials, or OJK quotes.

Undecided:

- The app's name. "Budget HP" is a working title only and must live in one place in the
  code so it can be changed without a search-and-replace through the UI.
- Whether synthetic demo data is used for visual verification.

## Brand Commitments

- All page copy is Indonesian. HP and XP stay as game vocabulary; "streak" is written
  as "rentetan". Coach tips are Indonesian placeholders.
- The game framing is binding: HP, XP, level, and rentetan are the product's vocabulary
  and may not be softened into generic progress bars or "savings goals".
- Currency stays IDR.
- No invented financial claims, testimonials, benchmarks, or user counts.

## Evidence on Hand

None. There are no real users, testimonials, press, screenshots, or historical data.
Any demonstration data authored for verification must be labelled synthetic.

## Product Principles

1. **The bar is the product.** HP is the first thing read, at a glance, before any list.
2. **Fast in, honest out.** Entering a purchase must never cost more taps than the
   purchase's consequence is worth; the review must never flatter.
3. **No punishment for absence.** Forgetting to open the app is not a financial failure.
4. **Regret is data, not shame.** The review reports patterns and names categories; it
   never scolds the owner.
5. **Local and portable.** The data belongs to the browser, and the exit door (export)
   is always visible.
