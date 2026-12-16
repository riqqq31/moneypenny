/* Budget HP — the week page: trailing seven days as the whole view. */

import { renderFooterMeta } from '../components/budget.js';
import { bindDataActions } from '../components/data.js';
import { createWeekRail } from '../components/week.js';
import { COACH_MIN_TAGGED, coachInsights } from '../core/coach.js';
import { todayKey } from '../core/date.js';
import { fmt } from '../core/format.js';
import { db } from '../core/store.js';
import { $, announce, clear, el } from '../ui/dom.js';
import { boot, onVisible } from '../ui/boot.js';
import { href, query, queryDay, setQuery } from '../ui/url.js';

const rail = createWeekRail({
  selectedDay: queryDay() || todayKey(),
  onSelectDay(day) {
    setQuery({ day });
    syncAddLink();
  },
  onChange() {
    renderCoach();
  }
});

boot({ page: 'week', title: '7 hari terakhir' });
rail.render();
renderCoach();
renderFooterMeta();

function syncAddLink() {
  const add = $('foot-add');
  if (add) add.href = href('add.html', { from: 'week', day: rail.day });
}

syncAddLink();

const added = query('added');
if (added) {
  const tx = db.transactions.find((t) => t.id === added);
  announce(
    tx ? 'Pengeluaran ditambahkan, ' + fmt(tx.amount) + ' rupiah' : 'Pengeluaran ditambahkan'
  );
  setQuery({ added: null });
}

function refresh() {
  rail.render();
  renderCoach();
  renderFooterMeta();
}

function coachTitle(insight) {
  switch (insight.id) {
    case 'top-category':
      return 'Kategori sesal teratas';
    case 'regret-share':
      return 'Porsi belanja sesal';
    case 'weekend-diff':
      return 'Akhir pekan vs hari kerja';
    case 'trend':
      return 'Tren vs 28 hari sebelumnya';
    default:
      return '';
  }
}

function coachDetail(insight) {
  switch (insight.id) {
    case 'top-category':
      return `${insight.label} menyumbang ${insight.sharePct}% dari belanja sesal (${insight.regretCount} transaksi sesal, ${fmt(insight.amount)}).`;
    case 'regret-share':
      return `${insight.pct}% dari belanja bertag ditandai sesal (${fmt(insight.regretAmount)} dari ${fmt(insight.total)}).`;
    case 'weekend-diff': {
      const dir = insight.diffPts >= 0 ? 'lebih tinggi' : 'lebih rendah';
      return `Tingkat sesal ${insight.weekendPct}% di akhir pekan vs ${insight.weekdayPct}% di hari kerja (${Math.abs(insight.diffPts)} poin ${dir} di akhir pekan).`;
    }
    case 'trend': {
      const sign = insight.diffPts > 0 ? '+' : '';
      return `Tingkat sesal ${insight.currentPct}% vs ${insight.previousPct}% pada 28 hari sebelumnya (${sign}${insight.diffPts} poin).`;
    }
    default:
      return '';
  }
}

function renderCoach() {
  const host = $('coach');
  if (!host) return;
  clear(host);

  const heading = el('h2', null, 'Pelatih Penyesalan');
  heading.id = 'coach-h';
  host.appendChild(heading);

  const result = coachInsights(db, todayKey());
  if (!result.ready) {
    host.appendChild(
      el(
        'p',
        'coach-invite',
        `Beri tag minimal ${COACH_MIN_TAGGED} transaksi dalam 28 hari terakhir untuk melihat wawasan (${result.taggedCount}/${COACH_MIN_TAGGED} bertag).`
      )
    );
    return;
  }

  if (!result.insights.length) {
    host.appendChild(el('p', 'empty', 'Belum ada wawasan.'));
    return;
  }

  const list = el('div', 'coach-list');
  result.insights.forEach((insight) => {
    const card = el('article', 'coach-card');
    card.appendChild(el('h3', null, coachTitle(insight)));
    card.appendChild(el('p', 'coach-detail', coachDetail(insight)));

    const tip = el('p', 'coach-tip');
    tip.appendChild(el('span', 'coach-tip-text', insight.tip.text));
    if (insight.tip.placeholder) {
      tip.appendChild(el('span', 'coach-placeholder', 'Contoh, belum divalidasi'));
    }
    card.appendChild(tip);
    list.appendChild(card);
  });
  host.appendChild(list);
}

bindDataActions({ refresh });

onVisible(refresh);
