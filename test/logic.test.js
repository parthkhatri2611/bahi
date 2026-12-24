import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../www/js/logic.js';

const T = (o) => ({ id: L.uid(), kind: 'expense', amount: 100, title: 'x', categoryId: 'food', accountId: 'cash', date: '2026-12-10', note: '', ...o });

test('safe to spend', () => {
  const s = L.safeToSpend([T({ amount: 1000 }), T({ amount: 50, date: '2026-12-22' })], 3000, '2026-12-22');
  assert.deepEqual([s.daysLeft, s.perDay, s.today, s.left], [10, 200, 150, 1950]);
  assert.equal(L.safeToSpend([], 0, '2026-12-22'), null);
  assert.equal(L.safeToSpend([T({ amount: 5000 })], 3000, '2026-12-22').today, 0);
});

test('account balances, including float cents', () => {
  const st = L.freshState();
  st.accounts[0].opening = 1000;
  const b = L.accountBalances(st.accounts, [T(), T({ kind: 'income', amount: 0.1 }), T({ kind: 'income', amount: 0.2 }), T({ kind: 'transfer', amount: 300, toAccountId: 'bank' }), T({ kind: 'lend', amount: 50 }), T({ kind: 'borrow', amount: 20 })]);
  assert.equal(b.get('cash'), 570.3);
  assert.equal(b.get('bank'), 300);
});

test('people net out', () => {
  const p = L.peopleBalances([T({ kind: 'lend', person: 'Rahul', amount: 500 }), T({ kind: 'borrow', person: 'rahul ', amount: 200 })]);
  assert.equal(p.length, 1);
  assert.equal(p[0].net, 300);
});

test('split always adds up', () => {
  for (const [t, n] of [[100, 2], [0.01, 3], [999.99, 6], [300, 2]]) {
    const s = L.splitAmount(t, n);
    assert.equal(L.r2(s.mine + s.each * n), t);
    assert.ok(s.mine >= s.each);
  }
});

test('recurring: month ends and catch-up', () => {
  assert.equal(L.nextDue('2027-01-31', 'monthly', 31), '2027-02-28');
  assert.equal(L.nextDue('2027-02-28', 'monthly', 31), '2027-03-31');
  assert.equal(L.nextDue('2028-02-29', 'yearly', 29), '2029-02-28');
  const rule = { id: 'r', kind: 'expense', amount: 5, title: 'Rent', categoryId: 'rent', accountId: 'cash', freq: 'monthly', day: 5, next: '2026-10-05' };
  const { rules, made } = L.runRecurring([rule], '2026-12-25');
  assert.deepEqual(made.map((m) => m.date), ['2026-10-05', '2026-11-05', '2026-12-05']);
  assert.equal(rules[0].next, '2027-01-05');
  assert.equal(L.runRecurring(rules, '2026-12-25').made.length, 0);
});

test('periods', () => {
  assert.deepEqual(L.periodRange('week', '2026-12-27'), { from: '2026-12-21', to: '2026-12-27' });
  assert.deepEqual(L.periodRange('month', '2027-02-10'), { from: '2027-02-01', to: '2027-02-28' });
  assert.equal(L.shiftPeriod('month', '2026-12-31', 1), '2027-01-01');
  assert.equal(L.shiftPeriod('month', '2027-03-31', -1), '2027-02-01');
});

test('csv: round trip, duplicates, formulas, day-first dates', () => {
  const st = L.freshState();
  st.txns = [T({ title: 'a, "b"\nc', note: '=1+1' }), T({ kind: 'lend', person: 'Amit', categoryId: null }), T({ kind: 'transfer', toAccountId: 'upi', categoryId: null })];
  const csv = L.toCSV(st);
  assert.match(csv, /'=1\+1/);
  const back = L.fromCSV(csv, L.freshState());
  assert.equal(back.txns.length, 3);
  const e = back.txns.find((t) => t.kind === 'expense');
  assert.deepEqual([e.title, e.note], ['a, "b"\nc', '=1+1']);
  assert.equal(L.fromCSV(csv, st).duplicates, 3);
  const o = L.fromCSV('Date,Description,Amount\n05/12/2026,Chai,"₹1,020.50"\nbad,x,1\n', L.freshState());
  assert.deepEqual([o.txns[0].date, o.txns[0].amount, o.skipped], ['2026-12-05', 1020.5, 1]);
  assert.equal(L.fromCSV('foo,bar\n1,2', L.freshState()).error, 'columns');
});

test('backup is validated', () => {
  assert.equal(L.sanitizeState({}), null);
  const st = L.freshState();
  st.txns = [T(), T({ amount: -5 }), T({ date: '2026-13-40' }), T({ id: '"><img>' }), T({ categoryId: 'gone' })];
  st.categories[0].icon = '"><script>';
  const s = L.sanitizeState(JSON.parse(JSON.stringify(st)));
  assert.equal(s.txns.length, 2);
  assert.equal(s.txns[1].categoryId, 'other');
  assert.equal(s.categories[0].icon, 'package');
});

test('insights compare the same days of last month', () => {
  const st = L.freshState();
  st.txns = [T({ amount: 100, date: '2026-11-05' }), T({ amount: 900, date: '2026-11-28' }), T({ amount: 150, date: '2026-12-05' })];
  assert.deepEqual(L.insights(st, '2026-12-10')[0], { type: 'more', pct: 50, amount: 50 });
});
