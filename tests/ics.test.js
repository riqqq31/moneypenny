import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildReminderIcs, reminderFileName } from '../src/js/core/ics.js';

test('buildReminderIcs memakai CRLF dan struktur VCALENDAR 2.0', () => {
  const ics = buildReminderIcs('20:00', '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(ics.replace(/\r\n/g, '\r')), 'baris harus CRLF');
  assert.ok(ics.includes('VERSION:2.0\r\n'));
});

test('buildReminderIcs memuat VEVENT dengan UID, DTSTAMP, DTSTART, RRULE, VALARM', () => {
  const ics = buildReminderIcs('20:00', '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
  assert.ok(ics.includes('BEGIN:VEVENT\r\n'));
  assert.ok(ics.includes('END:VEVENT\r\n'));
  assert.ok(/UID:.+@budget-hp\r\n/.test(ics));
  assert.ok(ics.includes('DTSTAMP:20261215T103000Z\r\n'));
  assert.ok(ics.includes('DTSTART:20261215T200000\r\n'));
  assert.ok(ics.includes('RRULE:FREQ=DAILY\r\n'));
  assert.ok(ics.includes('BEGIN:VALARM\r\n'));
  assert.ok(ics.includes('END:VALARM\r\n'));
  assert.ok(ics.includes('ACTION:DISPLAY\r\n'));
  assert.ok(ics.includes('TRIGGER:PT0S\r\n'));
});

test('buildReminderIcs berjudul "Catat pengeluaran hari ini" tanpa nominal', () => {
  const ics = buildReminderIcs('20:00', '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
  assert.ok(ics.includes('SUMMARY:Catat pengeluaran hari ini\r\n'));
  assert.ok(ics.includes('DESCRIPTION:Catat pengeluaran hari ini\r\n'));
  assert.ok(!/rupiah|Rp/i.test(ics));
});

test('buildReminderIcs: DTSTART waktu lokal floating (tanpa Z)', () => {
  const ics = buildReminderIcs('07:05', '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
  assert.ok(ics.includes('DTSTART:20261215T070500\r\n'));
  assert.ok(!ics.includes('DTSTART:20261215T070500Z'));
});

test('buildReminderIcs: jam tidak valid fallback ke 20:00', () => {
  for (const bad of ['25:00', 'abc', '', null, '9:99']) {
    const ics = buildReminderIcs(bad, '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
    assert.ok(ics.includes('DTSTART:20261215T200000\r\n'), `bad time ${bad}`);
  }
});

test('buildReminderIcs: ganti jam menghasilkan UID dan DTSTART berbeda', () => {
  const a = buildReminderIcs('20:00', '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
  const b = buildReminderIcs('19:00', '2026-12-15', new Date(Date.UTC(2026, 11, 15, 10, 30, 0)));
  const uidA = a.match(/UID:(.+)\r\n/)[1];
  const uidB = b.match(/UID:(.+)\r\n/)[1];
  assert.notEqual(uidA, uidB);
  assert.ok(b.includes('DTSTART:20261215T190000\r\n'));
});

test('reminderFileName mengikuti jam pengingat', () => {
  assert.equal(reminderFileName('20:00'), 'budget-hp-reminder-2000.ics');
  assert.equal(reminderFileName('7:5'), 'budget-hp-reminder-2000.ics');
  assert.equal(reminderFileName('06:45'), 'budget-hp-reminder-0645.ics');
});
