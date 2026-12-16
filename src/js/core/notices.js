/* Budget HP — aturan notifikasi in-app (F5).
   Fungsi murni: semua data yang dibaca datang dari argumen, tidak mengimpor store/UI. */
import { budgetFor, hpThisMonth, spendInMonth, spendOn } from './rules.js';
import {
  addDays,
  dateKey,
  dayOfMonth,
  daysInMonth,
  isDateKey,
  monthKey,
  parseKey,
  todayKey,
  weekdayShort
} from './date.js';
import { pickLesson } from './literacy.js';

const NOTICE_PRIORITY = ['hp', 'jatah', 'streak', 'akhir-bulan', 'review', 'quest', 'harian'];

const DEFAULT_REMINDER_TIME = '20:00';

/* Daftar id quest dari F7 (06-SPEC-FASE2.md). Digunakan untuk deteksi quest
   belum diklaim. Disinkronkan dengan core/quests.js saat T12 dikerjakan. */
const QUEST_IDS = ['no-spend', 'review-tags', 'sisihkan-10', 'cek-langganan'];

const NOTICE_TEXT = {
  hp: 'Sisa HP Anda menipis. Kurangi pengeluaran non-esensial hari ini.',
  jatah: 'Belanja hari ini melebihi alokasi harian. Pertimbangkan menunda pembelian non-esensial.',
  streak: 'Rentetan Anda masih aktif, tetapi HP menipis. Jaga konsistensi.',
  'akhir-bulan': 'Bulan ini hampir berakhir. Selesaikan catatan pengeluaran sebelum reset bulan.',
  review: 'Ada transaksi tanpa tag dalam 7 hari terakhir. Beri tag agar laporan lebih akurat.',
  quest: 'Akhir pekan! Selesaikan misi mingguan untuk hadiah XP.',
  harian: 'Belum mencatat pengeluaran hari ini. Catat untuk mengawasi keuangan.'
};

/* Senin sebagai awal minggu (06-SPEC-FASE2.md: periode Senin–Minggu). */
function weekKey(k) {
  const d = parseKey(k);
  const day = d.getDay(); /* 0 = Minggu, 1 = Senin, ..., 6 = Sabtu */
  const mondayOffset = (day + 6) % 7;
  d.setDate(d.getDate() - mondayOffset);
  return dateKey(d);
}

function daysBetween(a, b) {
  if (!a || !b) return 0;
  return Math.round(
    (new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / (1000 * 60 * 60 * 24)
  );
}

function sameMonth(a, b) {
  return a && b && a.slice(0, 7) === b.slice(0, 7);
}

function sameWeek(a, b) {
  return a && b && weekKey(a) === weekKey(b);
}

function claimed(quests, questId, week) {
  return (quests.claims || []).some((c) => c.id === questId && c.week === week);
}

function isTimeAtOrAfter(now, timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return now.getHours() > h || (now.getHours() === h && now.getMinutes() >= m);
}

/* Id materi yang benar-benar tampil sebagai kartu di Board hari ini. */
function activeLessonCard(db, today) {
  const l = db.learning || {};
  if (!l.pre) return null; /* yang tampil adalah ajakan pre-test */
  const lessons = l.lessons || {};
  const shownId = Object.keys(lessons).find((k) => {
    const lesson = lessons[k];
    return lesson && lesson.shownAt === today && !lesson.readAt && lesson.dismissedAt !== today;
  });
  if (shownId) return shownId;
  const picked = pickLesson(db, today);
  return picked ? picked.lessonId : null;
}

/* Teks banner untuk setiap id notifikasi. Tanpa nominal uang (F5). */
export function noticeText(id) {
  return NOTICE_TEXT[id] || '';
}

/* Pilih paling banyak satu notifikasi yang akan ditampilkan.
   Urutan prioritas: yang pertama cocok menang. Kembalikan null kalau tidak ada.
   `today` default hari ini; `now` default waktu sekarang (untuk cek jam pengingat). */
export function pickNotice(db, today = todayKey(), now = new Date()) {
  if (!db || !db.settings || !isDateKey(today)) return null;

  const n = db.notif || {};
  const enabled = n.enabled || {};
  const shown = n.shown || {};
  const last = n.last;

  /* Maksimal satu banner per hari. */
  if (last && last.date === today) return null;

  const mk = monthKey(today);
  const budget = budgetFor(db, mk);
  const hasBudget = budget !== null;
  const spentToday = spendOn(db, today);
  const spentInMonth = spendInMonth(db, mk);
  const spentBeforeToday = spentInMonth - spentToday;
  const daysRemaining = daysInMonth(mk) - dayOfMonth(today) + 1;
  const hp = hasBudget ? hpThisMonth(db, mk) : null;

  /* Hanya lewati hp kalau kartu materi dana-darurat benar-benar sedang tampil. */
  const danaDaruratActive = activeLessonCard(db, today) === 'dana-darurat';

  for (const id of NOTICE_PRIORITY) {
    if (!enabled[id]) continue;

    let conditionMet = false;
    let shownKey = id;

    if (id === 'hp') {
      if (!hasBudget || danaDaruratActive) continue;
      const thresholds = (Array.isArray(n.hpThresholds) ? n.hpThresholds : [50, 20, 0])
        .filter((t) => typeof t === 'number')
        .sort((a, b) => a - b);
      let matched = null;
      for (const t of thresholds) {
        if (hp <= (t / 100) * budget) {
          matched = t;
          break;
        }
      }
      if (matched === null) continue;
      shownKey = `hp:${matched}`;
      /* Cooldown: sekali per ambang per bulan. */
      if (sameMonth(shown[shownKey], today)) continue;
      conditionMet = true;
    } else if (id === 'jatah') {
      if (!hasBudget) continue;
      const allowance = (budget - spentBeforeToday) / daysRemaining;
      if (spentToday <= allowance) continue;
      /* Cooldown: 1 hari. */
      if (shown['jatah'] === today) continue;
      conditionMet = true;
    } else if (id === 'streak') {
      if (!hasBudget || (db.game && (db.game.streak || 0)) <= 0) continue;
      if (hp > 0.2 * budget) continue;
      /* Cooldown: sekali per bulan. */
      if (sameMonth(shown['streak'], today)) continue;
      conditionMet = true;
    } else if (id === 'akhir-bulan') {
      if (!hasBudget) continue;
      if (daysRemaining > 5) continue;
      /* Cooldown: sekali per bulan. */
      if (sameMonth(shown['akhir-bulan'], today)) continue;
      conditionMet = true;
    } else if (id === 'review') {
      const from = addDays(today, -6);
      const untagged = db.transactions.filter(
        (t) => t.date >= from && t.date <= today && t.regretTag === null
      );
      if (untagged.length === 0) continue;
      /* Cooldown: 3 hari. Belum pernah ditampilkan = cooldown sudah lewat. */
      if (shown['review'] && daysBetween(shown['review'], today) < 3) continue;
      conditionMet = true;
    } else if (id === 'quest') {
      const wd = weekdayShort(today);
      if (wd !== 'SAB' && wd !== 'MIN') continue;
      const wk = weekKey(today);
      const hasUnclaimed = QUEST_IDS.some((q) => !claimed(db.quests || {}, q, wk));
      if (!hasUnclaimed) continue;
      /* Cooldown: sekali per minggu. */
      if (sameWeek(shown['quest'], today)) continue;
      conditionMet = true;
    } else if (id === 'harian') {
      if (spentToday > 0) continue;
      if (!isTimeAtOrAfter(now, n.reminderTime || DEFAULT_REMINDER_TIME)) continue;
      /* Cooldown: 1 hari. */
      if (shown['harian'] === today) continue;
      conditionMet = true;
    }

    if (conditionMet) {
      return { id, key: shownKey, text: noticeText(id) };
    }
  }

  return null;
}
