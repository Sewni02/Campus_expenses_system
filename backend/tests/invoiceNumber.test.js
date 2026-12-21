const test = require('node:test');
const assert = require('node:assert/strict');
const Counter = require('../models/counter.model');

// Replace the database call with a tiny in-memory copy of what MongoDB's atomic
// findOneAndUpdate + $inc does, so this test needs no database.
const seqs = new Map();
Counter.findOneAndUpdate = async ({ key }) => {
  seqs.set(key, (seqs.get(key) || 0) + 1);
  return { key, seq: seqs.get(key) };
};

const { nextInvoiceNo } = require('../utils/invoiceNumber');

test('invoice numbers have the expected format', async () => {
  const year = new Date().getUTCFullYear();
  assert.equal(await nextInvoiceNo('CINV'), `CINV-${year}-00001`);
  assert.equal(await nextInvoiceNo('CINV'), `CINV-${year}-00002`);
});

test('each prefix has its own running number', async () => {
  const year = new Date().getUTCFullYear();
  assert.equal(await nextInvoiceNo('HINV'), `HINV-${year}-00001`);
  assert.equal(await nextInvoiceNo('INV'), `INV-${year}-00001`);
});

test('100 invoices created at the same moment are all different', async () => {
  const numbers = await Promise.all(Array.from({ length: 100 }, () => nextInvoiceNo('PAR')));
  assert.equal(new Set(numbers).size, 100);
});