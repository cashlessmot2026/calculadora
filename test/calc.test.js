import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, initialForm } from '../src/calc.js';
import { cleanCode, mergeQuotes, newCode } from '../src/syncLogic.js';

const base = {
  ...initialForm, grams: '100', pricePerKg: '80000', wastePct: '5', printHours: '2', printMinutes: '6',
  tariffKwh: '1000', laborHours: '0', laborMinutes: '30', laborRate: '10000', machineHourly: '1000', marginPct: '30', rounding: '0',
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('costo completo de una pieza', () => {
  const r = calculate(base);
  near(r.materialCost, 8400);
  near(r.energyKwh, 0.62); // 200 W x 6 min + 300 W x 120 min
  near(r.energyCost, 620);
  near(r.laborCost, 5000);
  near(r.machineCost, 2100);
  near(r.unitCost, 16120);
  near(r.suggestedUnitPrice, 16120 / 0.7);
  near(r.effectiveMargin, 30);
  assert.deepEqual(r.missing, []);
});

test('varias piezas por cama reparten material, energia y maquina', () => {
  const r = calculate({ ...base, quantity: '10', piecesPerPlate: '4' });
  near(r.materialCost, 2100);
  near(r.energyCost, 155);
  near(r.machineCost, 525);
  near(r.laborCost, 5000);
  assert.equal(r.plates, 3);
});

test('impresion mas corta que el calentamiento', () => {
  near(calculate({ ...base, printHours: '0', printMinutes: '3' }).energyKwh, 0.01);
});

test('consumo medido, y estimacion si falta la lectura', () => {
  near(calculate({ ...base, energyMode: 'measured', measuredKwh: '1.5' }).energyCost, 1500);
  near(calculate({ ...base, energyMode: 'measured', measuredKwh: '' }).energyKwh, 0.62);
});

test('redondeo hacia arriba y alertas de precio', () => {
  const r = calculate({ ...base, rounding: '500' });
  assert.equal(r.suggestedUnitPrice, 23500);
  assert.equal(r.targetReached, true);
  const low = calculate({ ...base, targetPrice: '18000' });
  assert.equal(low.targetReached, false);
  assert.ok(low.unitProfit > 0);
  assert.ok(calculate({ ...base, targetPrice: '10000' }).unitProfit < 0);
});

test('diseño repartido, indirectos y valores vacios', () => {
  const r = calculate({ ...base, quantity: '4', designProject: '40000', overheadPct: '10' });
  near(r.unitCost, (16120 + 10000) * 1.1);
  const empty = calculate(Object.fromEntries(Object.keys(base).map((k) => [k, ''])));
  assert.equal(empty.unitCost, 0);
  assert.ok(Object.is(calculate(initialForm).suggestedUnitPrice, 0), 'no debe mostrar -$ 0');
  assert.ok(Number.isFinite(empty.effectiveMargin));
  assert.ok(empty.missing.length > 0);
});

test('codigo y mezcla de historial', () => {
  const code = newCode();
  assert.equal(cleanCode(` ${code.toUpperCase()} `), code);
  assert.equal(cleanCode('abc'), '');
  const q = (id, synced) => ({ id, name: id, createdAt: id, form: {}, result: { effectiveMargin: 1 }, synced });
  const merged = mergeQuotes([q('1'), q('2'), q('3')], [q('4', false), q('5', true)], ['2']);
  assert.deepEqual(merged.map((x) => x.id), ['4', '3', '1']);
});
