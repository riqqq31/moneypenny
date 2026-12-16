/* Budget HP — profil mahasiswa untuk urutan materi (F10).
   Fungsi murni: tidak membaca store/UI. */

export const PROFILE_SOURCES = [
  ['kiriman', 'Kiriman'],
  ['beasiswa', 'Beasiswa'],
  ['kerja', 'Kerja'],
  ['campuran', 'Campuran']
];

export const PROFILE_HOUSINGS = [
  ['kos', 'Kos'],
  ['rumah', 'Rumah']
];

const SOURCE_VALUES = new Set(PROFILE_SOURCES.map((o) => o[0]));
const HOUSING_VALUES = new Set(PROFILE_HOUSINGS.map((o) => o[0]));

/* Kembalikan { source, housing } yang valid, atau null. Properti lain dibuang. */
export function normalizeProfile(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (!SOURCE_VALUES.has(value.source) || !HOUSING_VALUES.has(value.housing)) {
    return null;
  }
  return { source: value.source, housing: value.housing };
}

/* Urutan daftar materi sesuai profil:
   - housing 'kos' → kos-kuota paling atas
   - source 'kiriman'/'beasiswa' → budgeting-kiriman berikutnya
   Materi lain mempertahankan urutan aslinya. Tidak memutasi array masukan. */
export function orderLessons(lessons, profile) {
  const list = Array.isArray(lessons) ? lessons.slice() : [];
  const valid = normalizeProfile(profile);
  if (!valid) return list;

  const frontIds = [];
  if (valid.housing === 'kos') frontIds.push('kos-kuota');
  if (valid.source === 'kiriman' || valid.source === 'beasiswa') {
    frontIds.push('budgeting-kiriman');
  }
  if (!frontIds.length) return list;

  const front = [];
  frontIds.forEach((id) => {
    const item = list.find((lesson) => lesson.id === id);
    if (item) front.push(item);
  });
  if (!front.length) return list;

  const moved = new Set(front.map((lesson) => lesson.id));
  return front.concat(list.filter((lesson) => !moved.has(lesson.id)));
}
