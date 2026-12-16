import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LESSONS } from '../src/js/content/lessons.js';
import { QUESTIONS } from '../src/js/content/quiz.js';

const TRIGGER_LESSON_IDS = [
  'dana-darurat',
  'impulsive-buying',
  'budgeting-kiriman',
  'kos-kuota',
  'paylater',
  'pinjol-ilegal',
  'investasi-bodong'
];

test('LESSONS id unik, semua materi trigger ada, dan tiap materi punya sumber', () => {
  const ids = LESSONS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'id duplikat');
  for (const id of TRIGGER_LESSON_IDS) {
    assert.ok(ids.includes(id), `materi trigger ${id} tidak ada`);
  }
  for (const l of LESSONS) {
    assert.equal(typeof l.id, 'string');
    assert.equal(typeof l.title, 'string');
    assert.equal(typeof l.topic, 'string');
    assert.ok(Array.isArray(l.body) && l.body.length > 0, `body ${l.id} kosong`);
    for (const p of l.body) {
      assert.equal(typeof p, 'string');
      assert.ok(p.trim().length > 0, `paragraf ${l.id} kosong`);
      assert.ok(!p.includes('[PLACEHOLDER]'), `paragraf ${l.id} masih placeholder`);
    }
    assert.ok(Array.isArray(l.source) && l.source.length > 0, `sumber ${l.id} kosong`);
    for (const s of l.source) {
      assert.equal(typeof s, 'string');
      assert.ok(s.trim().length > 0, `sumber ${l.id} kosong`);
    }
    assert.equal(l.placeholder, false);
  }
});

test('QUESTIONS 10 soal, id unik, answer indeks valid, mencakup semua topik', () => {
  assert.equal(QUESTIONS.length, 10);
  const ids = QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, 'id duplikat');
  const topics = new Set(QUESTIONS.map((q) => q.topic));
  for (const l of LESSONS) {
    assert.ok(topics.has(l.topic), `topik ${l.topic} tidak tercover soal`);
  }
  for (const q of QUESTIONS) {
    assert.equal(typeof q.id, 'string');
    assert.equal(typeof q.text, 'string');
    assert.ok(q.text.trim().length > 0, `teks ${q.id} kosong`);
    assert.ok(!q.text.includes('[PLACEHOLDER]'), `soal ${q.id} masih placeholder`);
    assert.ok(Array.isArray(q.options));
    assert.equal(q.options.length, 4);
    for (const option of q.options) {
      assert.equal(typeof option, 'string');
      assert.ok(option.trim().length > 0, `opsi ${q.id} kosong`);
    }
    assert.equal(typeof q.answer, 'number');
    assert.ok(q.answer >= 0 && q.answer < q.options.length, `answer ${q.id} di luar range`);
    assert.equal(q.placeholder, false);
  }
});
