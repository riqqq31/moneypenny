import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  pickLesson,
  reasonFor,
  computeScore,
  literacyLevel,
  postTestSyarat,
  shuffled,
  reviewAnswers
} from '../src/js/core/literacy.js';

const TODAY = '2026-12-13'; // hari ke-13, bulan Desember (31 hari)

function baseDb(overrides = {}) {
  const { lessons: overrideLessons, ...rest } = overrides;
  return {
    version: 1,
    settings: { startDate: '2026-11-01', budgets: { '2026-12': 1000000 } },
    transactions: [],
    game: { xp: 0, streak: 0, longestStreak: 0, lastProcessedMonth: '2026-11' },
    learning: {
      pre: null,
      post: null,
      lessons: overrideLessons || {},
      lastShownDate: null,
      preInviteDismissedAt: null
    },
    ...rest
  };
}

function tx(id, date, amount, note, regretTag = null) {
  return { id, amount, category: 'other', note, date, regretTag, createdAt: 1 };
}

test('pickLesson aturan 1: nota pinjaman dalam 7 hari → pinjol-ilegal', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-10', 500000, 'Pinjaman online')]
  });
  assert.deepEqual(pickLesson(db, TODAY), {
    lessonId: 'pinjol-ilegal',
    reason: 'Nota pinjaman dalam 7 hari terakhir'
  });
});

test('pickLesson aturan 1 case-insensitive: pinjol', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-12', 100000, 'bayar PINJOL')]
  });
  const r = pickLesson(db, TODAY);
  assert.equal(r.lessonId, 'pinjol-ilegal');
});

test('pickLesson aturan 2: nota paylater/cicilan → paylater', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-11', 200000, 'Cicilan hp')]
  });
  const r = pickLesson(db, TODAY);
  assert.equal(r.lessonId, 'paylater');
  assert.equal(r.reason, 'Nota paylater/cicilan dalam 7 hari terakhir');
});

test('pickLesson aturan 3: HP ≤ 20% budget → dana-darurat', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-10', 800000, 'belanja makanan')] // HP = 200.000 = 20%
  });
  const r = pickLesson(db, TODAY);
  assert.equal(r.lessonId, 'dana-darurat');
  assert.equal(r.reason, 'Sisa HP ≤ 20% dari budget');
});

test('pickLesson aturan 3 diabaikan kalau tidak ada budget bulan ini', () => {
  const db = baseDb({
    settings: { startDate: '2026-11-01', budgets: {} },
    transactions: [tx('a', '2026-12-10', 800000, 'belanja makanan')]
  });
  assert.equal(pickLesson(db, TODAY), null);
});

test('pickLesson aturan 4: ≥ 3 transaksi sesal dalam 7 hari → impulsive-buying', () => {
  const db = baseDb({
    transactions: [
      tx('a', '2026-12-08', 100000, 'baju', 'regret'),
      tx('b', '2026-12-10', 150000, 'sepatu', 'regret'),
      tx('c', '2026-12-12', 120000, 'tas', 'regret')
    ]
  });
  const r = pickLesson(db, TODAY);
  assert.equal(r.lessonId, 'impulsive-buying');
  assert.equal(r.reason, '≥ 3 transaksi sesal dalam 7 hari');
});

test('pickLesson aturan 4 butuh 3, bukan 2', () => {
  const db = baseDb({
    transactions: [
      tx('a', '2026-12-08', 100000, 'baju', 'regret'),
      tx('b', '2026-12-10', 150000, 'sepatu', 'regret')
    ]
  });
  assert.equal(pickLesson(db, TODAY), null);
});

test('pickLesson aturan 5: hari ≥ 5 dan selisih pakai vs progres > 20 → budgeting-kiriman', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-10', 700000, 'belanja')] // pakai 70%, progres 13/31 ≈ 42%, selisih ≈ 28
  });
  const r = pickLesson(db, TODAY);
  assert.equal(r.lessonId, 'budgeting-kiriman');
  assert.equal(r.reason, 'Penggunaan anggaran melebihi progres bulan > 20 poin');
});

test('pickLesson aturan 5 diabaikan hari ke-4 atau lebih awal', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-04', 700000, 'belanja')]
  });
  assert.equal(pickLesson(db, '2026-12-04'), null);
});

test('pickLesson prioritas: aturan 1 menang atas aturan 2', () => {
  const db = baseDb({
    transactions: [
      tx('a', '2026-12-10', 100000, 'pinjaman'),
      tx('b', '2026-12-11', 100000, 'paylater')
    ]
  });
  assert.deepEqual(pickLesson(db, TODAY), {
    lessonId: 'pinjol-ilegal',
    reason: 'Nota pinjaman dalam 7 hari terakhir'
  });
});

test('pickLesson: materi yang sudah dibaca tidak dipicu lagi, coba aturan berikutnya', () => {
  const db = baseDb({
    lessons: { 'pinjol-ilegal': { readAt: '2026-12-10' } },
    transactions: [
      tx('a', '2026-12-10', 100000, 'pinjaman'),
      tx('b', '2026-12-11', 100000, 'paylater')
    ]
  });
  assert.deepEqual(pickLesson(db, TODAY), {
    lessonId: 'paylater',
    reason: 'Nota paylater/cicilan dalam 7 hari terakhir'
  });
});

test('pickLesson: materi yang sudah dibaca dan tidak ada aturan lain → null', () => {
  const db = baseDb({
    lessons: { 'pinjol-ilegal': { readAt: '2026-12-10' } },
    transactions: [tx('a', '2026-12-10', 100000, 'pinjaman')]
  });
  assert.equal(pickLesson(db, TODAY), null);
});

test('pickLesson: cooldown "Nanti" 14 hari', () => {
  const db = baseDb({
    lessons: { 'dana-darurat': { dismissedAt: '2026-12-01' } },
    transactions: [tx('a', '2026-12-02', 850000, 'belanja')] // HP = 150.000 ≤ 20% → aturan 3 cocok
  });
  // 2026-12-03 − 2026-12-01 = 2 hari < 14, dan hari 3 < 5 → aturan 5 dilewati → null
  assert.equal(pickLesson(db, '2026-12-03'), null);
  // 2026-12-15 − 2026-12-01 = 14 hari → boleh
  assert.deepEqual(pickLesson(db, '2026-12-15'), {
    lessonId: 'dana-darurat',
    reason: 'Sisa HP ≤ 20% dari budget'
  });
});

test('pickLesson: satu kartu per hari (lastShownDate === today → null)', () => {
  const db = baseDb({
    learning: { lastShownDate: TODAY },
    transactions: [tx('a', '2026-12-10', 800000, 'belanja')]
  });
  assert.equal(pickLesson(db, TODAY), null);
});

test('pickLesson: tidak ada yang cocok → null', () => {
  const db = baseDb({
    transactions: [tx('a', '2026-12-10', 100000, 'makan')]
  });
  assert.equal(pickLesson(db, TODAY), null);
});

test('pickLesson: id materi tidak dikenal tidak menyebabkan error', () => {
  const db = baseDb({
    lessons: { 'materi-aneh': { readAt: null } },
    transactions: [tx('a', '2026-12-10', 800000, 'belanja')]
  });
  assert.deepEqual(pickLesson(db, TODAY), {
    lessonId: 'dana-darurat',
    reason: 'Sisa HP ≤ 20% dari budget'
  });
});

test('computeScore: round(benar / total * 100)', () => {
  const questions = [
    { id: 'q1', answer: 0 },
    { id: 'q2', answer: 1 },
    { id: 'q3', answer: 2 }
  ];
  assert.deepEqual(computeScore({ q1: 0, q2: 1, q3: 2 }, questions), {
    score: 100,
    correct: 3,
    total: 3
  });
  assert.deepEqual(computeScore({ q1: 0, q2: 9, q3: 9 }, questions), {
    score: 33,
    correct: 1,
    total: 3
  });
  assert.deepEqual(computeScore({ q1: 9, q2: 9, q3: 9 }, questions), {
    score: 0,
    correct: 0,
    total: 3
  });
});

test('literacyLevel: 0–39 Pemula, 40–69 Menengah, 70–100 Mahir', () => {
  assert.equal(literacyLevel(0), 'Pemula');
  assert.equal(literacyLevel(39), 'Pemula');
  assert.equal(literacyLevel(40), 'Menengah');
  assert.equal(literacyLevel(69), 'Menengah');
  assert.equal(literacyLevel(70), 'Mahir');
  assert.equal(literacyLevel(100), 'Mahir');
});

test('postTestSyarat: belum 5 materi dibaca', () => {
  const db = baseDb({
    learning: {
      pre: { takenAt: '2026-11-20' },
      lessons: { a: { readAt: '2026-12-01' }, b: { readAt: '2026-12-02' } }
    }
  });
  const r = postTestSyarat(db, TODAY);
  assert.equal(r.allowed, false);
  assert.ok(r.missing.some((m) => m.includes('5 materi dibaca')));
});

test('postTestSyarat: pre-test belum dikerjakan', () => {
  const db = baseDb({
    learning: {
      lessons: {
        a: { readAt: '1' },
        b: { readAt: '2' },
        c: { readAt: '3' },
        d: { readAt: '4' },
        e: { readAt: '5' }
      }
    }
  });
  const r = postTestSyarat(db, TODAY);
  assert.equal(r.allowed, false);
  assert.ok(r.missing.some((m) => m.includes('Pre-test')));
});

test('postTestSyarat: kurang dari 14 hari sejak pre-test', () => {
  const db = baseDb({
    learning: {
      pre: { takenAt: '2026-12-05' }, // 8 hari sebelum 2026-12-13
      lessons: {
        a: { readAt: '1' },
        b: { readAt: '2' },
        c: { readAt: '3' },
        d: { readAt: '4' },
        e: { readAt: '5' }
      }
    }
  });
  const r = postTestSyarat(db, TODAY);
  assert.equal(r.allowed, false);
  assert.ok(r.missing.some((m) => m.includes('14 hari')));
});

test('postTestSyarat: terpenuhi (5 materi + 14 hari)', () => {
  const db = baseDb({
    learning: {
      pre: { takenAt: '2026-11-29' }, // 14 hari sebelum 2026-12-13
      lessons: {
        a: { readAt: '1' },
        b: { readAt: '2' },
        c: { readAt: '3' },
        d: { readAt: '4' },
        e: { readAt: '5' }
      }
    }
  });
  assert.deepEqual(postTestSyarat(db, TODAY), { allowed: true, missing: [] });
});

test('reasonFor mengembalikan alasan aturan yang masih cocok', () => {
  const db = baseDb({ transactions: [tx('a', '2026-12-10', 800000, 'belanja')] });
  assert.equal(reasonFor(db, 'dana-darurat', TODAY), 'Sisa HP ≤ 20% dari budget');
});

test('reasonFor kosong kalau aturan tidak lagi cocok', () => {
  const db = baseDb();
  assert.equal(reasonFor(db, 'dana-darurat', TODAY), '');
});

/* Urutan acak soal dan pilihan. */
function seq(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('shuffled tidak mengubah array asli dan memuat elemen yang sama', () => {
  const items = [1, 2, 3, 4, 5];
  const out = shuffled(items, seq([0.9, 0.1, 0.5, 0.3]));
  assert.deepEqual(items, [1, 2, 3, 4, 5]);
  assert.deepEqual([...out].sort(), [1, 2, 3, 4, 5]);
});

test('shuffled deterministik untuk random yang sama', () => {
  const a = shuffled(['a', 'b', 'c', 'd'], seq([0.2, 0.7, 0.4]));
  const b = shuffled(['a', 'b', 'c', 'd'], seq([0.2, 0.7, 0.4]));
  assert.deepEqual(a, b);
});

test('shuffled dengan random 0 memutar urutan, bukan identitas', () => {
  assert.deepEqual(
    shuffled([1, 2, 3], () => 0),
    [2, 3, 1]
  );
});

test('shuffled aman untuk array kosong dan satu elemen', () => {
  assert.deepEqual(shuffled([]), []);
  assert.deepEqual(shuffled(['x']), ['x']);
});

/* Tinjauan jawaban post-test. */
const RQ = [
  { id: 'a', topic: 'tabungan', options: ['x', 'y', 'z'], answer: 1 },
  { id: 'b', topic: 'utang', options: ['x', 'y'], answer: 0 }
];
const RL = [
  { id: 'dana', topic: 'tabungan', title: 'Dana darurat' },
  { id: 'pl', topic: 'utang', title: 'Paylater' }
];

test('reviewAnswers menandai benar dan salah serta materi bertopik sama', () => {
  const r = reviewAnswers({ a: 1, b: 1 }, RQ, RL);
  assert.deepEqual(r[0], {
    id: 'a',
    chosen: 1,
    correct: true,
    lessons: [{ id: 'dana', title: 'Dana darurat' }]
  });
  assert.equal(r[1].correct, false);
  assert.equal(r[1].chosen, 1);
  assert.deepEqual(r[1].lessons, [{ id: 'pl', title: 'Paylater' }]);
});

test('reviewAnswers: jawaban kosong, rusak, atau di luar pilihan jadi null', () => {
  const r = reviewAnswers({ a: 'abc', b: 5 }, RQ, RL);
  assert.equal(r[0].chosen, null);
  assert.equal(r[0].correct, false);
  assert.equal(r[1].chosen, null);
  assert.deepEqual(
    reviewAnswers(undefined, RQ, RL).map((x) => x.chosen),
    [null, null]
  );
});

test('reviewAnswers menerima indeks berupa string angka dari cadangan', () => {
  assert.equal(reviewAnswers({ a: '1' }, RQ, RL)[0].correct, true);
});
