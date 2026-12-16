import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QUESTS, QUEST_XP, claimQuest, questStatus, weekKey } from '../src/js/core/quests.js';

function dbWith(overrides = {}) {
  return {
    version: 1,
    settings: { startDate: '2026-12-01', budgets: { '2026-12': 5000000 } },
    transactions: [],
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
    quests: { claims: [] },
    ...overrides
  };
}

function tx(id, date, regretTag = null) {
  return { id, amount: 10000, category: 'food', note: '', date, regretTag, createdAt: 1 };
}

test('weekKey: periode Senin–Minggu', () => {
  assert.equal(weekKey('2026-12-14'), '2026-12-14'); /* Senin */
  assert.equal(weekKey('2026-12-15'), '2026-12-14'); /* Selasa */
  assert.equal(weekKey('2026-12-20'), '2026-12-14'); /* Minggu */
  assert.equal(weekKey('2026-12-21'), '2026-12-21'); /* Senin berikutnya */
  assert.equal(weekKey('bukan-tanggal'), null);
});

test('questStatus mengembalikan 4 quest; quest konfirmasi selalu bisa diklaim', () => {
  const db = dbWith();
  const status = questStatus(db, '2026-12-14');
  assert.equal(status.length, QUESTS.length);
  const byId = Object.fromEntries(status.map((s) => [s.id, s]));
  assert.equal(byId['sisihkan-10'].canClaim, true);
  assert.equal(byId['cek-langganan'].canClaim, true);
  assert.equal(byId['sisihkan-10'].xp, QUEST_XP);
  assert.equal(byId['no-spend'].canClaim, false);
  assert.equal(byId['review-tags'].canClaim, false);
});

test('no-spend: hari yang sudah lewat minggu ini tanpa transaksi, menghormati startDate', () => {
  const db = dbWith();
  /* Senin: belum ada hari lewat di minggu ini. */
  assert.equal(questStatus(db, '2026-12-14')[0].canClaim, false);
  /* Selasa: Senin tanpa transaksi → memenuhi. */
  assert.equal(questStatus(db, '2026-12-15')[0].canClaim, true);
  /* Kalau Senin ada transaksi, tidak lagi memenuhi. */
  db.transactions.push(tx('t1', '2026-12-14'));
  assert.equal(questStatus(db, '2026-12-15')[0].canClaim, false);
  /* startDate = Selasa: Senin (sebelum startDate) tidak dihitung. */
  const db2 = dbWith({ settings: { startDate: '2026-12-15', budgets: {} } });
  assert.equal(questStatus(db2, '2026-12-15')[0].canClaim, false);
});

test('no-spend: hari di minggu lalu tidak dihitung', () => {
  const db = dbWith({ settings: { startDate: '2026-12-01', budgets: {} } });
  db.transactions.push(tx('t1', '2026-12-14'));
  /* Minggu 14–20 Des, hari Selasa (15) belum lewat pada 15 → hanya Senin dicek. */
  const status = questStatus(db, '2026-12-15');
  assert.equal(status[0].canClaim, false);
  /* Senin 21 Des: minggu baru, belum ada hari lewat. */
  const statusNext = questStatus(db, '2026-12-21');
  assert.equal(statusNext[0].canClaim, false);
});

test('review-tags: butuh minimal 3 transaksi minggu ini dan semuanya bertag', () => {
  const db = dbWith();
  db.transactions.push(tx('t1', '2026-12-15', 'worth'), tx('t2', '2026-12-16', 'neutral'));
  assert.equal(questStatus(db, '2026-12-18')[1].canClaim, false); /* baru 2 */
  db.transactions.push(tx('t3', '2026-12-17', null));
  assert.equal(questStatus(db, '2026-12-18')[1].canClaim, false); /* ada yang belum bertag */
  db.transactions[2].regretTag = 'regret';
  assert.equal(questStatus(db, '2026-12-18')[1].canClaim, true);
  /* Transaksi minggu lalu tidak dihitung. */
  const db2 = dbWith();
  db2.transactions.push(
    tx('a', '2026-12-13', 'worth'),
    tx('b', '2026-12-14', 'worth'),
    tx('c', '2026-12-15', 'worth')
  );
  assert.equal(questStatus(db2, '2026-12-16')[1].canClaim, false);
});

test('claimQuest menambah XP ke db.game.xp dan mencatat klaim', () => {
  const db = dbWith();
  const res = claimQuest(db, 'sisihkan-10', '2026-12-15');
  assert.deepEqual(res, { ok: true, xp: 5, reason: null });
  assert.equal(db.game.xp, 5);
  assert.deepEqual(db.quests.claims, [{ id: 'sisihkan-10', week: '2026-12-14', xp: 5 }]);
});

test('claimQuest menolak klaim ganda dan quest tidak dikenal', () => {
  const db = dbWith();
  claimQuest(db, 'sisihkan-10', '2026-12-15');
  const again = claimQuest(db, 'sisihkan-10', '2026-12-16');
  assert.deepEqual(again, { ok: false, xp: 0, reason: 'claimed' });
  assert.equal(db.game.xp, 5);

  const unknown = claimQuest(db, 'tidak-ada', '2026-12-15');
  assert.deepEqual(unknown, { ok: false, xp: 0, reason: 'unknown' });
});

test('claimQuest menolak quest yang syaratnya belum terpenuhi', () => {
  const db = dbWith();
  const res = claimQuest(db, 'no-spend', '2026-12-14');
  assert.deepEqual(res, { ok: false, xp: 0, reason: 'ineligible' });
  assert.equal(db.game.xp, 0);
  assert.equal(db.quests.claims.length, 0);
});

test('maksimal 2 klaim ber-XP per minggu; klaim ketiga selesai tanpa XP', () => {
  const db = dbWith();
  assert.equal(claimQuest(db, 'sisihkan-10', '2026-12-15').xp, 5);
  assert.equal(claimQuest(db, 'cek-langganan', '2026-12-16').xp, 5);
  assert.equal(db.game.xp, 10);

  const third = claimQuest(db, 'no-spend', '2026-12-16');
  assert.deepEqual(third, { ok: true, xp: 0, reason: null });
  assert.equal(db.game.xp, 10);
  assert.deepEqual(db.quests.claims[2], { id: 'no-spend', week: '2026-12-14', xp: 0 });

  /* Status quest lain di minggu yang sama menunjukkan xp 0. */
  const status = questStatus(db, '2026-12-16');
  const review = status.find((s) => s.id === 'review-tags');
  assert.equal(review.xp, 0);
  assert.equal(status.filter((s) => s.claimed).length, 3);
});

test('ganti minggu mereset klaim dan kuota XP', () => {
  const db = dbWith();
  claimQuest(db, 'sisihkan-10', '2026-12-15');
  claimQuest(db, 'cek-langganan', '2026-12-16');
  assert.equal(db.game.xp, 10);

  /* Minggu berikutnya: quest yang sama bisa diklaim lagi dan dapat XP. */
  const status = questStatus(db, '2026-12-21');
  assert.equal(status.find((s) => s.id === 'sisihkan-10').claimed, false);
  assert.equal(status.find((s) => s.id === 'sisihkan-10').canClaim, true);
  assert.equal(status.find((s) => s.id === 'sisihkan-10').xp, 5);

  const res = claimQuest(db, 'sisihkan-10', '2026-12-21');
  assert.deepEqual(res, { ok: true, xp: 5, reason: null });
  assert.equal(db.game.xp, 15);
  assert.equal(db.quests.claims.filter((c) => c.week === '2026-12-21').length, 1);
});

test('status quest: id dan judul sesuai daftar', () => {
  const db = dbWith();
  const ids = questStatus(db, '2026-12-15').map((s) => s.id);
  assert.deepEqual(ids, ['no-spend', 'review-tags', 'sisihkan-10', 'cek-langganan']);
  assert.ok(questStatus(db, '2026-12-15').every((s) => s.title && s.rule));
});
