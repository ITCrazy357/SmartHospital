import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clinicDate,
  clinicDayDifference,
  addClinicDays,
  validDoctorRange,
  createLatestRequest,
} from './doctor-workflow.ts';

test('doctor calendar uses Vietnam day even around UTC midnight and validates ranges', () => {
  assert.equal(clinicDate('2026-12-10T18:30:00Z'), '2026-12-11');
  assert.equal(clinicDate('2026-12-11T18:30:00Z'), '2026-12-12');
  assert.equal(addClinicDays('2026-12-31', 1), '2027-01-01');
  assert.equal(validDoctorRange('', '2026-12-11'), false);
  assert.equal(validDoctorRange('2026-02-30', '2026-03-01'), false);
  assert.equal(validDoctorRange('2026-12-12', '2026-12-11'), false);
  assert.equal(validDoctorRange('2026-12-11', '2026-12-11'), true);
  assert.equal(
    clinicDayDifference(
      '2026-12-12T01:00:00Z',
      new Date('2026-12-11T16:00:00Z'),
    ),
    1,
  );
  assert.equal(
    clinicDayDifference(
      '2026-12-10T23:00:00Z',
      new Date('2026-12-11T15:00:00Z'),
    ),
    0,
  );
});

test('current loading failure is visible and a retry can publish fresh data', async () => {
  const gate = createLatestRequest();
  const events: string[] = [];
  await gate.run(
    async () => {
      throw new Error('offline');
    },
    {
      success: (value) => events.push(String(value)),
      failure: (error) => events.push((error as Error).message),
      finish: () => events.push('finished'),
    },
  );
  await gate.run(async () => 'restored', {
    success: (value) => events.push(value),
  });
  assert.deepEqual(events, ['offline', 'finished', 'restored']);
});

test('a previous date or doctor request cannot overwrite current data, errors or loading state', async () => {
  const gate = createLatestRequest();
  const events: string[] = [];
  let finishOld!: (value: string) => void;
  const old = gate.run(
    () =>
      new Promise<string>((resolve) => {
        finishOld = resolve;
      }),
    {
      success: (value) => events.push(value),
      failure: () => events.push('old-error'),
      finish: () => events.push('old-finish'),
    },
  );
  await gate.run(async () => 'new-selection', {
    success: (value) => events.push(value),
    finish: () => events.push('new-finish'),
  });
  finishOld('old-selection');
  await old;
  assert.deepEqual(events, ['new-selection', 'new-finish']);
});

test('switching chat or unmounting invalidates pending responses and their failures', async () => {
  const gate = createLatestRequest();
  const events: string[] = [];
  let rejectOld!: (error: Error) => void;
  const request = gate.run(
    () =>
      new Promise<never>((_, reject) => {
        rejectOld = reject;
      }),
    {
      success: () => events.push('success'),
      failure: () => events.push('error'),
      finish: () => events.push('finish'),
    },
  );
  gate.invalidate();
  rejectOld(new Error('old session failure'));
  await request;
  assert.deepEqual(events, []);
});
