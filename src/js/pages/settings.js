/* Budget HP — halaman Pengaturan notifikasi (F5, T10).
   Toggle per jenis, ambang HP, dan jam pengingat. Disimpan ke db.notif. */
import { db, commit } from '../core/store.js';
import { buildReminderIcs, reminderFileName } from '../core/ics.js';
import { boot } from '../ui/boot.js';
import { $, el, clear, announce } from '../ui/dom.js';

const NOTICE_IDS = ['hp', 'jatah', 'streak', 'akhir-bulan', 'review', 'quest', 'harian'];

const NOTICE_LABELS = {
  hp: 'HP menipis',
  jatah: 'Belanja melebihi alokasi harian',
  streak: 'Rentetan aktif tapi HP menipis',
  'akhir-bulan': 'Bulan hampir berakhir',
  review: 'Transaksi tanpa tag dalam 7 hari',
  quest: 'Misi mingguan belum diklaim',
  harian: 'Belum mencatat pengeluaran hari ini'
};

boot({ page: 'settings', title: 'Pengaturan' });

const form = $('settings-form');
const togglesHost = $('settings-toggles');
const thresholdsHost = $('settings-thresholds');
const reminderInput = $('settings-reminder-time');
const icsBtn = $('settings-ics');
const saved = $('settings-saved');

const n = db.notif || {};

/* Render toggle per jenis notifikasi. */
function renderToggles() {
  clear(togglesHost);
  const enabled = n.enabled || {};
  NOTICE_IDS.forEach((id) => {
    const checked = enabled[id] !== false;
    const item = el('div', 'settings-toggle-item');
    const label = el('label', 'settings-toggle-label');
    const input = el('input', 'settings-toggle-input');
    input.type = 'checkbox';
    input.name = `notif-${id}`;
    input.checked = checked;
    label.appendChild(input);
    label.appendChild(el('span', null, NOTICE_LABELS[id]));
    item.appendChild(label);
    togglesHost.appendChild(item);
  });
}

/* Render input ambang HP (3 nilai persen). */
function renderThresholds() {
  clear(thresholdsHost);
  const thresholds = Array.isArray(n.hpThresholds) ? n.hpThresholds : [50, 20, 0];
  thresholds.forEach((t, i) => {
    const item = el('label', 'settings-threshold-item');
    item.appendChild(el('span', null, `Ambang ${i + 1}`));
    const input = el('input', 'settings-threshold-input');
    input.type = 'number';
    input.name = `threshold-${i}`;
    input.min = '0';
    input.max = '100';
    input.step = '1';
    input.value = String(t);
    item.appendChild(input);
    thresholdsHost.appendChild(item);
  });
}

/* Inisialisasi jam pengingat. */
reminderInput.value = n.reminderTime || '20:00';

renderToggles();
renderThresholds();

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(form);

  /* Simpan toggle per jenis. */
  const enabled = {};
  NOTICE_IDS.forEach((id) => {
    enabled[id] = fd.get(`notif-${id}`) === 'on';
  });

  /* Simpan ambang HP — hanya angka valid 0–100. */
  const thresholds = [];
  for (let i = 0; i < 3; i++) {
    const v = Number(fd.get(`threshold-${i}`));
    if (isFinite(v) && v >= 0 && v <= 100) thresholds.push(Math.round(v));
  }

  /* Simpan jam pengingat. */
  const reminderTime = fd.get('reminderTime') || '20:00';

  db.notif.enabled = enabled;
  db.notif.hpThresholds = thresholds.length ? thresholds : [50, 20, 0];
  db.notif.reminderTime = reminderTime;
  commit();

  saved.hidden = false;
  setTimeout(() => {
    saved.hidden = true;
  }, 1500);
});

icsBtn.addEventListener('click', () => {
  const time = reminderInput.value || n.reminderTime || '20:00';
  const ics = buildReminderIcs(time);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = reminderFileName(time);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  announce('Pengingat kalender diunduh');
});
