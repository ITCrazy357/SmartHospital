import assert from 'node:assert/strict';
import test from 'node:test';
import { adDateError, adminPresetRange, appointmentCancellable, createAdminRequestGate, managedUserPayload, parseDepositAmount, reportRangeError } from '../components/admin/admin-workflows';

test('admin filters accept only real, complete, ordered calendar dates', () => {
  for (const [from, to] of [['', '2026-12-11'], ['2026-02-30', '2026-03-01'], ['2026-12-12', '2026-12-11']]) {
    assert.ok(reportRangeError(from, to));
  }
  assert.equal(reportRangeError('2026-02-28', '2026-12-11'), null);
  assert.equal(reportRangeError('2028-02-29', '2028-02-29'), null);
});

test('deposit editor rejects fractional, exponential, empty and out-of-range input', () => {
  for (const value of ['', '999', '10000001', '1000.5', '1e4', 'Infinity', '-1000']) {
    assert.throws(() => parseDepositAmount(value));
  }
  assert.equal(parseDepositAmount(' 50000 '), 50000);
  assert.equal(parseDepositAmount('10000000'), 10000000);
});

test('ad scheduling rejects invalid and reversed datetimes before constructing an ISO payload', () => {
  assert.equal(adDateError('', ''), null);
  assert.equal(adDateError('2026-12-11T08:00', ''), null);
  assert.ok(adDateError('invalid', ''));
  assert.ok(adDateError('2026-12-12T08:00', '2026-12-11T08:00'));
  assert.ok(adDateError('2026-12-11T08:00', '2026-12-11T08:00'));
});

test('admin report presets use clinic time even when the UTC date is different', () => {
  assert.deepEqual(adminPresetRange(7, new Date('2026-12-11T18:00:00Z')), { from: '2026-12-06', to: '2026-12-12' });
});

test('admin cancellation excludes completed/cancelled appointments and active clinical visits', () => {
  assert.equal(appointmentCancellable({ status: 'pending', visitStatus: null }), true);
  assert.equal(appointmentCancellable({ status: 'confirmed', visitStatus: null }), true);
  for (const status of ['completed', 'cancelled']) assert.equal(appointmentCancellable({ status, visitStatus: null }), false);
  for (const visitStatus of ['checked_in', 'in_consultation', 'completed']) assert.equal(appointmentCancellable({ status: 'confirmed', visitStatus }), false);
});

test('managed user profile updates do not reset roles unless the role actually changes', () => {
  const form = { fullName: ' Fixture user ', email: ' USER@EXAMPLE.INVALID ', phone: ' ', role: 'cashier' as const };
  assert.deepEqual(managedUserPayload(form, 'cashier'), { fullName: 'Fixture user', email: 'user@example.invalid', phone: null });
  assert.equal(managedUserPayload({ ...form, role: 'receptionist' }, 'cashier').role, 'receptionist');
  assert.throws(() => managedUserPayload({ ...form, fullName: '' }, 'cashier'));
  assert.throws(() => managedUserPayload({ ...form, email: 'invalid' }, 'cashier'));
});

test('late admin responses and failures cannot overwrite a newer filtered request', async () => {
  const gate = createAdminRequestGate();
  const events: unknown[] = [];
  let resolveOld!: (value: string) => void;
  const callbacks = { start: () => {}, success: (value: string) => events.push(value), error: () => events.push('error'), finish: () => events.push('finished') };
  const old = gate.run(() => new Promise<string>(resolve => { resolveOld = resolve; }), callbacks);
  await gate.run(async () => 'current filter', callbacks);
  resolveOld('old filter');
  await old;
  assert.deepEqual(events, ['current filter', 'finished']);
  await gate.run(async () => { throw new Error('fixture unavailable'); }, callbacks);
  assert.deepEqual(events.slice(-2), ['error', 'finished']);
});

test('unmount or leaving a tab prevents pending requests from updating its state', async () => {
  const gate = createAdminRequestGate();
  let resolve!: (value: string) => void;
  const events: string[] = [];
  const request = gate.run(() => new Promise<string>(done => { resolve = done; }), {
    start: () => {}, success: value => events.push(value), error: () => events.push('error'), finish: () => events.push('finished'),
  });
  gate.invalidate();
  resolve('late');
  await request;
  assert.deepEqual(events, []);
});
