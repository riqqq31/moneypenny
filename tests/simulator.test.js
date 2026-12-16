import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  SIMULATOR_TENOR_MAX,
  SIMULATOR_TENOR_MIN,
  simulateInstallment
} from '../src/js/core/simulator.js';

function valid(overrides = {}) {
  return {
    price: 1000000,
    tenor: 12,
    monthlyRate: 2,
    admin: 50000,
    ...overrides
  };
}

test('rumus: total = harga + harga × bunga flat × tenor + admin; cicilan = total / tenor', () => {
  const res = simulateInstallment(valid());
  assert.equal(res.ok, true);
  assert.equal(res.interest, 240000);
  assert.equal(res.total, 1290000);
  assert.equal(res.monthly, 107500);
  assert.equal(res.cashDiff, 290000);
});

test('cicilan dibulatkan ke atas ke rupiah penuh', () => {
  const res = simulateInstallment({
    price: 100000,
    tenor: 3,
    monthlyRate: 0,
    admin: 0
  });
  assert.equal(res.ok, true);
  assert.equal(res.total, 100000);
  assert.equal(res.monthly, 33334);
});

test('bunga 0 valid dan selisih dari harga tunai hanya biaya admin', () => {
  const res = simulateInstallment({
    price: 1200000,
    tenor: 12,
    monthlyRate: 0,
    admin: 0
  });
  assert.equal(res.ok, true);
  assert.equal(res.total, 1200000);
  assert.equal(res.monthly, 100000);
  assert.equal(res.cashDiff, 0);

  const withAdmin = simulateInstallment({
    price: 1200000,
    tenor: 12,
    monthlyRate: 0,
    admin: 60000
  });
  assert.equal(withAdmin.total, 1260000);
  assert.equal(withAdmin.cashDiff, 60000);
});

test('bunga desimal dan batas tenor 1–24 diterima', () => {
  const min = simulateInstallment(valid({ tenor: SIMULATOR_TENOR_MIN }));
  assert.equal(min.ok, true);
  const max = simulateInstallment(
    valid({ tenor: SIMULATOR_TENOR_MAX, monthlyRate: 1.5 })
  );
  assert.equal(max.ok, true);
  assert.equal(max.interest, 1000000 * 0.015 * SIMULATOR_TENOR_MAX);
});

test('biaya admin default 0 kalau tidak diberikan', () => {
  const res = simulateInstallment({
    price: 600000,
    tenor: 6,
    monthlyRate: 0
  });
  assert.equal(res.ok, true);
  assert.equal(res.admin, 0);
  assert.equal(res.total, 600000);
  assert.equal(res.monthly, 100000);
});

test('persentase cicilan terhadap budget bulan ini kalau ada', () => {
  const res = simulateInstallment(valid({ budget: 1000000 }));
  assert.equal(res.ok, true);
  assert.equal(res.monthly, 107500);
  assert.equal(res.budgetPct, 11);

  for (const budget of [null, undefined, 0, -100, NaN]) {
    const noBudget = simulateInstallment(valid({ budget }));
    assert.equal(noBudget.ok, true);
    assert.equal(noBudget.budgetPct, null, `budget ${String(budget)}`);
  }
});

test('input tidak valid mengembalikan pesan, bukan NaN', () => {
  const bads = [
    valid({ price: 0 }),
    valid({ price: -1000 }),
    valid({ price: NaN }),
    valid({ tenor: 0 }),
    valid({ tenor: 25 }),
    valid({ tenor: 1.5 }),
    valid({ tenor: NaN }),
    valid({ monthlyRate: -1 }),
    valid({ monthlyRate: NaN }),
    valid({ admin: -1 }),
    valid({ admin: NaN })
  ];

  for (const input of bads) {
    const res = simulateInstallment(input);
    assert.equal(res.ok, false, JSON.stringify(input));
    assert.ok(Array.isArray(res.errors) && res.errors.length > 0);
    assert.equal(typeof res.errors[0], 'string');
    assert.equal('total' in res, false);
    assert.equal('monthly' in res, false);
  }
});

test('beberapa field tidak valid dilaporkan sekaligus', () => {
  const res = simulateInstallment({
    price: 0,
    tenor: 99,
    monthlyRate: NaN,
    admin: -5
  });
  assert.equal(res.ok, false);
  assert.equal(res.errors.length, 4);
});

test('masukan kosong tidak error dan dianggap tidak valid', () => {
  const res = simulateInstallment();
  assert.equal(res.ok, false);
  assert.equal(res.errors.length, 3); /* admin default 0 */
});
