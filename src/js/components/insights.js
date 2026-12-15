/* Budget HP — this-month insights: one pass over the month, three charts. */

import { CATEGORIES } from '../core/config.js';
import {
  dayOfMonth,
  daysInMonth,
  monthKey,
  monthLabel,
  monthName,
  todayKey
} from '../core/date.js';
import { fmt, fmtShort } from '../core/format.js';
import { dailyBudget, latestSpendMonth } from '../core/rules.js';
import { db } from '../core/store.js';
import { $ } from '../ui/dom.js';
import { renderCalendar } from './charts/calendar.js';
import { renderDonut } from './charts/donut.js';
import { renderLine } from './charts/line.js';

/* One pass over the month: per-day totals, per-category totals, peaks. */
export function monthData(ledger, mk) {
  const n = daysInMonth(mk);
  const byDay = [];
  for (let i = 0; i <= n; i++) byDay[i] = 0;
  const byCat = {};
  CATEGORIES.forEach((c) => {
    byCat[c[0]] = 0;
  });

  let count = 0;
  ledger.transactions.forEach((t) => {
    if (monthKey(t.date) !== mk) return;
    byDay[dayOfMonth(t.date)] += t.amount;
    byCat[t.category] = (byCat[t.category] || 0) + t.amount;
    count++;
  });

  let total = 0;
  let peak = 0;
  let peakDay = 0;
  for (let d = 1; d <= n; d++) {
    total += byDay[d];
    if (byDay[d] > peak) {
      peak = byDay[d];
      peakDay = d;
    }
  }

  const allow = dailyBudget(ledger, mk);
  let over = 0;
  if (allow !== null) {
    for (let o = 1; o <= n; o++) if (byDay[o] > allow) over++;
  }

  return {
    days: n,
    byDay,
    byCat,
    count,
    total,
    peak,
    peakDay,
    allow,
    over
  };
}

export function renderInsights() {
  const lineHost = $('chart-line');
  if (!lineHost) return;

  const today = todayKey();
  const mk = monthKey(today);
  const data = monthData(db, mk);
  const charts = $('charts');
  const empty = $('insights-empty');
  const note = $('insights-note');
  const allowKey = $('line-allow');

  $('insights-month').textContent = monthLabel(mk);

  /* The charts stay on screen even in an empty month: their axes show what
     will be filled, so the section never looks like a missing feature. */
  charts.hidden = false;

  if (data.total) {
    empty.hidden = true;
    note.innerHTML = summary(mk, data);
  } else {
    empty.hidden = false;
    empty.innerHTML = emptyState(mk, data, db);
    note.innerHTML = '';
  }

  allowKey.hidden = data.allow === null;
  if (data.allow !== null) allowKey.textContent = 'alokasi ' + fmtShort(data.allow);

  renderLine(lineHost, mk, data, today);
  renderDonut($('chart-donut'), $('donut-legend'), $('donut-center'), data);
  renderCalendar($('chart-calendar'), mk, data);
}

function summary(mk, data) {
  const bits = [
    '<b>' + data.count + '</b> transaksi',
    '<b>' + fmt(data.total) + '</b> terpakai'
  ];
  if (data.peakDay) {
    bits.push('tertinggi <b>' + fmt(data.peak) + '</b> pada ' + data.peakDay + ' ' + monthName(mk));
  }
  if (data.over) {
    bits.push(
      '<span class="bad">' +
        data.over +
        ' hari lewat alokasi</span>'
    );
  }
  if (data.allow === null) bits.push('tanpa budget, jadi tanpa alokasi');
  return bits.join(' · ');
}

/* An empty month is either unstarted or being looked at in the wrong month;
   naming the month that does have purchases answers "where did my data go?". */
function emptyState(mk, data, ledger) {
  const other = latestSpendMonth(ledger, mk);
  if (other) {
    return (
      'Belum ada pengeluaran di ' +
      monthLabel(mk) +
      '. Pengeluaran terakhir ada di <b>' +
      monthLabel(other) +
      '</b> — grafik ini menampilkan satu bulan sekaligus.'
    );
  }
  return data.allow === null
    ? 'Belum ada pengeluaran di ' +
        monthLabel(mk) +
        '. <b>Atur budget</b> dan tambah pengeluaran untuk mengisi grafik ini.'
    : 'Belum ada pengeluaran di ' + monthLabel(mk) + '. <b>Tambah pengeluaran</b> dan grafik akan terisi.';
}
