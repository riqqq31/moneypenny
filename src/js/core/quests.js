/* Budget HP — quest mingguan (F7).
   Fungsi murni: tanggal dari argumen, tidak mengimpor store/UI.
   Periode Senin–Minggu, reset tiap minggu. */
import { addDays, dateKey, isDateKey, parseKey, todayKey } from './date.js';
import { spendOn } from './rules.js';

export const QUEST_XP = 5;
export const QUEST_XP_MAX_PER_WEEK = 2;
const QUEST_CHECK_IDS = new Set(['no-spend', 'review-tags', 'sisihkan-10', 'cek-langganan']);

export const QUESTS = [
  {
    id: 'no-spend',
    title: '1 hari tanpa belanja',
    rule: 'Ada hari yang sudah lewat minggu ini tanpa transaksi, lalu konfirmasi.'
  },
  {
    id: 'review-tags',
    title: 'Tag semua transaksi',
    rule: 'Minggu ini ≥ 3 transaksi dan semuanya bertag.'
  },
  {
    id: 'sisihkan-10',
    title: 'Sisihkan 10% untuk tabungan',
    rule: 'Konfirmasi sendiri.'
  },
  {
    id: 'cek-langganan',
    title: 'Cek 3 langganan',
    rule: 'Konfirmasi sendiri.'
  }
];

/* Senin sebagai awal minggu (periode Senin–Minggu). */
export function weekKey(k) {
  if (!isDateKey(k)) return null;
  const d = parseKey(k);
  const day = d.getDay(); /* 0 = Minggu, 1 = Senin, ..., 6 = Sabtu */
  const mondayOffset = (day + 6) % 7;
  d.setDate(d.getDate() - mondayOffset);
  return dateKey(d);
}

function weekEnd(week) {
  return addDays(week, 6);
}

function claimsForWeek(db, week) {
  const claims = (db.quests && db.quests.claims) || [];
  return claims.filter((c) => c.week === week);
}

function xpClaimsLeft(db, week) {
  const used = claimsForWeek(db, week).filter((c) => c.xp > 0).length;
  return Math.max(0, QUEST_XP_MAX_PER_WEEK - used);
}

/* Ada hari yang sudah lewat minggu ini (≥ startDate) tanpa transaksi. */
function hasNoSpendDay(db, today) {
  const week = weekKey(today);
  const start = isDateKey(db.settings && db.settings.startDate)
    ? db.settings.startDate
    : week;
  let d = week < start ? start : week;
  const end = addDays(today, -1);
  while (d <= end) {
    if (spendOn(db, d) === 0) return true;
    d = addDays(d, 1);
  }
  return false;
}

/* Minggu ini ≥ 3 transaksi dan semuanya bertag. */
function allTaggedThisWeek(db, today) {
  const week = weekKey(today);
  const end = weekEnd(week);
  const txs = (db.transactions || []).filter((t) => t.date >= week && t.date <= end);
  return txs.length >= 3 && txs.every((t) => !!t.regretTag);
}

function eligible(db, id, today) {
  if (id === 'no-spend') return hasNoSpendDay(db, today);
  if (id === 'review-tags') return allTaggedThisWeek(db, today);
  if (id === 'sisihkan-10' || id === 'cek-langganan') return true;
  return false;
}

/* Status semua quest untuk minggu berjalan. */
export function questStatus(db, today = todayKey()) {
  if (!db || !isDateKey(today)) return [];
  const week = weekKey(today);
  const claimedIds = new Set(claimsForWeek(db, week).map((c) => c.id));
  const xpLeft = xpClaimsLeft(db, week);

  return QUESTS.map((q) => {
    const claimed = claimedIds.has(q.id);
    const canClaim = !claimed && eligible(db, q.id, today);
    return {
      id: q.id,
      title: q.title,
      rule: q.rule,
      claimed,
      canClaim,
      xp: xpLeft > 0 ? QUEST_XP : 0
    };
  });
}

/* Klaim satu quest. Memutasi db.quests.claims dan db.game.xp.
   Kembalikan { ok, xp, reason }. */
export function claimQuest(db, id, today = todayKey()) {
  if (!db || !isDateKey(today)) return { ok: false, xp: 0, reason: 'invalid' };
  if (!QUEST_CHECK_IDS.has(id)) return { ok: false, xp: 0, reason: 'unknown' };
  if (!db.quests) db.quests = { claims: [] };
  if (!Array.isArray(db.quests.claims)) db.quests.claims = [];

  const week = weekKey(today);
  if (db.quests.claims.some((c) => c.week === week && c.id === id)) {
    return { ok: false, xp: 0, reason: 'claimed' };
  }
  if (!eligible(db, id, today)) {
    return { ok: false, xp: 0, reason: 'ineligible' };
  }

  const xp = xpClaimsLeft(db, week) > 0 ? QUEST_XP : 0;
  db.quests.claims.push({ id, week, xp });
  if (xp > 0) db.game.xp += xp;
  return { ok: true, xp, reason: null };
}
