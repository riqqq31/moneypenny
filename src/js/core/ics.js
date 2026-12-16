/* Budget HP — pembuat pengingat kalender .ics (F6).
   Fungsi murni: tanggal dan jam berasal dari argumen. */
import { isDateKey, todayKey } from './date.js';

const EVENT_TITLE = 'Catat pengeluaran hari ini';
const CRLF = '\r\n';

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

/* Validasi jam "HH:MM"; fallback ke 20:00 bila tidak valid. */
function normalizeTime(time) {
  if (typeof time !== 'string') return '20:00';
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) return '20:00';
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return '20:00';
  return `${pad2(h)}:${pad2(min)}`;
}

/* DTSTART waktu lokal (floating): YYYYMMDDTHHMMSS tanpa Z. */
function localStamp(date, time) {
  const [y, mo, d] = date.split('-');
  const [h, mi] = time.split(':');
  return `${y}${mo}${d}T${h}${mi}00`;
}

/* DTSTAMP UTC: YYYYMMDDTHHMMSSZ. */
function utcStamp(now) {
  const d = now instanceof Date ? now : new Date(now);
  return (
    d.getUTCFullYear() +
    pad2(d.getUTCMonth() + 1) +
    pad2(d.getUTCDate()) +
    'T' +
    pad2(d.getUTCHours()) +
    pad2(d.getUTCMinutes()) +
    pad2(d.getUTCSeconds()) +
    'Z'
  );
}

/* Bangun string .ics untuk event harian pada jam pengingat. */
export function buildReminderIcs(reminderTime, today = todayKey(), now = new Date()) {
  const time = normalizeTime(reminderTime);
  const date = isDateKey(today) ? today : todayKey();
  const dateCompact = date.replace(/-/g, '');
  const uid = `budget-hp-reminder-${dateCompact}-${time.replace(':', '')}@budget-hp`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Budget HP//Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${localStamp(date, time)}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${EVENT_TITLE}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${EVENT_TITLE}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ];

  return lines.join(CRLF) + CRLF;
}

/* Nama file unduhan yang konsisten untuk jam pengingat. */
export function reminderFileName(reminderTime) {
  const time = normalizeTime(reminderTime);
  return `budget-hp-reminder-${time.replace(':', '')}.ics`;
}
