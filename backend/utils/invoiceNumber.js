const Counter = require('../models/counter.model');

// Atomic, never-repeating invoice numbers.
//
// The old version used the last 6 digits of the clock + a random 3-digit number.
// Two invoices created close together (or just by bad luck over the years) could
// get the same number. This uses the same atomic Counter collection as the petty
// cash voucher numbers: findOneAndUpdate + $inc is atomic, so two requests at the
// same moment can never receive the same number.
//
// Format:  <PREFIX>-<YEAR>-<5 digit running number>   e.g. CINV-2026-00042
// The running number restarts every year (a separate counter per prefix + year).
//
// Prefixes used by the app:  INV (contractor) | CINV (construction) | HINV (hardware)
const nextInvoiceNo = async (prefix) => {
  const year = new Date().getUTCFullYear();
  const counter = await Counter.findOneAndUpdate(
    { key: `invoice-${prefix}-${year}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${year}-${String(counter.seq).padStart(5, '0')}`;
};

module.exports = { nextInvoiceNo };