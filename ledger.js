/* LedgerLite — dependency-free business ledger logic.
 * Currency is stored in integer cents to avoid floating-point drift. */
(function(root, factory) {
  const ledger = factory();
  if (typeof module === 'object' && module.exports) module.exports = ledger;
  else root.Ledger = ledger;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  const MAX_CENTS = 99999999999;
  const TYPES = ['income', 'expense'];
  const CATEGORIES = ['Sales', 'Services', 'Supplies', 'Rent', 'Marketing', 'Shipping', 'Other'];

  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(value + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
  }

  function parseAmount(value) {
    const s = String(value).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(s)) throw new Error('Use a positive amount, with up to two decimal places.');
    const [whole, fraction = ''] = s.split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2,'0'));
    if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_CENTS) throw new Error('Amount must be between 0.01 and 999,999,999.99.');
    return cents;
  }

  function validate(raw) {
    const date = raw.date;
    const type = raw.type;
    const category = raw.category;
    const description = String(raw.description || '').trim();
    if (!validDate(date)) throw new Error('Enter a valid transaction date.');
    if (!TYPES.includes(type)) throw new Error('Choose an income or expense type.');
    if (!CATEGORIES.includes(category)) throw new Error('Choose a category.');
    if (!description || description.length > 100) throw new Error('Enter a description (1–100 characters).');
    return { date, type, category, description, cents: parseAmount(raw.amount) };
  }

  function validateStored(raw) {
    if (!raw || typeof raw.id !== 'string' || !raw.id || raw.id.length > 100) return false;
    if (!Number.isSafeInteger(raw.cents) || raw.cents <= 0 || raw.cents > MAX_CENTS) return false;
    if (typeof raw.description !== 'string') return false;
    try {
      validate({ ...raw, amount: (raw.cents / 100).toFixed(2) });
      return true;
    } catch { return false; }
  }

  function summarize(rows) {
    let income = 0, expense = 0;
    for (const entry of rows) {
      if (entry.type === 'income') income += entry.cents;
      if (entry.type === 'expense') expense += entry.cents;
    }
    return { income, expense, balance: income - expense, count: rows.length };
  }

  function filterRows(rows, filter = {}) {
    const query = (filter.query || '').trim().toLowerCase();
    return rows.filter(x =>
      (!filter.type || filter.type === 'all' || filter.type === x.type) &&
      (!filter.month || x.date.startsWith(filter.month + '-')) &&
      (!query || [x.description, x.category, x.type].some(k => k.toLowerCase().includes(query)))
    ).slice().sort((a,b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description));
  }

  function expenseBreakdown(rows) {
    const totals = new Map();
    for (const row of rows) {
      if (row.type !== 'expense') continue;
      totals.set(row.category, (totals.get(row.category) || 0) + row.cents);
    }
    return Array.from(totals, ([category, cents]) => ({ category, cents }))
      .sort((a,b) => b.cents - a.cents || a.category.localeCompare(b.category));
  }

  function csvCell(value) {
    let s = String(value);
    // Protect workbook users against spreadsheet formula injection.
    if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"','""') + '"';
  }

  function toCSV(rows) {
    const header = 'Date,Type,Category,Description,Amount';
    return [header, ...rows.map(row => [
      row.date, row.type, row.category, row.description, (row.cents / 100).toFixed(2)
    ].map(csvCell).join(','))].join('\r\n');
  }

  function loadStored(raw) {
    if (typeof raw !== 'string') return null;
    try {
      const list = JSON.parse(raw);
      if (!Array.isArray(list) || list.length > 5000 || !list.every(validateStored)) return null;
      const ids = new Set();
      if (list.some(x => ids.has(x.id) || !ids.add(x.id))) return null;
      return list;
    } catch { return null; }
  }

  return { TYPES, CATEGORIES, MAX_CENTS, validDate, parseAmount, validate, validateStored, summarize, filterRows, expenseBreakdown, toCSV, loadStored };
});
