/* Budget HP — localStorage boundary: shape, validation, save/load.
   Everything crossing this file is untrusted (imports, old versions, edits). */

import { CAT_LABEL, STORAGE_KEY } from './config.js';
import { isDateKey, monthKey, shiftMonth, todayKey } from './date.js';
import { uid } from './id.js';
import { normalizeProfile } from './profile.js';

export function fresh() {
  const t = todayKey();
  return {
    version: 1,
    settings: { startDate: t, budgets: {} },
    transactions: [],
    game: {
      xp: 0,
      streak: 0,
      longestStreak: 0,
      lastProcessedMonth: shiftMonth(monthKey(t), -1)
    },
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
    profile: null
  };
}

export function normalize(raw) {
  const base = fresh();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw.settings || {};
  const g = raw.game || {};
  const l = raw.learning;

  const defaultLearning = {
    pre: null,
    post: null,
    lessons: {},
    lastShownDate: null,
    preInviteDismissedAt: null
  };

  let learning;
  if (!l || typeof l !== 'object' || Array.isArray(l)) {
    /* learning tidak ada (backup lama) atau rusak → isi default. */
    learning = { ...defaultLearning };
  } else {
    /* Reset hanya bagian yang rusak. Transaksi, budget, dan game utuh.
       Id materi yang tidak dikenal dibiarkan, tidak bikin error. */
    const pre = l.pre && typeof l.pre === 'object' && !Array.isArray(l.pre) ? l.pre : null;
    const post = l.post && typeof l.post === 'object' && !Array.isArray(l.post) ? l.post : null;
    const lessons =
      l.lessons && typeof l.lessons === 'object' && !Array.isArray(l.lessons) ? l.lessons : {};
    const lastShownDate =
      typeof l.lastShownDate === 'string' || l.lastShownDate === null ? l.lastShownDate : null;
    const preInviteDismissedAt =
      typeof l.preInviteDismissedAt === 'string' || l.preInviteDismissedAt === null
        ? l.preInviteDismissedAt
        : null;
    learning = { pre, post, lessons, lastShownDate, preInviteDismissedAt };
  }

  const defaultNotif = {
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
  };
  const n = raw.notif;
  let notif;
  if (!n || typeof n !== 'object' || Array.isArray(n)) {
    /* notif tidak ada (backup lama) atau rusak → isi default. */
    notif = { ...defaultNotif };
  } else {
    /* Reset hanya bagian yang rusak. Data lain utuh. */
    const enabled =
      n.enabled && typeof n.enabled === 'object' && !Array.isArray(n.enabled)
        ? n.enabled
        : { ...defaultNotif.enabled };
    const hpThresholds =
      Array.isArray(n.hpThresholds) && n.hpThresholds.every((v) => typeof v === 'number')
        ? [...n.hpThresholds]
        : [...defaultNotif.hpThresholds];
    const reminderTime =
      typeof n.reminderTime === 'string' ? n.reminderTime : defaultNotif.reminderTime;
    const shown = n.shown && typeof n.shown === 'object' && !Array.isArray(n.shown) ? n.shown : {};
    const last = n.last && typeof n.last === 'object' && !Array.isArray(n.last) ? n.last : null;
    notif = { enabled, hpThresholds, reminderTime, shown, last };
  }

  const defaultQuests = { claims: [] };
  const q = raw.quests;
  let quests;
  if (!q || typeof q !== 'object' || Array.isArray(q)) {
    /* quests tidak ada (backup lama) atau rusak → isi default. */
    quests = { ...defaultQuests };
  } else {
    const claims = Array.isArray(q.claims) ? q.claims : [];
    quests = { claims };
  }

  /* profile tidak ada (backup lama) atau rusak → null; bagian lain utuh. */
  const profile = normalizeProfile(raw.profile);

  const budgets = {};
  if (s.budgets && typeof s.budgets === 'object') {
    Object.keys(s.budgets).forEach((k) => {
      const v = Number(s.budgets[k]);
      if (/^\d{4}-\d{2}$/.test(k) && isFinite(v) && v > 0) budgets[k] = Math.round(v);
    });
  }

  const txs = Array.isArray(raw.transactions)
    ? raw.transactions
        .filter((t) => t && isDateKey(t.date) && isFinite(Number(t.amount)) && Number(t.amount) > 0)
        .map((t) => ({
          id: String(t.id || uid()),
          amount: Math.round(Number(t.amount)),
          category: CAT_LABEL[t.category] ? t.category : 'other',
          note: String(t.note || '').slice(0, 80),
          date: t.date,
          regretTag:
            t.regretTag === 'worth' || t.regretTag === 'neutral' || t.regretTag === 'regret'
              ? t.regretTag
              : null,
          createdAt: Number(t.createdAt) || 0
        }))
    : [];

  return {
    version: 1,
    settings: {
      startDate: isDateKey(s.startDate) ? s.startDate : base.settings.startDate,
      budgets
    },
    transactions: txs,
    game: {
      xp: Math.max(0, Math.round(Number(g.xp) || 0)),
      streak: Math.max(0, Math.round(Number(g.streak) || 0)),
      longestStreak: Math.max(0, Math.round(Number(g.longestStreak) || 0)),
      /* Legacy backups carried day-based fields; a missing month starts the
         monthly loop at the previous month, so old XP is kept untouched. */
      lastProcessedMonth: /^\d{4}-\d{2}$/.test(g.lastProcessedMonth)
        ? g.lastProcessedMonth
        : shiftMonth(monthKey(base.settings.startDate), -1)
    },
    learning,
    notif,
    quests,
    profile
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalize(JSON.parse(raw)) : fresh();
  } catch {
    return fresh();
  }
}

export function save(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    /* private mode: the session still works in memory */
  }
}
