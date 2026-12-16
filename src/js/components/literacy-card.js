/* Budget HP — mikro-lesson kontekstual di papan (F3).
   Satu kartu di bawah HP: ajakan pre-test, atau kartu materi dari pickLesson. */
import { pickLesson, reasonFor } from '../core/literacy.js';
import { LESSONS } from '../content/lessons.js';
import { db, commit } from '../core/store.js';
import { todayKey } from '../core/date.js';
import { el, clear } from '../ui/dom.js';

const PRE_COOLDOWN_DAYS = 14;

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / (1000 * 60 * 60 * 24));
}

function findLessonTitle(id) {
  const l = LESSONS.find((x) => x.id === id);
  return l ? l.title : id;
}

/* Materi yang sudah tampil hari ini dan belum dibaca/ditutup. */
function shownToday(lessons, today) {
  const id = Object.keys(lessons).find(
    (k) => lessons[k].shownAt === today && !lessons[k].readAt && lessons[k].dismissedAt !== today
  );
  return id || null;
}

/* Render maksimal satu kartu di host. Memuat ulang dari db setiap kali dipanggil,
   sehingga "Nanti" dan "Selesai baca" langsung hilang kartu dari papan. */
export function renderLiteracyCard(host) {
  const today = todayKey();
  clear(host);
  host.hidden = true;

  const pre = db.learning.pre;
  const lessons = db.learning.lessons || (db.learning.lessons = {});

  /* Ajakan pre-test kalau belum dikerjakan. Digantikan kartu materi setelah pre-test. */
  if (!pre) {
    const dismissed = db.learning.preInviteDismissedAt;
    if (dismissed && daysBetween(dismissed, today) < PRE_COOLDOWN_DAYS) return;
    host.hidden = false;
    const card = el('div', 'literacy-card invite');
    card.appendChild(el('h3', null, 'Mulai pre-test'));
    card.appendChild(
      el(
        'p',
        null,
        'Kerjakan pre-test dulu sebelum membaca materi, agar skor awal Anda tidak terkontaminasi.'
      )
    );
    const actions = el('div', 'literacy-card-actions');
    const start = el('button', 'btn primary', 'Mulai pre-test');
    start.addEventListener('click', () => {
      window.location.href = 'belajar.html?quiz=pre';
    });
    const close = el('button', 'btn quiet', 'Tutup');
    close.addEventListener('click', () => {
      db.learning.preInviteDismissedAt = today;
      commit();
      renderLiteracyCard(host);
    });
    actions.appendChild(start);
    actions.appendChild(close);
    card.appendChild(actions);
    host.appendChild(card);
    return;
  }

  /* Kartu yang sudah dipilih hari ini ditampilkan ulang apa adanya,
     supaya "kartu hari itu tetap sama sampai dibaca atau ditutup". */
  let lesson;
  const shownId = shownToday(lessons, today);
  if (shownId) {
    lesson = {
      lessonId: shownId,
      reason: reasonFor(db, shownId, today) || 'Materi pilihan hari ini'
    };
  } else {
    lesson = pickLesson(db, today);
    if (!lesson) return;
    const fresh = lessons[lesson.lessonId] || {};
    fresh.shownAt = today;
    lessons[lesson.lessonId] = fresh;
    db.learning.lastShownDate = today;
    commit();
  }

  host.hidden = false;
  const card = el('div', 'literacy-card lesson');
  card.appendChild(el('h3', null, findLessonTitle(lesson.lessonId)));
  card.appendChild(el('p', null, lesson.reason));
  const actions = el('div', 'literacy-card-actions');
  const baca = el('a', 'btn primary', 'Baca');
  baca.href = 'belajar.html?id=' + lesson.lessonId;
  const nanti = el('button', 'btn quiet', 'Nanti');
  nanti.addEventListener('click', () => {
    const cur = lessons[lesson.lessonId] || {};
    cur.dismissedAt = today;
    lessons[lesson.lessonId] = cur;
    db.learning.lastShownDate = today;
    commit();
    renderLiteracyCard(host);
  });
  actions.appendChild(baca);
  actions.appendChild(nanti);
  card.appendChild(actions);
  host.appendChild(card);
}
