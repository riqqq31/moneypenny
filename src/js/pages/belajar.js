/* Budget HP — halaman Belajar: daftar materi, baca materi, pre-test, post-test. */

import { db, commit } from '../core/store.js';
import { LESSONS } from '../content/lessons.js';
import { QUESTIONS } from '../content/quiz.js';
import {
  computeScore,
  literacyLevel,
  postTestSyarat,
  reviewAnswers,
  shuffled
} from '../core/literacy.js';
import { questStatus, claimQuest } from '../core/quests.js';
import {
  SIMULATOR_TENOR_MAX,
  SIMULATOR_TENOR_MIN,
  simulateInstallment
} from '../core/simulator.js';
import { monthKey, todayKey } from '../core/date.js';
import { fmt, formatAmountInput, toAmount } from '../core/format.js';
import { budgetFor } from '../core/rules.js';
import {
  PROFILE_HOUSINGS,
  PROFILE_SOURCES,
  normalizeProfile,
  orderLessons
} from '../core/profile.js';
import { renderStats } from '../components/stats.js';
import { $, el, clear, announce } from '../ui/dom.js';
import { boot } from '../ui/boot.js';
import { query, href } from '../ui/url.js';

boot({ page: 'belajar', title: 'Belajar' });

const root = $('study-root');
const today = todayKey();

const lessonsMap = db.learning.lessons || {};

function currentReadCount() {
  return Object.keys(lessonsMap).filter((id) => lessonsMap[id].readAt).length;
}

function currentLiteracyScore() {
  if (db.learning.post) return db.learning.post.score;
  if (db.learning.pre) return db.learning.pre.score;
  return null;
}

const preTaken = !!db.learning.pre;
const postTaken = !!db.learning.post;
let onboardingSkipped = false;
let profileEditing = false;

function markRead(lessonId) {
  if (!db.learning.lessons) db.learning.lessons = {};
  const lesson = db.learning.lessons[lessonId] || {};
  lesson.readAt = today;
  db.learning.lessons[lessonId] = lesson;
  commit();
  announce('Materi ditandai selesai dibaca');
  render();
}

function renderQuizForm(kind) {
  const isPre = kind === 'pre';
  const taken = isPre ? db.learning.pre : db.learning.post;
  if (taken) {
    renderQuizResult(kind, taken);
    return;
  }

  clear(root);
  root.appendChild(el('h1', null, isPre ? 'Pre-test' : 'Post-test'));
  root.appendChild(
    el(
      'p',
      null,
      isPre
        ? 'Jawab semua soal. Skor akan ditampilkan setelah selesai (tanpa kunci jawaban).'
        : 'Jawab semua soal. Setelah selesai, skor pre, post, selisih, dan kunci jawaban akan ditampilkan.'
    )
  );

  const form = el('form', 'study-quiz');
  const err = el('p', 'entry-error', 'Semua soal wajib dijawab sebelum submit.');
  err.hidden = true;

  /* Soal dan pilihan diacak tiap kali dibuka, supaya kenaikan skor post-test
     tidak datang dari hafal posisi. Nilai input tetap indeks pilihan asli. */
  shuffled(QUESTIONS).forEach((q) => {
    const field = el('div', 'study-question');
    field.appendChild(el('p', null, q.text));
    shuffled(q.options.map((opt, i) => ({ opt, i }))).forEach(({ opt, i }) => {
      const label = el('label', 'study-option');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `q-${q.id}`;
      input.value = String(i);
      label.appendChild(input);
      label.appendChild(el('span', null, opt));
      field.appendChild(label);
    });
    form.appendChild(field);
  });

  form.appendChild(err);

  const submit = el('button', 'btn primary', `Kirim ${isPre ? 'pre-test' : 'post-test'}`);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const answers = {};
    let allAnswered = true;
    QUESTIONS.forEach((q) => {
      const checked = form.querySelector(`input[name="q-${q.id}"]:checked`);
      if (!checked) {
        allAnswered = false;
      } else {
        answers[q.id] = Number(checked.value);
      }
    });
    if (!allAnswered) {
      err.hidden = false;
      announce('Semua soal wajib dijawab');
      return;
    }

    const result = computeScore(answers, QUESTIONS);
    if (isPre) {
      db.learning.pre = {
        score: result.score,
        correct: result.correct,
        total: result.total,
        answers,
        takenAt: today
      };
    } else {
      db.learning.post = {
        score: result.score,
        correct: result.correct,
        total: result.total,
        answers,
        takenAt: today
      };
    }
    commit();
    announce(isPre ? 'Pre-test selesai' : 'Post-test selesai');
    renderQuizResult(kind, result);
  });

  form.appendChild(submit);
  root.appendChild(form);
}

function renderQuizResult(kind, result) {
  const isPre = kind === 'pre';
  clear(root);
  root.appendChild(el('h1', null, `Hasil ${isPre ? 'pre-test' : 'post-test'}`));
  root.appendChild(el('p', null, `Skor Anda: ${result.score} (${result.correct}/${result.total})`));
  root.appendChild(el('p', null, `Level: ${literacyLevel(result.score)}`));
  if (!isPre) {
    const pre = db.learning.pre;
    const preScore = pre ? pre.score : null;
    const diff = pre !== null ? result.score - preScore : null;
    const cmp = el('div', 'study-compare');
    cmp.appendChild(el('p', null, `Skor pre-test: ${preScore ?? '—'}`));
    cmp.appendChild(el('p', null, `Skor post-test: ${result.score}`));
    if (diff !== null) {
      const sign = diff >= 0 ? '+' : '';
      cmp.appendChild(el('p', null, `Selisih: ${sign}${diff} poin`));
    }
    root.appendChild(cmp);
    root.appendChild(el('h2', null, 'Kunci jawaban'));
    const answers = db.learning.post ? db.learning.post.answers : null;
    const review = reviewAnswers(answers, QUESTIONS, LESSONS);
    QUESTIONS.forEach((q, idx) => {
      const r = review[idx];
      const card = el('div', 'study-answer-card' + (r.correct ? ' is-right' : ' is-wrong'));
      card.appendChild(el('p', 'study-answer-text', q.text));
      if (r.chosen !== null) {
        const mine = el('p', 'study-answer-mine');
        mine.appendChild(el('b', null, 'Jawaban Anda: '));
        mine.appendChild(el('span', null, q.options[r.chosen]));
        mine.appendChild(el('span', 'study-answer-mark', r.correct ? ' · Benar' : ' · Salah'));
        card.appendChild(mine);
      }
      const right = el('p', 'study-answer-right');
      right.appendChild(el('b', null, 'Jawaban benar: '));
      right.appendChild(el('span', null, q.options[q.answer]));
      card.appendChild(right);
      /* Jawaban salah diarahkan ke materi bertopik sama untuk dibaca ulang. */
      if (!r.correct) {
        r.lessons.forEach((l) => {
          const link = el('a', 'study-answer-lesson', `Baca ulang: ${l.title}`);
          link.href = href('belajar.html', { id: l.id });
          card.appendChild(link);
        });
      }
      root.appendChild(card);
    });
  } else {
    root.appendChild(el('p', 'study-note', 'Kunci jawaban tidak ditampilkan setelah pre-test.'));
  }
  const btn = el('button', 'btn primary', 'Kembali ke daftar');
  btn.addEventListener('click', () => {
    window.location.href = 'belajar.html';
  });
  root.appendChild(btn);
}

function renderQuests() {
  const section = el('section', 'study-quests');
  section.appendChild(el('h2', null, 'Misi mingguan'));
  section.appendChild(
    el(
      'p',
      'study-quests-note',
      'Periode Senin–Minggu. Maksimal 2 klaim ber-XP per minggu; klaim berikutnya tetap selesai tanpa XP.'
    )
  );

  const list = el('div', 'study-quest-list');
  const statuses = questStatus(db, today);

  statuses.forEach((q) => {
    const card = el('div', q.claimed ? 'study-quest-card is-done' : 'study-quest-card');
    const info = el('div', 'study-quest-info');
    info.appendChild(el('h3', null, q.title));
    info.appendChild(el('p', 'study-quest-rule', q.rule));

    let statusText = 'Belum memenuhi';
    if (q.claimed) statusText = 'Selesai';
    else if (q.canClaim) statusText = 'Siap diklaim';
    info.appendChild(el('span', 'study-quest-status', statusText));
    card.appendChild(info);

    const actions = el('div', 'study-quest-actions');
    if (!q.claimed) {
      actions.appendChild(el('span', 'study-quest-xp', q.xp > 0 ? `+${q.xp} XP` : 'Tanpa XP'));
      /* Tombol hanya muncul kalau bisa diklaim; status di kiri sudah
         menjelaskan misi yang belum memenuhi syarat. */
      if (q.canClaim) {
        const btn = el('button', 'btn primary', 'Klaim');
        btn.addEventListener('click', () => onClaimQuest(q.id));
        actions.appendChild(btn);
      }
    }
    card.appendChild(actions);
    list.appendChild(card);
  });

  section.appendChild(list);
  root.appendChild(section);
}

function onClaimQuest(id) {
  const result = claimQuest(db, id, today);
  if (!result.ok) {
    announce(result.reason === 'claimed' ? 'Misi sudah diklaim' : 'Syarat misi belum terpenuhi');
    return;
  }
  commit();
  renderStats();
  announce(result.xp > 0 ? `Misi selesai, +${result.xp} XP` : 'Misi selesai tanpa XP');
  renderList();
}

function optionLabel(options, value) {
  const found = options.find((o) => o[0] === value);
  return found ? found[1] : value;
}

function profileForm({ title, note, submitText, cancelText, current, onSave, onCancel }) {
  const section = el('section', 'study-profile');
  section.appendChild(el('h2', null, title));
  section.appendChild(el('p', 'study-profile-note', note));

  const form = el('form', 'profile-form');
  const err = el('p', 'profile-error', 'Pilih kedua jawaban terlebih dahulu.');
  err.hidden = true;

  function addQuestion(label, name, options, selected) {
    const wrap = el('div', 'profile-question');
    wrap.appendChild(el('p', 'profile-question-label', label));
    options.forEach(([value, text]) => {
      const option = el('label', 'study-option profile-option');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.value = value;
      if (selected === value) input.checked = true;
      option.appendChild(input);
      option.appendChild(el('span', null, text));
      wrap.appendChild(option);
    });
    form.appendChild(wrap);
  }

  addQuestion('Sumber uang', 'profile-source', PROFILE_SOURCES, current && current.source);
  addQuestion('Tempat tinggal', 'profile-housing', PROFILE_HOUSINGS, current && current.housing);
  form.appendChild(err);

  const actions = el('div', 'profile-actions');
  const submit = el('button', 'btn primary', submitText);
  submit.type = 'submit';
  actions.appendChild(submit);
  if (cancelText && onCancel) {
    const cancel = el('button', 'btn quiet', cancelText);
    cancel.type = 'button';
    cancel.addEventListener('click', onCancel);
    actions.appendChild(cancel);
  }
  form.appendChild(actions);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const source = form.querySelector('input[name="profile-source"]:checked');
    const housing = form.querySelector('input[name="profile-housing"]:checked');
    if (!source || !housing) {
      err.hidden = false;
      announce('Pilih kedua jawaban profil');
      return;
    }
    const profile = normalizeProfile({ source: source.value, housing: housing.value });
    if (!profile) {
      err.hidden = false;
      return;
    }
    db.profile = profile;
    commit();
    onSave();
  });

  section.appendChild(form);
  return section;
}

function renderProfileSection() {
  const profile = normalizeProfile(db.profile);

  if (!preTaken && !profile && !onboardingSkipped) {
    root.appendChild(
      profileForm({
        title: 'Profil mahasiswa',
        note: 'Dua pertanyaan singkat untuk mengurutkan materi yang relevan. Profil tidak mengubah skor, trigger, atau budget, dan boleh dilewati.',
        submitText: 'Simpan profil',
        cancelText: 'Lewati',
        current: null,
        onSave() {
          profileEditing = false;
          announce('Profil disimpan');
          renderList();
        },
        onCancel() {
          onboardingSkipped = true;
          announce('Profil dilewati');
          renderList();
        }
      })
    );
    return;
  }

  if (profileEditing) {
    root.appendChild(
      profileForm({
        title: 'Ubah profil',
        note: 'Profil hanya mengubah urutan daftar materi. Tidak mengubah skor, trigger, atau budget.',
        submitText: 'Simpan profil',
        cancelText: 'Batal',
        current: profile,
        onSave() {
          profileEditing = false;
          announce('Profil disimpan');
          renderList();
        },
        onCancel() {
          profileEditing = false;
          renderList();
        }
      })
    );
    return;
  }

  const box = el('section', 'study-profile study-profile-summary');
  box.appendChild(el('h2', null, 'Profil mahasiswa'));
  if (profile) {
    const source = optionLabel(PROFILE_SOURCES, profile.source);
    const housing = optionLabel(PROFILE_HOUSINGS, profile.housing);
    box.appendChild(
      el('p', 'study-profile-note', `Sumber uang: ${source} · Tempat tinggal: ${housing}`)
    );
    const edit = el('button', 'btn', 'Ubah profil');
    edit.type = 'button';
    edit.addEventListener('click', () => {
      profileEditing = true;
      renderList();
    });
    box.appendChild(edit);
  } else {
    box.appendChild(
      el(
        'p',
        'study-profile-note',
        'Belum diisi. Isi profil untuk mengurutkan materi yang relevan.'
      )
    );
    const fill = el('button', 'btn', 'Isi profil');
    fill.type = 'button';
    fill.addEventListener('click', () => {
      profileEditing = true;
      renderList();
    });
    box.appendChild(fill);
  }
  root.appendChild(box);
}

function renderList() {
  clear(root);
  const readCount = currentReadCount();
  const score = currentLiteracyScore();

  const header = el('div', 'study-header');
  header.appendChild(el('h1', null, 'Literasi keuangan'));

  const scoreBox = el('div', 'study-score');
  if (score !== null) {
    scoreBox.appendChild(el('span', 'study-score-label', 'Skor literasi'));
    scoreBox.appendChild(el('b', 'study-score-value', String(score)));
    scoreBox.appendChild(el('span', 'study-score-level', `(${literacyLevel(score)})`));
  } else {
    scoreBox.appendChild(el('span', 'study-score-label', 'Belum ada pre-test'));
  }
  header.appendChild(scoreBox);

  const prog = el('div', 'study-progress');
  prog.appendChild(el('span', null, `Progres: ${readCount}/${LESSONS.length} materi dibaca`));
  header.appendChild(prog);
  root.appendChild(header);

  renderProfileSection();

  const preInvite = !preTaken;

  if (preInvite) {
    const invite = el('section', 'study-invite');
    invite.appendChild(el('h2', null, 'Mulai dengan pre-test'));
    invite.appendChild(
      el(
        'p',
        null,
        'Sebelum membaca materi, kerjakan dulu pre-test agar skor awal Anda tidak terkontaminasi.'
      )
    );
    const btn = el('button', 'btn primary', 'Mulai pre-test');
    btn.addEventListener('click', () => {
      window.location.href = href('belajar.html', { quiz: 'pre' });
    });
    invite.appendChild(btn);
    root.appendChild(invite);

    root.appendChild(el('p', 'study-locked', 'Materi terkunci hingga pre-test selesai.'));
  }

  const list = el('div', 'study-list');
  list.appendChild(el('h2', null, preInvite ? 'Materi (terkunci)' : 'Materi'));

  orderLessons(LESSONS, db.profile).forEach((lesson) => {
    const card = el('div', 'study-card');
    const info = el('div', 'study-card-info');
    info.appendChild(el('h3', null, lesson.title));
    if (lesson.placeholder) {
      info.appendChild(el('span', 'study-placeholder', 'Contoh, belum divalidasi'));
    }
    card.appendChild(info);

    /* Terkunci: judul saja. Judul daftar dan catatan di atasnya sudah
       menjelaskan kenapa, jadi tidak perlu tombol mati di tiap kartu. */
    if (preInvite) {
      list.appendChild(card);
      return;
    }

    const readAt = lessonsMap[lesson.id]?.readAt;
    info.appendChild(el('span', 'study-status', readAt ? 'Dibaca' : 'Belum dibaca'));

    /* "Selesai baca" hanya ada di halaman baca, supaya syarat post-test
       (jumlah materi dibaca) tidak bisa dipenuhi tanpa membuka materinya. */
    const actions = el('div', 'study-card-actions');
    const readBtn = el('a', 'btn', 'Baca');
    readBtn.href = href('belajar.html', { id: lesson.id });
    actions.appendChild(readBtn);

    card.appendChild(actions);
    list.appendChild(card);
  });

  root.appendChild(list);

  renderQuests();

  /* Pintu masuk post-test: hanya setelah pre-test, dengan syarat F4. */
  if (preTaken) {
    const post = el('section', 'study-post');
    post.appendChild(el('h2', null, 'Post-test'));

    if (postTaken) {
      post.appendChild(el('p', null, 'Post-test sudah dikerjakan.'));
      const link = el('a', 'btn', 'Lihat hasil post-test');
      link.href = href('belajar.html', { quiz: 'post' });
      post.appendChild(link);
    } else {
      const syarat = postTestSyarat(db, today);
      if (syarat.allowed) {
        const link = el('a', 'btn primary', 'Mulai post-test');
        link.href = href('belajar.html', { quiz: 'post' });
        post.appendChild(link);
      } else {
        post.appendChild(el('p', null, 'Post-test terbuka setelah syarat ini terpenuhi:'));
        const ul = el('ul', 'study-requirements');
        syarat.missing.forEach((m) => {
          ul.appendChild(el('li', null, m));
        });
        post.appendChild(ul);
      }
    }

    root.appendChild(post);
  }
}

function parseNumberInput(value) {
  const raw = String(value || '')
    .trim()
    .replace(',', '.');
  return raw === '' ? NaN : Number(raw);
}

function simField(labelText, input) {
  const label = el('label', 'sim-field');
  label.setAttribute('for', input.id);
  label.appendChild(el('span', null, labelText));
  label.appendChild(input);
  return label;
}

function renderSimResult(host, result) {
  clear(host);
  if (!result.ok) {
    const box = el('div', 'sim-error');
    box.setAttribute('role', 'alert');
    result.errors.forEach((msg) => box.appendChild(el('p', null, msg)));
    host.appendChild(box);
    announce('Input simulasi belum valid');
    return;
  }

  const box = el('div', 'sim-result');
  box.appendChild(el('h2', null, 'Hasil simulasi'));
  const grid = el('div', 'sim-result-grid');

  function stat(label, value) {
    const cell = el('div', 'sim-stat');
    cell.appendChild(el('span', null, label));
    cell.appendChild(el('b', null, value));
    grid.appendChild(cell);
  }

  stat('Cicilan per bulan', 'Rp ' + fmt(result.monthly));
  stat('Total bayar', 'Rp ' + fmt(result.total));
  stat('Selisih dari harga tunai', 'Rp ' + fmt(result.cashDiff));
  if (result.budgetPct !== null) {
    stat('Cicilan terhadap budget bulan ini', result.budgetPct + '%');
  }

  box.appendChild(grid);
  host.appendChild(box);
  announce('Simulasi cicilan dihitung');
}

function renderSimulator() {
  clear(root);
  root.appendChild(el('h1', null, 'Simulator cicilan paylater'));
  root.appendChild(
    el(
      'p',
      'study-note',
      'Perhitungan memakai bunga flat: total = harga + harga × bunga flat per bulan × tenor + biaya admin. Syarat dan biaya penyedia asli bisa berbeda.'
    )
  );

  const form = el('form', 'sim-form');
  const grid = el('div', 'sim-grid');

  const price = document.createElement('input');
  price.type = 'text';
  price.id = 'sim-price';
  price.name = 'price';
  price.inputMode = 'numeric';
  price.autocomplete = 'off';
  price.placeholder = '0';
  price.addEventListener('input', () => formatAmountInput(price));

  const tenor = document.createElement('input');
  tenor.type = 'number';
  tenor.id = 'sim-tenor';
  tenor.name = 'tenor';
  tenor.min = String(SIMULATOR_TENOR_MIN);
  tenor.max = String(SIMULATOR_TENOR_MAX);
  tenor.step = '1';
  tenor.placeholder = `${SIMULATOR_TENOR_MIN}–${SIMULATOR_TENOR_MAX}`;

  const rate = document.createElement('input');
  rate.type = 'text';
  rate.id = 'sim-rate';
  rate.name = 'monthlyRate';
  rate.inputMode = 'decimal';
  rate.autocomplete = 'off';
  rate.placeholder = '';

  const admin = document.createElement('input');
  admin.type = 'text';
  admin.id = 'sim-admin';
  admin.name = 'admin';
  admin.inputMode = 'numeric';
  admin.autocomplete = 'off';
  admin.placeholder = '0';
  admin.addEventListener('input', () => formatAmountInput(admin));

  grid.appendChild(simField('Harga (Rp)', price));
  grid.appendChild(simField(`Tenor (bulan, ${SIMULATOR_TENOR_MIN}–${SIMULATOR_TENOR_MAX})`, tenor));
  grid.appendChild(simField('Bunga flat per bulan (%)', rate));
  grid.appendChild(simField('Biaya admin (sekali, Rp)', admin));
  form.appendChild(grid);

  form.appendChild(el('p', 'sim-hint', 'Bunga diisi sendiri; tidak ada angka default.'));

  const submit = el('button', 'btn primary', 'Hitung cicilan');
  submit.type = 'submit';
  form.appendChild(submit);

  const resultHost = el('div', 'sim-result-host');
  resultHost.setAttribute('aria-live', 'polite');
  form.appendChild(resultHost);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const result = simulateInstallment({
      price: toAmount(price.value),
      tenor: parseNumberInput(tenor.value),
      monthlyRate: parseNumberInput(rate.value),
      admin: admin.value.trim() === '' ? 0 : toAmount(admin.value),
      budget: budgetFor(db, monthKey(today))
    });
    renderSimResult(resultHost, result);
  });

  root.appendChild(form);

  const back = el('a', 'btn sim-back', 'Kembali ke daftar');
  back.href = 'belajar.html';
  root.appendChild(back);
}

function renderRead(lesson) {
  const readAt = lessonsMap[lesson.id]?.readAt;

  if (!preTaken) {
    const locked = el('section', 'study-invite');
    locked.appendChild(el('h2', null, 'Materi terkunci'));
    locked.appendChild(el('p', null, 'Kerjakan dulu pre-test sebelum membaca materi.'));
    const btn = el('button', 'btn primary', 'Mulai pre-test');
    btn.addEventListener('click', () => {
      window.location.href = href('belajar.html', { quiz: 'pre' });
    });
    locked.appendChild(btn);
    root.appendChild(locked);
    return;
  }

  root.appendChild(el('h1', null, lesson.title));
  if (lesson.placeholder) {
    root.appendChild(el('span', 'study-placeholder', 'Contoh, belum divalidasi'));
  }

  lesson.body.forEach((p) => {
    root.appendChild(el('p', null, p));
  });

  /* Kutipan lengkap dari artikel di materi/, dilipat supaya tidak menyela bacaan. */
  if (lesson.source && lesson.source.length) {
    const sources = el('details', 'study-sources');
    sources.appendChild(el('summary', null, `Sumber (${lesson.source.length})`));
    const list = el('ol');
    lesson.source.forEach((s) => list.appendChild(el('li', null, s)));
    sources.appendChild(list);
    root.appendChild(sources);
  }

  if (lesson.id === 'paylater') {
    const simLink = el('a', 'btn study-tool-link', 'Buka simulator cicilan paylater');
    simLink.href = href('belajar.html', { tool: 'cicilan' });
    root.appendChild(simLink);
  }

  if (!readAt) {
    const done = el('button', 'btn primary', 'Selesai baca');
    done.addEventListener('click', () => markRead(lesson.id));
    root.appendChild(done);
  } else {
    root.appendChild(el('span', 'study-status', 'Anda telah membaca materi ini.'));
  }
}

function renderPost() {
  if (postTaken) {
    renderQuizResult('post', db.learning.post);
    return;
  }

  const syarat = postTestSyarat(db, today);

  if (!syarat.allowed) {
    clear(root);
    root.appendChild(el('h1', null, 'Post-test'));
    root.appendChild(el('p', null, 'Post-test belum dapat diakses.'));
    const ul = el('ul');
    syarat.missing.forEach((m) => {
      ul.appendChild(el('li', null, m));
    });
    root.appendChild(ul);
    const btn = el('button', 'btn', 'Kembali ke daftar');
    btn.addEventListener('click', () => {
      window.location.href = 'belajar.html';
    });
    root.appendChild(btn);
    return;
  }

  renderQuizForm('post');
}

function render() {
  clear(root);
  const id = query('id');
  const quiz = query('quiz');
  const tool = query('tool');

  if (tool === 'cicilan') {
    renderSimulator();
    return;
  }

  if (id) {
    const lesson = LESSONS.find((l) => l.id === id);
    if (!lesson) {
      renderList();
      return;
    }
    renderRead(lesson);
    return;
  }

  if (quiz === 'pre') {
    renderQuizForm('pre');
    return;
  }

  if (quiz === 'post') {
    renderPost();
    return;
  }

  renderList();
}

render();
