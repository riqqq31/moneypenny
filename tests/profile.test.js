import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PROFILE_HOUSINGS,
  PROFILE_SOURCES,
  normalizeProfile,
  orderLessons
} from '../src/js/core/profile.js';

const LESSONS = [
  { id: 'dana-darurat' },
  { id: 'impulsive-buying' },
  { id: 'budgeting-kiriman' },
  { id: 'kos-kuota' },
  { id: 'paylater' }
];

function ids(list) {
  return list.map((l) => l.id);
}

test('normalizeProfile menerima kombinasi valid dan membuang properti lain', () => {
  assert.deepEqual(normalizeProfile({ source: 'kiriman', housing: 'kos', extra: 1 }), {
    source: 'kiriman',
    housing: 'kos'
  });
  assert.deepEqual(normalizeProfile({ source: 'beasiswa', housing: 'rumah' }), {
    source: 'beasiswa',
    housing: 'rumah'
  });
  for (const [value] of PROFILE_SOURCES) {
    assert.ok(normalizeProfile({ source: value, housing: 'kos' }));
  }
  for (const [value] of PROFILE_HOUSINGS) {
    assert.ok(normalizeProfile({ source: 'kerja', housing: value }));
  }
});

test('normalizeProfile menolak null, array, dan nilai tidak dikenal', () => {
  assert.equal(normalizeProfile(null), null);
  assert.equal(normalizeProfile(undefined), null);
  assert.equal(normalizeProfile('kos'), null);
  assert.equal(normalizeProfile([]), null);
  assert.equal(normalizeProfile({ source: 'kiriman' }), null);
  assert.equal(normalizeProfile({ housing: 'kos' }), null);
  assert.equal(normalizeProfile({ source: 'lain', housing: 'kos' }), null);
  assert.equal(normalizeProfile({ source: 'kiriman', housing: 'apartemen' }), null);
});

test('orderLessons: housing kos → kos-kuota paling atas', () => {
  const result = orderLessons(LESSONS, { source: 'kerja', housing: 'kos' });
  assert.deepEqual(ids(result), [
    'kos-kuota',
    'dana-darurat',
    'impulsive-buying',
    'budgeting-kiriman',
    'paylater'
  ]);
});

test('orderLessons: sumber kiriman/beasiswa → budgeting-kiriman berikutnya', () => {
  const kiriman = orderLessons(LESSONS, { source: 'kiriman', housing: 'rumah' });
  assert.deepEqual(ids(kiriman), [
    'budgeting-kiriman',
    'dana-darurat',
    'impulsive-buying',
    'kos-kuota',
    'paylater'
  ]);

  const beasiswa = orderLessons(LESSONS, { source: 'beasiswa', housing: 'rumah' });
  assert.equal(beasiswa[0].id, 'budgeting-kiriman');
});

test('orderLessons: kos + kiriman/beasiswa → kos-kuota lalu budgeting-kiriman', () => {
  const result = orderLessons(LESSONS, { source: 'kiriman', housing: 'kos' });
  assert.deepEqual(ids(result), [
    'kos-kuota',
    'budgeting-kiriman',
    'dana-darurat',
    'impulsive-buying',
    'paylater'
  ]);
});

test('orderLessons: sumber kerja/campuran + rumah mempertahankan urutan asli', () => {
  for (const profile of [
    { source: 'kerja', housing: 'rumah' },
    { source: 'campuran', housing: 'rumah' },
    null
  ]) {
    assert.deepEqual(ids(orderLessons(LESSONS, profile)), ids(LESSONS));
  }
});

test('orderLessons tidak memutasi masukan dan aman kalau materi target tidak ada', () => {
  const original = ids(LESSONS);
  const result = orderLessons(LESSONS, { source: 'kiriman', housing: 'kos' });
  assert.deepEqual(ids(LESSONS), original);
  assert.notEqual(result, LESSONS);

  const withoutTargets = [{ id: 'paylater' }, { id: 'dana-darurat' }];
  assert.deepEqual(ids(orderLessons(withoutTargets, { source: 'kiriman', housing: 'kos' })), [
    'paylater',
    'dana-darurat'
  ]);
});
