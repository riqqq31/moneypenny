import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coachInsights } from '../src/js/core/coach.js';
import { COACH_TIPS } from '../src/js/content/coach.js';

const TODAY = '2026-12-15'; /* Selasa; jendela 28 hari: 2026-11-18 s.d. 2026-12-15 */

let seq = 0;
function tx(date, amount, regretTag = null, category = 'other') {
  seq += 1;
  return { id: 't' + seq, amount, category, note: '', date, regretTag, createdAt: seq };
}

function dbWith(transactions = []) {
  return {
    version: 1,
    settings: { startDate: '2026-10-01', budgets: { '2026-12': 5000000 } },
    transactions,
    game: { xp: 0, streak: 0, longestStreak: 0, lastProcessedMonth: '2026-11' },
    learning: {
      pre: null,
      post: null,
      lessons: {},
      lastShownDate: null,
      preInviteDismissedAt: null
    },
    notif: {
      enabled: {
        hp: true,
        jatah: true,
        streak: true,
        'akhir-bulan': true,
        review: true,
        quest: true,
        harian: true
      },
      hpThresholds: [50, 20, 0],
      reminderTime: '20:00',
      shown: {},
      last: null
    },
    quests: { claims: [] }
  };
}

test('kurang dari 5 transaksi bertag → ajakan memberi tag, tanpa insight', () => {
  const db = dbWith([
    tx('2026-12-09', 10000, 'worth', 'food'),
    tx('2026-12-10', 10000, 'neutral', 'food'),
    tx('2026-12-11', 10000, 'regret', 'food'),
    tx('2026-12-14', 10000, 'worth', 'food'),
    tx('2026-12-14', 50000, null, 'food'),
    tx('2026-12-15', 50000, null, 'food')
  ]);
  const res = coachInsights(db, TODAY);
  assert.equal(res.ready, false);
  assert.equal(res.taggedCount, 4);
  assert.equal(res.untaggedCount, 2);
  assert.deepEqual(res.insights, []);
});

test('5 transaksi bertag siap; transaksi tanpa tag dan di luar jendela diabaikan', () => {
  const db = dbWith([
    tx('2026-12-14', 400000, 'worth', 'food'),
    tx('2026-12-14', 400000, 'worth', 'food'),
    tx('2026-12-11', 400000, 'neutral', 'food'),
    tx('2026-12-10', 400000, 'worth', 'food'),
    tx('2026-12-09', 100000, 'regret', 'food'),
    tx('2026-12-14', 999000, null, 'food') /* tanpa tag: diabaikan */,
    tx('2026-11-17', 999000, 'regret', 'food') /* di luar jendela 28 hari */
  ]);
  const res = coachInsights(db, TODAY);
  assert.equal(res.ready, true);
  assert.equal(res.taggedCount, 5);
  assert.equal(res.untaggedCount, 1);
  assert.equal(res.insights.length, 1);

  const share = res.insights[0];
  assert.equal(share.id, 'regret-share');
  assert.equal(share.pct, 6); /* 100rb / 1,7jt */
  assert.equal(share.regretAmount, 100000);
  assert.equal(share.total, 1700000);
  assert.equal(share.regretCount, 1);
});

test('insight 1: kategori dengan porsi regret terbesar, minimal 2 transaksi regret', () => {
  const db = dbWith([
    tx('2026-12-14', 500000, 'regret', 'food') /* hanya 1 regret → tidak memenuhi syarat */,
    tx('2026-12-14', 100000, 'regret', 'shopping'),
    tx('2026-12-12', 100000, 'regret', 'shopping'),
    tx('2026-12-12', 50000, 'regret', 'fun'),
    tx('2026-12-13', 50000, 'regret', 'fun'),
    tx('2026-12-14', 100000, 'worth', 'food')
  ]);
  const res = coachInsights(db, TODAY);
  const top = res.insights.find((i) => i.id === 'top-category');
  assert.ok(top);
  assert.equal(top.category, 'shopping');
  assert.equal(top.label, 'Belanja');
  assert.equal(top.regretCount, 2);
  assert.equal(top.amount, 200000);
  assert.equal(top.sharePct, 25); /* 200rb dari total regret 800rb */
  assert.equal(res.insights[0].id, 'top-category');
});

test('insight 1 tidak muncul kalau tidak ada kategori dengan minimal 2 transaksi regret', () => {
  const db = dbWith([
    tx('2026-12-09', 500000, 'regret', 'shopping'),
    tx('2026-12-10', 100000, 'worth', 'food'),
    tx('2026-12-11', 100000, 'neutral', 'food'),
    tx('2026-12-14', 100000, 'worth', 'fun'),
    tx('2026-12-15', 100000, 'worth', 'bills')
  ]);
  const res = coachInsights(db, TODAY);
  assert.equal(
    res.insights.some((i) => i.id === 'top-category'),
    false
  );
  assert.equal(res.insights[0].id, 'regret-share');
});

test('insight 2: porsi nominal regret dari total belanja bertag', () => {
  const db = dbWith([
    tx('2026-12-09', 100000, 'regret', 'food'),
    tx('2026-12-10', 100000, 'worth', 'food'),
    tx('2026-12-11', 100000, 'worth', 'food'),
    tx('2026-12-14', 100000, 'neutral', 'food'),
    tx('2026-12-15', 100000, 'worth', 'food')
  ]);
  const res = coachInsights(db, TODAY);
  const share = res.insights.find((i) => i.id === 'regret-share');
  assert.ok(share);
  assert.equal(share.pct, 20);
  assert.equal(share.regretAmount, 100000);
  assert.equal(share.total, 500000);
});

test('insight 3: akhir pekan vs hari kerja, tampil kalau beda ≥ 20 poin', () => {
  /* Akhir pekan: 2/5 regret = 40%. Hari kerja: 1/5 regret = 20%. Beda 20 poin. */
  const db = dbWith([
    tx('2026-12-12', 10000, 'regret', 'shopping') /* Sabtu */,
    tx('2026-12-13', 10000, 'regret', 'food') /* Minggu */,
    tx('2026-12-12', 10000, 'worth', 'fun'),
    tx('2026-12-13', 10000, 'worth', 'fun'),
    tx('2026-12-12', 10000, 'neutral', 'fun'),
    tx('2026-12-14', 10000, 'regret', 'bills') /* Senin */,
    tx('2026-12-15', 10000, 'worth', 'food'),
    tx('2026-12-11', 10000, 'worth', 'food'),
    tx('2026-12-10', 10000, 'neutral', 'food'),
    tx('2026-12-09', 10000, 'worth', 'food')
  ]);
  const res = coachInsights(db, TODAY);
  const weekend = res.insights.find((i) => i.id === 'weekend-diff');
  assert.ok(weekend);
  assert.equal(weekend.weekendPct, 40);
  assert.equal(weekend.weekdayPct, 20);
  assert.equal(weekend.diffPts, 20);
  assert.equal(weekend.weekendCount, 5);
  assert.equal(weekend.weekdayCount, 5);
});

test('insight 3 tidak muncul kalau beda < 20 poin atau salah satu bucket kosong', () => {
  const same = dbWith([
    tx('2026-12-12', 10000, 'regret', 'shopping'),
    tx('2026-12-13', 10000, 'regret', 'food'),
    tx('2026-12-12', 10000, 'worth', 'fun'),
    tx('2026-12-13', 10000, 'worth', 'fun'),
    tx('2026-12-12', 10000, 'neutral', 'fun'),
    tx('2026-12-14', 10000, 'regret', 'shopping'),
    tx('2026-12-15', 10000, 'regret', 'food'),
    tx('2026-12-11', 10000, 'worth', 'fun'),
    tx('2026-12-10', 10000, 'worth', 'fun'),
    tx('2026-12-09', 10000, 'neutral', 'fun')
  ]);
  assert.equal(
    coachInsights(same, TODAY).insights.some((i) => i.id === 'weekend-diff'),
    false
  );

  const noWeekend = dbWith([
    tx('2026-12-14', 10000, 'regret', 'shopping'),
    tx('2026-12-15', 10000, 'regret', 'food'),
    tx('2026-12-11', 10000, 'worth', 'fun'),
    tx('2026-12-10', 10000, 'worth', 'fun'),
    tx('2026-12-09', 10000, 'neutral', 'fun')
  ]);
  assert.equal(
    coachInsights(noWeekend, TODAY).insights.some((i) => i.id === 'weekend-diff'),
    false
  );
});

test('insight 4: tren persentase regret vs 28 hari sebelumnya', () => {
  const db = dbWith([
    /* Jendela sekarang: 2/5 regret = 40% */
    tx('2026-12-09', 10000, 'regret', 'shopping'),
    tx('2026-12-10', 10000, 'regret', 'food'),
    tx('2026-12-11', 10000, 'worth', 'fun'),
    tx('2026-12-14', 10000, 'worth', 'fun'),
    tx('2026-12-15', 10000, 'neutral', 'fun'),
    /* Jendela sebelumnya: 1/5 regret = 20% */
    tx('2026-11-17', 10000, 'regret', 'other'),
    tx('2026-11-16', 10000, 'worth', 'other'),
    tx('2026-11-13', 10000, 'neutral', 'other'),
    tx('2026-11-12', 10000, 'worth', 'other'),
    tx('2026-11-11', 10000, 'worth', 'other')
  ]);
  const res = coachInsights(db, TODAY);
  const t = res.insights.find((i) => i.id === 'trend');
  assert.ok(t);
  assert.equal(t.currentPct, 40);
  assert.equal(t.previousPct, 20);
  assert.equal(t.diffPts, 20);
  assert.equal(t.previousTagged, 5);
});

test('insight 4 tidak muncul kalau periode sebelumnya kurang dari 5 bertag', () => {
  const db = dbWith([
    tx('2026-12-09', 10000, 'regret', 'shopping'),
    tx('2026-12-10', 10000, 'regret', 'food'),
    tx('2026-12-11', 10000, 'worth', 'fun'),
    tx('2026-12-14', 10000, 'worth', 'fun'),
    tx('2026-12-15', 10000, 'neutral', 'fun'),
    tx('2026-11-17', 10000, 'regret', 'other'),
    tx('2026-11-16', 10000, 'worth', 'other'),
    tx('2026-11-13', 10000, 'neutral', 'other'),
    tx('2026-11-12', 10000, 'worth', 'other')
  ]);
  assert.equal(
    coachInsights(db, TODAY).insights.some((i) => i.id === 'trend'),
    false
  );
});

test('maksimal 3 insight, urut, dan tiap insight punya saran placeholder', () => {
  const db = dbWith([
    /* Jendela sekarang: akhir pekan 2/5 regret (40%), hari kerja 0/5 (0%) → beda 40 poin */
    tx('2026-12-12', 100000, 'regret', 'fun'),
    tx('2026-12-13', 100000, 'regret', 'fun'),
    tx('2026-12-12', 10000, 'worth', 'food'),
    tx('2026-12-13', 10000, 'worth', 'food'),
    tx('2026-12-12', 10000, 'neutral', 'food'),
    tx('2026-12-14', 10000, 'worth', 'food'),
    tx('2026-12-15', 10000, 'worth', 'food'),
    tx('2026-12-11', 10000, 'worth', 'food'),
    tx('2026-12-10', 10000, 'neutral', 'food'),
    tx('2026-12-09', 10000, 'worth', 'food'),
    /* Jendela sebelumnya: 5 bertag → tren memenuhi syarat */
    tx('2026-11-17', 10000, 'regret', 'other'),
    tx('2026-11-16', 10000, 'worth', 'other'),
    tx('2026-11-13', 10000, 'neutral', 'other'),
    tx('2026-11-12', 10000, 'worth', 'other'),
    tx('2026-11-11', 10000, 'worth', 'other')
  ]);
  const res = coachInsights(db, TODAY);
  assert.deepEqual(
    res.insights.map((i) => i.id),
    ['top-category', 'regret-share', 'weekend-diff']
  );
  for (const insight of res.insights) {
    assert.ok(insight.tip, `tip untuk ${insight.id}`);
    assert.equal(insight.tip.placeholder, true);
    assert.ok(insight.tip.text.length > 0);
  }
});

test('semua jenis insight punya saran placeholder di content/coach.js', () => {
  for (const id of ['top-category', 'regret-share', 'weekend-diff', 'trend']) {
    assert.ok(COACH_TIPS[id], `saran untuk ${id}`);
    assert.equal(COACH_TIPS[id].placeholder, true);
    assert.ok(typeof COACH_TIPS[id].text === 'string' && COACH_TIPS[id].text.length > 0);
  }
});

test('tanggal tidak valid atau db null tidak error', () => {
  assert.deepEqual(coachInsights(dbWith(), 'bukan-tanggal'), {
    ready: false,
    taggedCount: 0,
    untaggedCount: 0,
    insights: []
  });
  assert.equal(coachInsights(null, TODAY).ready, false);
});
