/* Budget HP — the life bar: HP numeral, budget bar, ramp and projection note. */

import {
  dayOfMonth,
  daysInMonth,
  monthKey,
  monthLabel,
  monthName,
  todayKey
} from '../core/date.js';
import { fmt } from '../core/format.js';
import { budgetFor, hpThisMonth, spendInMonth, xpForMonth } from '../core/rules.js';
import { db } from '../core/store.js';
import { $, clear, el } from '../ui/dom.js';

export function renderHP() {
  const today = todayKey();
  const mk = monthKey(today);
  const budget = budgetFor(db, mk);
  const spent = spendInMonth(db, mk);

  const num = $('hp-num');
  const math = $('hp-math');
  const note = $('hp-note');
  const bar = $('bar');
  const fill = $('bar-fill');
  const edge = $('bar-edge');
  const ramp = $('ramp');

  $('hp-date').textContent = monthLabel(mk);

  if (budget === null) {
    paintHp(num, '<small>Rp</small><span>—</span>', { unset: true });
    math.textContent = 'Budget belum diatur untuk ' + monthLabel(mk) + '.';
    $('bar-spent').textContent = spent ? 'terpakai ' + fmt(spent) : 'belum ada pengeluaran';
    $('bar-budget').textContent = 'belum ada budget bulanan';
    $('bar-spent').classList.remove('bad');
    bar.classList.remove('over');
    bar.classList.add('is-unset');
    bar.setAttribute(
      'aria-label',
      'Bar budget bulanan. Budget belum diatur untuk ' + monthLabel(mk) + '.'
    );
    fill.style.width = '0%';
    edge.style.left = '0%';
    note.innerHTML = 'Atur budget bulan ini di bawah dan bar langsung terisi.';
    buildRamp(ramp, -1, 'tanpa budget');
    return;
  }

  bar.classList.remove('is-unset');

  const hp = hpThisMonth(db, mk);
  const ratio = budget > 0 ? Math.max(0, Math.min(1, hp / budget)) : 0;

  if (hp < 0) {
    paintHp(num, '<small>Rp</small><span>−' + fmt(-hp) + '</span>', { neg: true });
  } else {
    paintHp(num, '<small>Rp</small><span>' + fmt(hp) + '</span>');
  }

  math.innerHTML =
    '<b>' + fmt(budget) + '</b> budget bulanan &nbsp;−&nbsp; <s>' + fmt(spent) + '</s> terpakai';

  $('bar-spent').textContent = hp < 0 ? 'lewat ' + fmt(-hp) : 'terpakai ' + fmt(spent);
  $('bar-budget').textContent = 'budget ' + fmt(budget);

  bar.classList.toggle('over', hp < 0);
  $('bar-spent').classList.toggle('bad', hp < 0);
  fill.style.width = (ratio * 100).toFixed(2) + '%';
  edge.style.left = (ratio * 100).toFixed(2) + '%';

  const zone = hp <= 0 ? -1 : Math.round(ratio * 10);
  const zoneText = hp < 0 ? 'lewat' : hp === 0 ? 'kosong' : 'zona ' + zone + '/10';
  bar.setAttribute(
    'aria-label',
    hp < 0
      ? 'Bar budget bulanan, melewati budget. Lewat ' +
          fmt(-hp) +
          ' rupiah dari budget bulanan ' +
          fmt(budget) +
          '.'
      : 'Bar budget bulanan, ' +
          (hp === 0 ? 'kosong' : 'zona ' + zone + ' dari 10') +
          '. Sisa ' +
          fmt(hp) +
          ' rupiah dari budget bulanan ' +
          fmt(budget) +
          '.'
  );

  buildRamp(ramp, zone, zoneText);

  /* The ramp is a desktop object; the phone keeps the same reading as a word. */
  const zoneHost = $('hp-zone');
  if (zoneHost) zoneHost.textContent = zoneText;

  const daysLeft = daysInMonth(mk) - dayOfMonth(today) + 1;
  const pace = hp > 0 ? Math.floor(hp / daysLeft) : 0;
  const potential = xpForMonth(hp, budget);

  if (hp < 0) {
    note.innerHTML =
      '<span class="bad">Lewat ' +
      fmt(-hp) +
      '. Tidak ada XP bulan ini, dan rentetan berakhir saat ' +
      monthName(mk) +
      ' ditutup.</span>';
  } else if (hp === 0) {
    note.innerHTML =
      '<span class="bad">Bar kosong. Bulan yang ditutup di angka nol tidak memberi XP dan mengakhiri rentetan.</span>';
  } else {
    note.innerHTML =
      '<b>+' +
      potential +
      ' XP</b> jika ' +
      monthName(mk) +
      ' ditutup di sini. Rentetan ' +
      db.game.streak +
      ' → ' +
      (db.game.streak + 1) +
      '.<br>Aman dibelanjakan <b>' +
      fmt(pace) +
      '</b> per hari selama ' +
      daysLeft +
      ' hari tersisa.';
  }
}

/* #hp-num is a live region: repaint only when the value or state really changes,
   so tagging and day selection do not re-announce the HP total. */
function paintHp(num, html, opts = {}) {
  num.classList.toggle('neg', !!opts.neg);
  num.classList.toggle('unset', !!opts.unset);
  const key =
    html.replace(/<[^>]*>/g, '') + (opts.neg ? '|neg' : '') + (opts.unset ? '|unset' : '');
  if (num.dataset.painted !== key) {
    num.dataset.painted = key;
    num.innerHTML = html;
  }
  fitHp(num);
}

/* The numeral is nowrap. If the formatted value plus its Rp prefix would
   overflow the column, scale it down through --hp-size instead of shrinking
   every HP numeral. */
export function fitHp(num) {
  if (!num || !num.clientWidth) return;
  num.style.removeProperty('--hp-size');
  const text = num.querySelector('span');
  if (!text) return;
  let width = text.getBoundingClientRect().width;
  const small = num.querySelector('small');
  if (small) {
    width +=
      small.getBoundingClientRect().width +
      (parseFloat(window.getComputedStyle(small).marginRight) || 0);
  }
  const avail = num.clientWidth;
  if (width <= avail) return;
  const size = parseFloat(window.getComputedStyle(num).fontSize);
  const next = Math.max(24, Math.floor((size * (avail - 2)) / width));
  num.style.setProperty('--hp-size', next + 'px');
}

function buildRamp(host, lit, label) {
  clear(host);
  for (let i = 0; i < 11; i++) {
    const b = el('i');
    if (i === lit) b.className = 'on';
    host.appendChild(b);
  }
  host.appendChild(el('span', null, label));
}
