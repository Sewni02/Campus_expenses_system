const ConstructionPayment = require('../models/constructionPayment.model');
const Contractor = require('../models/contractor.model');
const Hardware = require('../models/hardware.model');
const OfficeExpense = require('../models/officeExpense.model');
const PettyCashExpense = require('../models/pettyCashExpense.model');
const LecturerSalary = require('../models/lecturerSalary.model');
const StaffSalary = require('../models/staffSalary.model');
const { ApiError } = require('../utils/ApiError');

// Grand Total (super admin dashboard)
//
// For every month it adds up what was actually SPENT by each function:
//   constructions    = PAID construction payments + PAID contractor payments + hardware supplier payments / invoices
//                      (month = the day it was paid)
//   officeExpenses   = PAID office bills (month = the month the bill is FOR; old bills without one use the payment date)
//   pettyCash        = petty cash vouchers (month of the voucher). Funds given to accountants are NOT added,
//                      otherwise the same money would be counted twice (fund + the vouchers spent from it).
//   lecturerSalary   = lecturer salaries with status 'paid' (month = the salary month)
//   staffSalary      = NET salary of every saved staff salary (month = the salary month)
//
// Pending / unpaid items are never counted.
//
// PERFORMANCE: the adding-up is done INSIDE MongoDB ($group), so the server only
// receives one small row per month per source - not every record in every
// collection. (The old version loaded all records into Node's memory on every
// request, which gets slow and memory-hungry as the years of data pile up.)
// The rules above are unchanged.

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const FUNCTIONS = ['constructions', 'officeExpenses', 'pettyCash', 'lecturerSalary', 'staffSalary'];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// A record saved before the `status` field existed has no status and counts as already paid.
const PAID_OR_LEGACY = { $or: [{ status: { $exists: false } }, { status: null }, { status: 'paid' }] };

// Date -> 'YYYY-MM'. Dates are stored at UTC midnight, so read them in UTC (they never shift a day).
// A missing date gives null, and null months are skipped below.
const monthOfDate = (dateExpr) => ({ $dateToString: { format: '%Y-%m', date: dateExpr, timezone: 'UTC' } });

// Groups already-filtered rows into [{ _id: 'YYYY-MM', total }].
const groupByMonth = (monthExpr, amountExpr) => [
  { $group: { _id: monthExpr, total: { $sum: amountExpr } } },
];

const buildMonths = async () => {
  const months = new Map();
  const add = (month, fn, amount) => {
    if (!month || !MONTH_PATTERN.test(month)) return;
    const value = Number(amount);
    if (!Number.isFinite(value)) return;
    if (!months.has(month)) {
      const row = { month };
      FUNCTIONS.forEach((f) => { row[f] = 0; });
      months.set(month, row);
    }
    months.get(month)[fn] += value;
  };
  const addRows = (rows, fn) => rows.forEach((r) => add(r._id, fn, r.total));

  const [
    constructionPayments,
    contractorPayments,
    hardwarePayments,
    hardwareInvoices,
    officeExpenses,
    pettyCash,
    lecturerSalaries,
    staffSalaries,
  ] = await Promise.all([
    // Constructions: general construction payments
    ConstructionPayment.aggregate([
      { $match: PAID_OR_LEGACY },
      ...groupByMonth(monthOfDate({ $ifNull: ['$paymentDate', '$date'] }), '$amount'),
    ]),

    // Constructions: contractor payments (invoice first flow; only 'paid' ones)
    Contractor.aggregate([
      { $unwind: '$payments' },
      { $match: { 'payments.status': 'paid' } },
      ...groupByMonth(monthOfDate({ $ifNull: ['$payments.paymentDate', '$payments.invoiceDate'] }), '$payments.amount'),
    ]),

    // Constructions: hardware suppliers - direct payments
    Hardware.aggregate([
      { $unwind: '$payments' },
      { $match: { $or: [{ 'payments.status': { $exists: false } }, { 'payments.status': null }, { 'payments.status': 'paid' }] } },
      ...groupByMonth(monthOfDate('$payments.date'), '$payments.amount'),
    ]),

    // Constructions: hardware suppliers - paid invoices
    Hardware.aggregate([
      { $unwind: '$invoices' },
      { $match: { 'invoices.status': 'paid' } },
      ...groupByMonth(monthOfDate({ $ifNull: ['$invoices.paymentDate', '$invoices.invoiceDate'] }), '$invoices.amount'),
    ]),

    // Office expenses (paid bills): the bill's own month, or - for old bills without one - the payment date.
    OfficeExpense.aggregate([
      { $match: { status: 'paid' } },
      ...groupByMonth(
        {
          $cond: [
            {
              $and: [
                { $eq: [{ $type: '$billMonth' }, 'string'] },
                { $regexMatch: { input: '$billMonth', regex: MONTH_PATTERN.source } },
              ],
            },
            '$billMonth',
            monthOfDate({ $ifNull: ['$date', { $ifNull: ['$billDate', '$createdAt'] }] }),
          ],
        },
        '$amount'
      ),
    ]),

    // Petty cash vouchers
    PettyCashExpense.aggregate(groupByMonth('$month', '$amount')),

    // Lecturer salaries (paid)
    LecturerSalary.aggregate([{ $match: { status: 'paid' } }, ...groupByMonth('$month', '$amount')]),

    // Staff salaries (net)
    StaffSalary.aggregate(groupByMonth('$month', '$netSalary')),
  ]);

  addRows(constructionPayments, 'constructions');
  addRows(contractorPayments, 'constructions');
  addRows(hardwarePayments, 'constructions');
  addRows(hardwareInvoices, 'constructions');
  addRows(officeExpenses, 'officeExpenses');
  addRows(pettyCash, 'pettyCash');
  addRows(lecturerSalaries, 'lecturerSalary');
  addRows(staffSalaries, 'staffSalary');

  return [...months.values()]
    .map((row) => {
      const out = { month: row.month };
      let grandTotal = 0;
      FUNCTIONS.forEach((f) => {
        out[f] = round2(row[f]);
        grandTotal += out[f];
      });
      out.grandTotal = round2(grandTotal);
      return out;
    })
    .sort((a, b) => b.month.localeCompare(a.month)); // newest month first
};

// GET /api/grand-total            -> every month that has any spending (newest first)
// GET /api/grand-total?month=2026-10 -> the same, plus `selected` = that month (all zeros if nothing was spent)
const getGrandTotals = async ({ month } = {}) => {
  if (month !== undefined && month !== '' && !MONTH_PATTERN.test(month)) {
    throw new ApiError(400, 'month must look like 2026-10');
  }

  const months = await buildMonths();

  const sum = (key) => round2(months.reduce((t, m) => t + m[key], 0));
  const allTime = { month: 'all' };
  FUNCTIONS.forEach((f) => { allTime[f] = sum(f); });
  allTime.grandTotal = sum('grandTotal');

  let selected = null;
  if (month) {
    selected = months.find((m) => m.month === month) || { month, grandTotal: 0 };
    FUNCTIONS.forEach((f) => { if (selected[f] === undefined) selected[f] = 0; });
  }

  return { months, allTime, selected };
};

module.exports = { getGrandTotals };