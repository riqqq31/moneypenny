import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickNotice, noticeText } from '../src/js/core/notices.js';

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

test('noticeText mengembalikan teks tanpa nominal uang untuk setiap id', () => {
  for (const id of ['hp', 'jatah', 'streak', 'akhir-bulan', 'review', 'quest', 'harian']) {
    const t = noticeText(id);
    assert.ok(typeof t === 'string' && t.length > 0);
    /* "Tanpa nominal uang" = tidak ada kata uang / format rupiah. Angka dalam
       kalimat non-uang (contoh "7 hari") masih diperbolehkan. */
    assert.ok(!/rupiah|Rp|\d[.,]?\d{3}/i.test(t), `teks ${id} mengandung nominal uang: ${t}`);
  }
  assert.equal(noticeText('tidak-ada'), '');
});

test('pickNotice null kalau tidak ada budget dan tidak ada notifikasi lain yang aktif', () => {
  const db = dbWith({ settings: { startDate: '2026-12-01', budgets: {} } });
  // Senin, tidak ada transaksi, jam pagi → tidak ada notifikasi
  assert.equal(pickNotice(db, '2026-12-14', new Date('2026-12-14T08:00:00')), null);
});

test('pickNotice review tetap aktif kalau tidak ada budget (review tidak butuh budget)', () => {
  const db = dbWith({ settings: { startDate: '2026-12-01', budgets: {} } });
  const sat = '2026-12-19'; // Sabtu
  db.transactions.push({
    id: 't1',
    amount: 10000,
    category: 'food',
    date: sat,
    regretTag: null,
    createdAt: 1
  });
  const res = pickNotice(db, sat, new Date(sat + 'T08:00:00'));
  assert.equal(res.id, 'review');
});

test('pickNotice null kalau already showed a banner today (maksimal satu per hari)', () => {
  const db = dbWith();
  db.notif.last = { date: '2026-12-15', id: 'hp', dismissed: false };
  db.game.streak = 5;
  db.transactions.push({
    id: 't1',
    amount: 100000,
    category: 'food',
    date: '2026-12-15',
    regretTag: 'worth',
    createdAt: 1
  });
  const res = pickNotice(db, '2026-12-15', new Date('2026-12-15T21:00:00'));
  assert.equal(res, null);
});

test('pickNotice hp: HP ≤ 50% budget, not in cooldown', () => {
  const db = dbWith();
  /* Belanja pada hari sebelumnya (9 Des), bukan hari ini (10 Des), agar
     jatah tidak ikut terpicu. Tag transaksi agar review tidak ikut aktif. */
  db.transactions.push({
    id: 't1',
    amount: 2000000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 1
  });
  // HP = 3000000 = 60% → tidak ≤ 50%, dan tidak ada belanja hari ini → null
  assert.equal(pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00')), null);

  db.transactions.push({
    id: 't2',
    amount: 1000000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 2
  });
  // HP = 2000000 = 40% → ≤ 50%, > 20% → tampil hp:50
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res.id, 'hp');
  assert.equal(res.key, 'hp:50');
});

test('pickNotice hp cooldown: sekali per ambang per bulan', () => {
  const db = dbWith();
  /* HP = 40% → hp:50 (dana-darurat tidak aktif). */
  db.transactions.push({
    id: 't1',
    amount: 3000000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 1
  });
  const r1 = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(r1.id, 'hp');
  assert.equal(r1.key, 'hp:50');

  // Simulasi sudah ditampilkan: set shown
  db.notif.shown['hp:50'] = '2026-12-10';
  const r2 = pickNotice(db, '2026-12-11', new Date('2026-12-11T08:00:00'));
  // Sama bulan → cooldown masih aktif, tidak tampil hp:50
  assert.equal(r2, null);

  // Bulan baru → boleh tampil lagi
  db.notif.shown['hp:50'] = '2026-11-10';
  const r3 = pickNotice(db, '2026-12-11', new Date('2026-12-11T08:00:00'));
  assert.equal(r3.id, 'hp');
  assert.equal(r3.key, 'hp:50');
});

test('pickNotice hp dilewati kalau kartu dana-darurat aktif', () => {
  const db = dbWith();
  db.learning.pre = {
    score: 40,
    correct: 4,
    total: 10,
    answers: {},
    takenAt: '2026-12-01'
  };
  db.transactions.push({
    id: 't1',
    amount: 4900000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 1
  });
  // dana-darurat aktif (HP ≤ 20%) dan kartunya tampil → hp dilewati
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  // Tidak ada notifikasi lain yang cocok → null
  assert.equal(res, null);
});

test('pickNotice hp tetap tampil saat HP ≤ 20% kalau kartu dana-darurat tidak tampil', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 4900000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 1
  });
  // Pre-test belum dikerjakan: kartu yang tampil adalah ajakan pre-test → hp tampil.
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res.id, 'hp');
  assert.equal(res.key, 'hp:20');

  // Sudah pre-test dan dana-darurat sudah dibaca → tidak ada kartu dana-darurat → hp tampil.
  db.learning.pre = {
    score: 40,
    correct: 4,
    total: 10,
    answers: {},
    takenAt: '2026-12-01'
  };
  db.learning.lessons['dana-darurat'] = {
    shownAt: '2026-12-09',
    readAt: '2026-12-09',
    dismissedAt: null
  };
  db.learning.lastShownDate = '2026-12-09';
  const res2 = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res2.id, 'hp');
  assert.equal(res2.key, 'hp:20');
});

test('pickNotice jatah: belanja hari ini > alokasi harian', () => {
  const db = dbWith();
  // Budget 5000000, 31 hari. Hari ke-10, belum ada belanja sebelumnya.
  // sisa hari = 31 - 10 + 1 = 22
  // allowance = (5000000 - 0) / 22 ≈ 227272
  // Belanja hari ini 300000 > 227272 → jatah
  db.transactions.push({
    id: 't1',
    amount: 300000,
    category: 'food',
    date: '2026-12-10',
    regretTag: 'worth',
    createdAt: 1
  });
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res.id, 'jatah');
});

test('pickNotice jatah cooldown 1 hari', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 300000,
    category: 'food',
    date: '2026-12-10',
    regretTag: 'worth',
    createdAt: 1
  });
  const r1 = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(r1.id, 'jatah');

  db.notif.shown['jatah'] = '2026-12-10';
  const r2 = pickNotice(db, '2026-12-10', new Date('2026-12-10T09:00:00'));
  assert.equal(r2, null);

  // Besoknya boleh lagi
  db.transactions.push({
    id: 't2',
    amount: 300000,
    category: 'food',
    date: '2026-12-11',
    regretTag: 'worth',
    createdAt: 2
  });
  db.notif.shown['jatah'] = '2026-12-10';
  const r3 = pickNotice(db, '2026-12-11', new Date('2026-12-11T08:00:00'));
  assert.equal(r3.id, 'jatah');
});

test('pickNotice streak: streak > 0 dan HP ≤ 20% budget', () => {
  const db = dbWith();
  db.learning.pre = {
    score: 40,
    correct: 4,
    total: 10,
    answers: {},
    takenAt: '2026-12-01'
  };
  db.game.streak = 5;
  db.transactions.push({
    id: 't1',
    amount: 4900000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 1
  });
  // HP = 100000 = 2% ≤ 20%, kartu dana-darurat tampil (hp dilewati), streak → streak
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res.id, 'streak');
});

test('pickNotice streak dilewati kalau streak = 0', () => {
  const db = dbWith();
  db.learning.pre = {
    score: 40,
    correct: 4,
    total: 10,
    answers: {},
    takenAt: '2026-12-01'
  };
  db.game.streak = 0;
  db.transactions.push({
    id: 't1',
    amount: 4900000,
    category: 'food',
    date: '2026-12-09',
    regretTag: 'worth',
    createdAt: 1
  });
  assert.equal(pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00')), null);
});

test('pickNotice akhir-bulan: sisa hari ≤ 5', () => {
  const db = dbWith();
  // 27 Des: sisa hari = 31 - 27 + 1 = 5 → akhir-bulan
  const res = pickNotice(db, '2026-12-27', new Date('2026-12-27T08:00:00'));
  assert.equal(res.id, 'akhir-bulan');

  // 26 Des: sisa hari = 6 → tidak
  const res2 = pickNotice(db, '2026-12-26', new Date('2026-12-26T08:00:00'));
  assert.notEqual(res2?.id, 'akhir-bulan');
});

test('pickNotice review: ada transaksi tanpa tag 7 hari terakhir', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 10000,
    category: 'food',
    date: '2026-12-10',
    regretTag: null,
    createdAt: 1
  });
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res.id, 'review');
});

test('pickNotice review cooldown 3 hari (hanya hari kerja agar quest tidak ikut aktif)', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 10000,
    category: 'food',
    date: '2026-12-08',
    regretTag: null,
    createdAt: 1
  });
  // 8 Des = Selasa
  const r1 = pickNotice(db, '2026-12-08', new Date('2026-12-08T08:00:00'));
  assert.equal(r1.id, 'review');

  db.notif.shown['review'] = '2026-12-08';
  const r2 = pickNotice(db, '2026-12-09', new Date('2026-12-09T08:00:00'));
  assert.equal(r2, null); // 1 hari < 3

  const r3 = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(r3, null); // 2 hari < 3

  const r4 = pickNotice(db, '2026-12-11', new Date('2026-12-11T08:00:00'));
  assert.equal(r4.id, 'review'); // 3 hari ≥ 3
});

test('pickNotice review dilewati kalau semua transaksi sudah bertag', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 10000,
    category: 'food',
    date: '2026-12-10',
    regretTag: 'worth',
    createdAt: 1
  });
  assert.equal(pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00')), null);
});

test('pickNotice quest: hari Sabtu/Minggu dan ada quest belum diklaim', () => {
  const db = dbWith();
  const sat = '2026-12-19'; // Sabtu
  const res = pickNotice(db, sat, new Date(sat + 'T08:00:00'));
  assert.equal(res.id, 'quest');
});

test('pickNotice quest dilewati hari non-akhir-pekan', () => {
  const db = dbWith();
  const mon = '2026-12-14'; // Senin
  assert.equal(pickNotice(db, mon, new Date(mon + 'T08:00:00')), null);
});

test('pickNotice quest cooldown sekali per minggu', () => {
  const db = dbWith();
  const sat1 = '2026-12-19'; // Sabtu minggu 14-20 Des
  const r1 = pickNotice(db, sat1, new Date(sat1 + 'T08:00:00'));
  assert.equal(r1.id, 'quest');

  db.notif.shown['quest'] = sat1;
  const sun2 = '2026-12-20'; // Minggu, masih sama minggu
  const r2 = pickNotice(db, sun2, new Date(sun2 + 'T08:00:00'));
  assert.equal(r2, null);

  // Minggu baru
  db.notif.shown['quest'] = '2026-12-12'; // minggu sebelumnya
  const sat3 = '2026-12-26';
  const r3 = pickNotice(db, sat3, new Date(sat3 + 'T08:00:00'));
  assert.equal(r3.id, 'quest');
});

test('pickNotice quest dilewati kalau semua quest sudah diklaim minggu ini', () => {
  const db = dbWith();
  const sat = '2026-12-19';
  const wk = '2026-12-14'; // Senin minggu itu
  for (const id of ['no-spend', 'review-tags', 'sisihkan-10', 'cek-langganan']) {
    db.quests.claims.push({ id, week: wk, xp: 5 });
  }
  assert.equal(pickNotice(db, sat, new Date(sat + 'T08:00:00')), null);
});

test('pickNotice harian: belum ada transaksi hari ini dan jam ≥ pengingat', () => {
  const db = dbWith();
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T20:00:00'));
  assert.equal(res.id, 'harian');
});

test('pickNotice harian dilewati kalau ada transaksi hari ini', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 10000,
    category: 'food',
    date: '2026-12-10',
    regretTag: 'worth',
    createdAt: 1
  });
  assert.equal(pickNotice(db, '2026-12-10', new Date('2026-12-10T20:00:00')), null);
});

test('pickNotice harian dilewati kalau jam < pengingat', () => {
  const db = dbWith();
  assert.equal(pickNotice(db, '2026-12-10', new Date('2026-12-10T19:59:00')), null);
});

test('pickNotice harian cooldown 1 hari', () => {
  const db = dbWith();
  const r1 = pickNotice(db, '2026-12-10', new Date('2026-12-10T20:00:00'));
  assert.equal(r1.id, 'harian');

  db.notif.shown['harian'] = '2026-12-10';
  const r2 = pickNotice(db, '2026-12-10', new Date('2026-12-10T21:00:00'));
  assert.equal(r2, null);

  const r3 = pickNotice(db, '2026-12-11', new Date('2026-12-11T20:00:00'));
  assert.equal(r3.id, 'harian');
});

test('pickNotice notif disabled diabaikan', () => {
  const db = dbWith();
  db.transactions.push({
    id: 't1',
    amount: 300000,
    category: 'food',
    date: '2026-12-10',
    regretTag: 'worth',
    createdAt: 1
  });
  db.notif.enabled.jatah = false;
  assert.equal(pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00')), null);
});

test('pickNotice prioritas: hp menang atas jatah', () => {
  const db = dbWith();
  /* 2,5 juta belanja hari 9 (HP = 50%), lalu 300 ribu belanja hari 10.
     hp:50 (44% tersisa) dan jatah keduanya aktif, tp hp prioritas lebih tinggi. */
  db.transactions.push(
    {
      id: 't1',
      amount: 2500000,
      category: 'food',
      date: '2026-12-09',
      regretTag: 'worth',
      createdAt: 1
    },
    {
      id: 't2',
      amount: 300000,
      category: 'food',
      date: '2026-12-10',
      regretTag: 'worth',
      createdAt: 2
    }
  );
  // HP = 2200000 = 44% → hp:50. dana-darurat tidak aktif (>20%).
  const res = pickNotice(db, '2026-12-10', new Date('2026-12-10T08:00:00'));
  assert.equal(res.id, 'hp');
  assert.equal(res.key, 'hp:50');
});

test('pickNotice dengan notif/null db tidak error', () => {
  assert.equal(pickNotice(null), null);
  assert.equal(pickNotice({}), null);
  assert.equal(pickNotice({ notif: null }), null);
});
