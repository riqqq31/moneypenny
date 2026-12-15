/* Budget HP — Regret Coach ringan (F8).
   Fungsi murni: tanggal dan ledger berasal dari argumen, tanpa store/UI.
   Jendela 28 hari terakhir; hanya transaksi bertag yang dihitung. */
import { CAT_LABEL } from './config.js';
import { addDays, isDateKey, parseKey, todayKey } from './date.js';
import { COACH_TIPS } from '../content/coach.js';

export const COACH_WINDOW_DAYS = 28;
export const COACH_MIN_TAGGED = 5;
export const COACH_WEEKEND_DIFF_POINTS = 20;
export const COACH_MAX_INSIGHTS = 3;
export const COACH_TOP_CATEGORY_MIN_REGRET = 2;

const TAG_VALUES = new Set(['worth', 'neutral', 'regret']);

function isTagged(tx) {
  return TAG_VALUES.has(tx.regretTag);
}

function isRegret(tx) {
  return tx.regretTag === 'regret';
}

function txsInWindow(db, from, to) {
  return (db.transactions || []).filter((t) => t.date >= from && t.date <= to);
}

function summarize(txs) {
  let tagged = 0;
  let regretCount = 0;
  let total = 0;
  let regretAmount = 0;

  txs.forEach((t) => {
    if (!isTagged(t)) return;
    tagged += 1;
    total += t.amount;
    if (isRegret(t)) {
      regretCount += 1;
      regretAmount += t.amount;
    }
  });

  const regretPct = tagged ? Math.round((regretCount / tagged) * 100) : 0;
  const regretNominalPct = total > 0 ? Math.round((regretAmount / total) * 100) : 0;
  return { tagged, regretCount, total, regretAmount, regretPct, regretNominalPct };
}

function isWeekend(dateKey) {
  const day = parseKey(dateKey).getDay(); /* 0 = Minggu, 6 = Sabtu */
  return day === 0 || day === 6;
}

function topCategory(txs, summary) {
  if (summary.regretAmount <= 0) return null;
  const byCat = {};
  txs.forEach((t) => {
    if (!isTagged(t) || !isRegret(t)) return;
    if (!byCat[t.category]) byCat[t.category] = { count: 0, amount: 0 };
    byCat[t.category].count += 1;
    byCat[t.category].amount += t.amount;
  });

  const ranked = Object.keys(byCat)
    .filter((cat) => byCat[cat].count >= COACH_TOP_CATEGORY_MIN_REGRET)
    .sort((a, b) => {
      if (byCat[b].amount !== byCat[a].amount) return byCat[b].amount - byCat[a].amount;
      if (byCat[b].count !== byCat[a].count) return byCat[b].count - byCat[a].count;
      return a < b ? -1 : a > b ? 1 : 0;
    });

  if (!ranked.length) return null;
  const cat = ranked[0];
  const label = CAT_LABEL[cat] || cat;
  return {
    id: 'top-category',
    category: cat,
    label,
    regretCount: byCat[cat].count,
    amount: byCat[cat].amount,
    sharePct: Math.round((byCat[cat].amount / summary.regretAmount) * 100)
  };
}

function weekendDiff(txs) {
  let weekendCount = 0;
  let weekendRegret = 0;
  let weekdayCount = 0;
  let weekdayRegret = 0;

  txs.forEach((t) => {
    if (!isTagged(t)) return;
    if (isWeekend(t.date)) {
      weekendCount += 1;
      if (isRegret(t)) weekendRegret += 1;
    } else {
      weekdayCount += 1;
      if (isRegret(t)) weekdayRegret += 1;
    }
  });

  if (!weekendCount || !weekdayCount) return null;
  const weekendPct = Math.round((weekendRegret / weekendCount) * 100);
  const weekdayPct = Math.round((weekdayRegret / weekdayCount) * 100);
  const diffPts = weekendPct - weekdayPct;
  if (Math.abs(diffPts) < COACH_WEEKEND_DIFF_POINTS) return null;

  return {
    id: 'weekend-diff',
    weekendPct,
    weekdayPct,
    diffPts,
    weekendCount,
    weekdayCount
  };
}

function trend(current, previous) {
  if (previous.tagged < COACH_MIN_TAGGED) return null;
  return {
    id: 'trend',
    currentPct: current.regretPct,
    previousPct: previous.regretPct,
    diffPts: current.regretPct - previous.regretPct,
    previousTagged: previous.tagged
  };
}

function withTip(insight) {
  return { ...insight, tip: COACH_TIPS[insight.id] };
}

/* Insight untuk jendela 28 hari yang berakhir pada `today`.
   Kembalikan { ready, taggedCount, untaggedCount, insights }. */
export function coachInsights(db, today = todayKey()) {
  if (!db || !isDateKey(today)) {
    return { ready: false, taggedCount: 0, untaggedCount: 0, insights: [] };
  }

  const from = addDays(today, -(COACH_WINDOW_DAYS - 1));
  const currentTxs = txsInWindow(db, from, today);
  const current = summarize(currentTxs);

  if (current.tagged < COACH_MIN_TAGGED) {
    const untaggedCount = currentTxs.filter((t) => !isTagged(t)).length;
    return {
      ready: false,
      taggedCount: current.tagged,
      untaggedCount,
      insights: []
    };
  }

  const prevTo = addDays(today, -COACH_WINDOW_DAYS);
  const prevFrom = addDays(today, -(COACH_WINDOW_DAYS * 2 - 1));
  const previous = summarize(txsInWindow(db, prevFrom, prevTo));

  const candidates = [
    topCategory(currentTxs, current),
    {
      id: 'regret-share',
      pct: current.regretNominalPct,
      regretAmount: current.regretAmount,
      total: current.total,
      regretCount: current.regretCount,
      taggedCount: current.tagged
    },
    weekendDiff(currentTxs),
    trend(current, previous)
  ].filter(Boolean);

  return {
    ready: true,
    taggedCount: current.tagged,
    untaggedCount: currentTxs.filter((t) => !isTagged(t)).length,
    insights: candidates.slice(0, COACH_MAX_INSIGHTS).map(withTip)
  };
}
