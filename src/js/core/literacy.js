/* Budget HP — aturan literasi murni.
   Fungsi di sini tidak mengimpor store dan tidak mengimpor UI:
   setiap data yang dibaca datang dari argumen. */
import {
  LITERACY_COOLDOWN_DAYS,
  LITERACY_DAYS_SINCE_PRE,
  LITERACY_LEVEL_MENENGAH_MAX,
  LITERACY_LEVEL_PEMULA_MAX,
  LITERACY_MIN_LESSONS_READ
} from './config.js';
import { addDays, dayOfMonth, daysInMonth, isDateKey, monthKey } from './date.js';
import { budgetFor, hpThisMonth, spendInMonth } from './rules.js';

const WINDOW_DAYS = 7;

function noteContains(tx, words) {
  const n = String(tx.note || '').toLowerCase();
  return words.some((w) => n.includes(w));
}

/* Transaksi dalam jendela `today - 6` sampai `today` (7 hari, termasuk hari ini). */
function recentTransactions(db, today) {
  const from = addDays(today, -(WINDOW_DAYS - 1));
  return db.transactions.filter((t) => t.date >= from && t.date <= today);
}

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24));
}

function lessonEligible(lessons, id, today) {
  const lesson = lessons[id];
  if (!lesson) return true; /* id tidak dikenal: diizinkan, tidak error */
  if (lesson.readAt) return false; /* sudah dibaca: tidak dipicu lagi */
  if (lesson.dismissedAt) {
    return daysBetween(lesson.dismissedAt, today) >= LITERACY_COOLDOWN_DAYS;
  }
  return true;
}

const TRIGGERS = [
  {
    id: 'pinjol-ilegal',
    reason: 'Nota pinjaman dalam 7 hari terakhir',
    check: (recent) => recent.some((t) => noteContains(t, ['pinjol', 'pinjaman']))
  },
  {
    id: 'paylater',
    reason: 'Nota paylater/cicilan dalam 7 hari terakhir',
    check: (recent) => recent.some((t) => noteContains(t, ['paylater', 'cicilan']))
  },
  {
    id: 'dana-darurat',
    reason: 'Sisa HP ≤ 20% dari budget',
    check: (recent, db, mk, budget) => budget !== null && hpThisMonth(db, mk) <= 0.2 * budget
  },
  {
    id: 'impulsive-buying',
    reason: '≥ 3 transaksi sesal dalam 7 hari',
    check: (recent) => recent.filter((t) => t.regretTag === 'regret').length >= 3
  },
  {
    id: 'budgeting-kiriman',
    reason: 'Penggunaan anggaran melebihi progres bulan > 20 poin',
    check: (recent, db, mk, budget, today) => {
      if (budget === null) return false;
      if (dayOfMonth(today) < 5) return false;
      const spent = spendInMonth(db, mk);
      const usedPct = (spent / budget) * 100;
      const monthPct = (dayOfMonth(today) / daysInMonth(mk)) * 100;
      return usedPct - monthPct > 20;
    }
  }
];

/* Pilih paling banyak satu materi yang akan ditampilkan hari ini.
   Urutan prioritas: yang pertama cocok menang. Kembalikan null kalau tidak ada. */
export function pickLesson(db, today) {
  if (!isDateKey(today)) return null;
  const l = db.learning || {};
  if (l.lastShownDate === today) return null; /* sudah ada kartu hari ini */

  const mk = monthKey(today);
  const budget = budgetFor(db, mk);
  const recent = recentTransactions(db, today);
  const lessons = l.lessons || {};

  for (const rule of TRIGGERS) {
    if (!rule.check(recent, db, mk, budget, today)) continue;
    if (!lessonEligible(lessons, rule.id, today)) continue;
    return { lessonId: rule.id, reason: rule.reason };
  }
  return null;
}

/* Alasan untuk materi tertentu, dipakai saat kartu hari ini ditampilkan ulang
   tanpa memilih materi baru. Kembalikan '' kalau aturannya tidak lagi cocok. */
export function reasonFor(db, lessonId, today) {
  if (!isDateKey(today)) return '';
  const mk = monthKey(today);
  const budget = budgetFor(db, mk);
  const recent = recentTransactions(db, today);
  const rule = TRIGGERS.find((r) => r.id === lessonId);
  return rule && rule.check(recent, db, mk, budget, today) ? rule.reason : '';
}

/* Skor kuis: round(benar / total * 100). */
export function computeScore(answers, questions) {
  let correct = 0;
  for (const q of questions) {
    if (Number(answers[q.id]) === q.answer) correct += 1;
  }
  const total = questions.length;
  const score = Math.round((correct / total) * 100);
  return { score, correct, total };
}

/* Level literasi dari skor terbaru (terpisah dari level XP). */
export function literacyLevel(score) {
  if (score <= LITERACY_LEVEL_PEMULA_MAX) return 'Pemula';
  if (score <= LITERACY_LEVEL_MENENGAH_MAX) return 'Menengah';
  return 'Mahir';
}

/* Syarat post-test: minimal N materi dibaca dan M hari sejak pre-test. */
export function postTestSyarat(db, today) {
  if (!isDateKey(today)) return { allowed: false, missing: ['Tanggal tidak valid'] };
  const missing = [];
  const readCount = Object.values(db.learning.lessons || {}).filter((x) => x.readAt).length;
  if (readCount < LITERACY_MIN_LESSONS_READ) {
    missing.push(
      `Minimal ${LITERACY_MIN_LESSONS_READ} materi dibaca (${readCount}/${LITERACY_MIN_LESSONS_READ})`
    );
  }
  const pre = db.learning.pre;
  if (!pre || !pre.takenAt) {
    missing.push('Pre-test belum dikerjakan');
  } else if (!isDateKey(pre.takenAt)) {
    missing.push('Tanggal pre-test tidak valid');
  } else {
    const days = daysBetween(pre.takenAt, today);
    if (days < LITERACY_DAYS_SINCE_PRE) {
      missing.push(`Minimal ${LITERACY_DAYS_SINCE_PRE} hari sejak pre-test (${days} hari)`);
    }
  }
  return { allowed: missing.length === 0, missing };
}

/* Salinan acak (Fisher–Yates); array asli tidak diubah. `random` dari argumen
   supaya urutannya bisa dites. Dipakai untuk mengacak soal dan pilihan. */
export function shuffled(items, random = Math.random) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* Tinjauan per soal setelah post-test: jawaban pengguna (indeks pilihan asli,
   null kalau tidak tercatat), benar atau tidak, dan materi bertopik sama. */
export function reviewAnswers(answers, questions, lessons) {
  return questions.map((q) => {
    const raw = answers ? answers[q.id] : undefined;
    const n = Number(raw);
    const chosen =
      raw !== undefined &&
      raw !== null &&
      raw !== '' &&
      Number.isInteger(n) &&
      n >= 0 &&
      n < q.options.length
        ? n
        : null;
    return {
      id: q.id,
      chosen,
      correct: chosen === q.answer,
      lessons: lessons.filter((l) => l.topic === q.topic).map((l) => ({ id: l.id, title: l.title }))
    };
  });
}
