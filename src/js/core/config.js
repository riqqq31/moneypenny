/* Budget HP — single source of truth for names, keys and vocabularies. */

/* The one place the display name lives. UI, title and export all read it. */
export const APP_NAME = 'Budget HP';

/* Stable storage id, deliberately independent of APP_NAME. */
export const STORAGE_KEY = 'budget-hp.v1';

/* A perfect month is worth one level step. */
export const XP_MONTH_CAP = 100;

export const CATEGORIES = [
  ['food', 'Makan'],
  ['transport', 'Transportasi'],
  ['shopping', 'Belanja'],
  ['fun', 'Hiburan'],
  ['bills', 'Tagihan'],
  ['other', 'Lainnya']
];

export const CAT_LABEL = Object.fromEntries(CATEGORIES);

export const TAGS = [
  ['worth', 'Puas'],
  ['neutral', 'Biasa'],
  ['regret', 'Sesal']
];

export const TAG_LABEL = Object.fromEntries(TAGS);

/* Fixed per-category pigments. Identity only: status still uses amber and rust. */
export const CAT_COLORS = {
  food: '#A8B98D',
  transport: '#83A9BE',
  shopping: '#C98E7E',
  fun: '#B79BC6',
  bills: '#CFB06B',
  other: '#9DA096'
};

/* Literasi keuangan — konstanta F4 (05-TASKS.md T3, 01-SPEC.md). */
export const LITERACY_MIN_LESSONS_READ = 5; /* minimal materi dibaca sebelum post-test */
export const LITERACY_DAYS_SINCE_PRE = 14; /* hari sejak pre-test sebelum post-test dibuka */
export const LITERACY_COOLDOWN_DAYS = 14; /* jeda setelah "Nanti" / ajakan pre-test ditutup */
export const LITERACY_LEVEL_PEMULA_MAX = 39; /* 0–39 Pemula */
export const LITERACY_LEVEL_MENENGAH_MAX = 69; /* 40–69 Menengah, 70–100 Mahir */
