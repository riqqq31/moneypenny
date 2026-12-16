/* Budget HP — banner notifikasi in-app di Board (F5).
   Dihitung saat app dibuka, maksimal satu per hari, bisa ditutup. */
import { pickNotice, noticeText } from '../core/notices.js';
import { db, commit } from '../core/store.js';
import { todayKey } from '../core/date.js';
import { el, clear } from '../ui/dom.js';

/* onClose, kalau ada, menggantikan render ulang setelah banner ditutup, supaya
   halaman bisa sekaligus menampilkan kartu berikutnya di tempat yang sama. */
export function renderNoticeBanner(host, { onClose } = {}) {
  const today = todayKey();
  clear(host);
  host.hidden = true;

  const last = db.notif.last;

  let notice;
  if (last && last.date === today && !last.dismissed) {
    /* Kartu yang sudah ditampilkan hari ini (belum ditutup) ditampilkan ulang. */
    notice = { id: last.id, text: noticeText(last.id) };
  } else {
    notice = pickNotice(db, today, new Date());
    if (notice) {
      /* Tandai sebagai sudah ditampilkan hari ini supaya tidak muncul ulang,
         dan catat tanggal tampil untuk cooldown per jenis notifikasi. */
      db.notif.last = { date: today, id: notice.id, dismissed: false };
      db.notif.shown = db.notif.shown || {};
      db.notif.shown[notice.key] = today;
      commit();
    }
  }

  if (!notice) return;

  host.hidden = false;
  const banner = el('div', 'notice-banner');
  banner.appendChild(el('p', null, notice.text));

  const actions = el('div', 'notice-banner-actions');
  const close = el('button', 'btn quiet', 'Tutup');
  close.addEventListener('click', () => {
    db.notif.last = { date: today, id: notice.id, dismissed: true };
    commit();
    if (onClose) onClose();
    else renderNoticeBanner(host);
  });
  actions.appendChild(close);
  banner.appendChild(actions);
  host.appendChild(banner);
}
