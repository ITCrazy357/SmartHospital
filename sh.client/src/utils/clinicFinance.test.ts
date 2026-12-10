import assert from 'node:assert/strict';
import test from 'node:test';
import { availableRefundCredit, createFinanceAttempts, parseClinicAmount, validClinicDay } from '../components/clinic/finance-workflows';

test('cashier amounts must be integer VND within both server bounds and current available balance', () => {
  for (const input of ['', 'NaN', '1e4', '1000.5', '-1', '0', '1000000001']) assert.throws(() => parseClinicAmount(input, 1_000_000_000));
  assert.equal(parseClinicAmount('50000', 50000), 50000);
  assert.throws(() => parseClinicAmount('50001', 50000));
  assert.throws(() => parseClinicAmount('1', Number.NaN));
});

test('pending and approved refunds reserve credit for both further refunds and transfers', () => {
  const ledger = [{ amount: '150000' }, { amount: '-20000' }];
  const refunds = [{ amount: '50000', status: 'pending' }, { amount: '30000', status: 'approved' }, { amount: '20000', status: 'paid' }, { amount: '10000', status: 'rejected' }];
  assert.equal(availableRefundCredit(ledger, refunds), 50000);
  assert.equal(availableRefundCredit([{ amount: '0' }], refunds), 0);
});

test('financial retry keys are stable for the same operation and change only after success or new payload', () => {
  let sequence = 0;
  const attempts = createFinanceAttempts(() => String(++sequence));
  const payload = { amount: 10000, method: 'cash' };
  const first = attempts.key('collection', payload);
  assert.equal(attempts.key('collection', payload), first);
  assert.notEqual(attempts.key('refund', payload), first);
  attempts.complete('collection');
  assert.notEqual(attempts.key('collection', payload), first);
  assert.notEqual(attempts.key('collection', { ...payload, amount: 20000 }), attempts.key('collection', payload));
});

test('transfer search requires a real calendar day', () => {
  assert.equal(validClinicDay('2026-12-11'), true);
  for (const day of ['', '2026-02-30', '2026-12-11T09:00']) assert.equal(validClinicDay(day), false);
});
