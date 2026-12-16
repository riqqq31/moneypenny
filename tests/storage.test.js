import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fresh, normalize } from '../src/js/core/storage.js';

function validBackup() {
  return {
    version: 1,
    settings: { startDate: '2026-01-01', budgets: { '2026-11': 3100000, bad: 100 } },
    transactions: [
      {
        id: 'a',
        amount: 25000,
        category: 'food',
        note: 'warung',
        date: '2026-11-01',
        regretTag: 'worth',
        createdAt: 1
      }
    ],
    game: { xp: 120, streak: 2, longestStreak: 3, lastProcessedMonth: '2026-10' }
  };
}

test('fresh starts at level 1 with the loop at last month', () => {
  const db = fresh();
  assert.equal(db.version, 1);
  assert.equal(db.game.xp, 0);
  assert.equal(db.transactions.length, 0);
  assert.match(db.settings.startDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(db.game.lastProcessedMonth, /^\d{4}-\d{2}$/);
});

test('normalize keeps a valid backup intact', () => {
  const db = normalize(validBackup());
  assert.equal(db.settings.startDate, '2026-01-01');
  assert.deepEqual(Object.keys(db.settings.budgets), ['2026-11']);
  assert.equal(db.transactions.length, 1);
  assert.equal(db.transactions[0].note, 'warung');
  assert.equal(db.game.xp, 120);
});

test('normalize rejects junk and falls back to a fresh ledger', () => {
  assert.equal(normalize(null).transactions.length, 0);
  assert.equal(normalize('nope').transactions.length, 0);
  assert.equal(normalize(42).settings.startDate, fresh().settings.startDate);
});

test('normalize repairs an invalid transaction instead of dropping the file', () => {
  const raw = validBackup();
  raw.transactions.push(
    { amount: 0, date: '2026-11-02', category: 'food' },
    { amount: '5000', date: '02-11-2026', category: 'food' },
    { amount: '7500', date: '2026-11-03', category: 'unknown', note: 'x'.repeat(200) }
  );

  const db = normalize(raw);
  assert.equal(db.transactions.length, 2);
  assert.equal(db.transactions[1].category, 'other');
  assert.equal(db.transactions[1].note.length, 80);
  assert.equal(db.transactions[1].regretTag, null);
  assert.ok(db.transactions[1].id);
});

test('normalize tolerates a legacy backup with day-based game fields', () => {
  const raw = validBackup();
  delete raw.game.lastProcessedMonth;
  raw.game.lastProcessedDay = '2026-10-30';

  const db = normalize(raw);
  assert.match(db.game.lastProcessedMonth, /^\d{4}-\d{2}$/);
  assert.equal(db.game.xp, 120);
});

test('normalize clamps negative game counters', () => {
  const raw = validBackup();
  raw.game = { xp: -50, streak: -1, longestStreak: 'x', lastProcessedMonth: '2026-10' };

  const db = normalize(raw);
  assert.equal(db.game.xp, 0);
  assert.equal(db.game.streak, 0);
  assert.equal(db.game.longestStreak, 0);
});

test('normalize menambahkan learning default pada backup lama tanpa learning', () => {
  const raw = validBackup();
  const db = normalize(raw);
  assert.deepEqual(db.learning, {
    pre: null,
    post: null,
    lessons: {},
    lastShownDate: null,
    preInviteDismissedAt: null
  });
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
});

test('normalize reset hanya bagian learning yang rusak, data lain utuh', () => {
  const raw = validBackup();
  raw.learning = 'bukan-objek';
  const db = normalize(raw);
  assert.deepEqual(db.learning, {
    pre: null,
    post: null,
    lessons: {},
    lastShownDate: null,
    preInviteDismissedAt: null
  });
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
  assert.equal(db.settings.startDate, '2026-01-01');
});

test('normalize mempertahankan id materi yang tidak dikenal di lessons', () => {
  const raw = validBackup();
  raw.learning = {
    pre: { score: 40, correct: 4, total: 10, answers: {}, takenAt: '2026-12-14' },
    post: null,
    lessons: {
      'materi-tidak-dikenal': { shownAt: '2026-12-15' },
      'dana-darurat': { readAt: '2026-12-16' }
    },
    lastShownDate: '2026-12-15',
    preInviteDismissedAt: null
  };
  const db = normalize(raw);
  assert.ok(db.learning.lessons['materi-tidak-dikenal']);
  assert.equal(db.learning.lessons['dana-darurat'].readAt, '2026-12-16');
  assert.equal(db.learning.pre.score, 40);
});

test('round-trip export/import mempertahankan learning', () => {
  const db = normalize(validBackup());
  db.learning.pre = {
    score: 70,
    correct: 7,
    total: 10,
    answers: { q01: 0 },
    takenAt: '2026-12-14'
  };
  const exported = JSON.stringify(db);
  const imported = normalize(JSON.parse(exported));
  assert.equal(imported.learning.pre.score, 70);
  assert.equal(imported.learning.pre.correct, 7);
  assert.equal(imported.transactions.length, 1);
});

test('fresh memiliki notif dan quests default', () => {
  const db = fresh();
  assert.deepEqual(db.notif.enabled, {
    hp: true,
    jatah: true,
    streak: true,
    'akhir-bulan': true,
    review: true,
    quest: true,
    harian: true
  });
  assert.deepEqual(db.notif.hpThresholds, [50, 20, 0]);
  assert.equal(db.notif.reminderTime, '20:00');
  assert.deepEqual(db.notif.shown, {});
  assert.equal(db.notif.last, null);
  assert.deepEqual(db.quests, { claims: [] });
});

test('normalize mempertahankan notif dan quests yang valid', () => {
  const raw = validBackup();
  raw.notif = {
    enabled: {
      hp: false,
      jatah: true,
      streak: true,
      'akhir-bulan': true,
      review: true,
      quest: true,
      harian: true
    },
    hpThresholds: [30, 10, 0],
    reminderTime: '19:00',
    shown: { 'hp:20': '2026-12-18' },
    last: { date: '2026-12-20', id: 'hp', dismissed: false }
  };
  raw.quests = { claims: [{ id: 'no-spend', week: '2026-12-14', xp: 5 }] };

  const db = normalize(raw);
  assert.equal(db.notif.enabled.hp, false);
  assert.deepEqual(db.notif.hpThresholds, [30, 10, 0]);
  assert.equal(db.notif.reminderTime, '19:00');
  assert.deepEqual(db.notif.shown, { 'hp:20': '2026-12-18' });
  assert.deepEqual(db.notif.last, { date: '2026-12-20', id: 'hp', dismissed: false });
  assert.deepEqual(db.quests.claims, [{ id: 'no-spend', week: '2026-12-14', xp: 5 }]);
});

test('normalize menambahkan notif dan quests default pada backup lama tanpa keduanya', () => {
  const raw = validBackup();
  const db = normalize(raw);
  assert.deepEqual(db.notif.enabled, {
    hp: true,
    jatah: true,
    streak: true,
    'akhir-bulan': true,
    review: true,
    quest: true,
    harian: true
  });
  assert.deepEqual(db.notif.hpThresholds, [50, 20, 0]);
  assert.equal(db.notif.reminderTime, '20:00');
  assert.deepEqual(db.notif.shown, {});
  assert.equal(db.notif.last, null);
  assert.deepEqual(db.quests, { claims: [] });
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
});

test('normalize reset hanya notif yang rusak, data lain utuh', () => {
  const raw = validBackup();
  raw.notif = 'bukan-objek';
  const db = normalize(raw);
  assert.deepEqual(db.notif, {
    enabled: {
      hp: true,
      jatah: true,
      streak: true,
      'akhir-bulan': true,
      review: true,
      quest: true,
      harian: true
    },
    hpThresholds: [50, 20, 0],
    reminderTime: '20:00',
    shown: {},
    last: null
  });
  assert.deepEqual(db.quests, { claims: [] });
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
  assert.equal(db.settings.startDate, '2026-01-01');
  assert.deepEqual(db.learning, {
    pre: null,
    post: null,
    lessons: {},
    lastShownDate: null,
    preInviteDismissedAt: null
  });
});

test('normalize reset hanya quests yang rusak, data lain utuh', () => {
  const raw = validBackup();
  raw.quests = 42;
  const db = normalize(raw);
  assert.deepEqual(db.quests, { claims: [] });
  assert.deepEqual(db.notif.enabled, {
    hp: true,
    jatah: true,
    streak: true,
    'akhir-bulan': true,
    review: true,
    quest: true,
    harian: true
  });
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
});

test('normalize reset bagian notif yang rusak dari dalam objek', () => {
  const raw = validBackup();
  raw.notif = {
    enabled: 'rusak',
    hpThresholds: [50, 20, 0],
    reminderTime: '20:00',
    shown: {},
    last: null
  };
  const db = normalize(raw);
  assert.deepEqual(db.notif.enabled, {
    hp: true,
    jatah: true,
    streak: true,
    'akhir-bulan': true,
    review: true,
    quest: true,
    harian: true
  });
  assert.deepEqual(db.notif.hpThresholds, [50, 20, 0]);
  assert.equal(db.notif.reminderTime, '20:00');
});

test('fresh memiliki profile default null', () => {
  const db = fresh();
  assert.equal(db.profile, null);
});

test('normalize menambahkan profile null pada backup lama', () => {
  const raw = validBackup();
  const db = normalize(raw);
  assert.equal(db.profile, null);
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
  assert.equal(db.learning.pre, null);
  assert.deepEqual(db.quests, { claims: [] });
});

test('normalize mempertahankan profile valid', () => {
  const raw = validBackup();
  raw.profile = { source: 'kiriman', housing: 'kos' };
  const db = normalize(raw);
  assert.deepEqual(db.profile, { source: 'kiriman', housing: 'kos' });
  assert.equal(db.transactions.length, 1);
  assert.equal(db.game.xp, 120);
});

test('normalize reset hanya profile yang rusak, data lain utuh', () => {
  for (const broken of [
    'rusak',
    42,
    [],
    { source: 'kiriman' },
    { source: 'tidak-ada', housing: 'kos' },
    { source: 'kiriman', housing: 'tenda' }
  ]) {
    const raw = validBackup();
    raw.profile = broken;
    raw.learning = {
      pre: { score: 40, correct: 4, total: 10, answers: {}, takenAt: '2026-12-14' },
      post: null,
      lessons: {},
      lastShownDate: null,
      preInviteDismissedAt: null
    };
    raw.notif = {
      enabled: {
        hp: false,
        jatah: true,
        streak: true,
        'akhir-bulan': true,
        review: true,
        quest: true,
        harian: true
      },
      hpThresholds: [50, 20, 0],
      reminderTime: '20:00',
      shown: {},
      last: null
    };
    const db = normalize(raw);
    assert.equal(db.profile, null, `profile ${JSON.stringify(broken)}`);
    assert.equal(db.transactions.length, 1);
    assert.equal(db.game.xp, 120);
    assert.equal(db.learning.pre.score, 40);
    assert.equal(db.notif.enabled.hp, false);
  }
});

test('round-trip export/import mempertahankan profile', () => {
  const db = normalize(validBackup());
  db.profile = { source: 'beasiswa', housing: 'rumah' };
  const imported = normalize(JSON.parse(JSON.stringify(db)));
  assert.deepEqual(imported.profile, { source: 'beasiswa', housing: 'rumah' });
  assert.equal(imported.transactions.length, 1);
});

test('round-trip export/import mempertahankan notif dan quests', () => {
  const db = normalize(validBackup());
  db.notif.enabled.hp = false;
  db.notif.reminderTime = '19:00';
  db.quests.claims.push({ id: 'sisihkan-10', week: '2026-12-14', xp: 5 });
  const exported = JSON.stringify(db);
  const imported = normalize(JSON.parse(exported));
  assert.equal(imported.notif.enabled.hp, false);
  assert.equal(imported.notif.reminderTime, '19:00');
  assert.deepEqual(imported.quests.claims, [{ id: 'sisihkan-10', week: '2026-12-14', xp: 5 }]);
  assert.equal(imported.transactions.length, 1);
});
