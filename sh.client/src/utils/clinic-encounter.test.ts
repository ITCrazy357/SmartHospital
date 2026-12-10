import test from 'node:test';
import assert from 'node:assert/strict';
import type { ClinicDetail } from '../api/clinic';
import {
  encounterEditable,
  encounterForm,
  encounterPayload,
} from '../components/clinic/encounter-workflow';

const detail = {
  visit: {
    id: 'visit-fixture',
    status: 'in_consultation',
    symptoms: 'Intake fixture',
  },
  encounter: null,
  medicalRecordVersion: 7,
  legacyMedicalRecord: {
    symptoms: 'Saved symptom',
    diagnosis: 'Saved diagnosis',
    treatment: 'Saved care',
    notes: 'Saved note',
  },
} as unknown as ClinicDetail;
const today = '2026-12-11';

test('encounter starts from existing record and carries both independent version tokens', () => {
  const form = {
    ...encounterForm(detail),
    reason: 'Initial consultation',
    measurements: { heartRate: '70', weight: '' },
  };
  assert.equal(form.symptoms, 'Saved symptom');
  const payload = encounterPayload(detail, form, true, 'doctor', today);
  assert.equal(payload.version, 0);
  assert.equal(payload.medicalRecordVersion, 7);
  assert.deepEqual(payload.vitals, { heartRate: 70 });
  assert.equal(payload.diagnosis, 'Saved diagnosis');
});

test('only doctor/admin in consultation or completed visits can save, and final cannot return to draft', () => {
  for (const role of ['user', 'cashier', 'receptionist'])
    assert.equal(encounterEditable(role, 'in_consultation'), false);
  assert.equal(encounterEditable('doctor', 'scheduled'), false);
  assert.equal(encounterEditable('admin', 'completed'), true);
  const final = {
    ...detail,
    encounter: {
      version: 3,
      status: 'final',
      vitals: {},
      symptoms: null,
      diagnosis: 'Final diagnosis',
    },
  } as ClinicDetail;
  assert.throws(
    () =>
      encounterPayload(
        final,
        { ...encounterForm(final), reason: 'Amendment' },
        false,
        'doctor',
        today,
      ),
    /xác nhận/,
  );
  const payload = encounterPayload(
    final,
    { ...encounterForm(final), reason: 'Amendment' },
    true,
    'doctor',
    today,
  );
  assert.equal(payload.version, 3);
  assert.equal(payload.finalize, true);
});

test('invalid measurements cannot become NaN/null or unsupported values in the saved record', () => {
  for (const measurements of [
    { heartRate: 'invalid' },
    { oxygen: '101' },
    { weight: '-1' },
    { unknown: '12' },
    { temperature: 'Infinity' },
  ]) {
    assert.throws(
      () =>
        encounterPayload(
          detail,
          { ...encounterForm(detail), reason: 'Fixture', measurements },
          false,
          'doctor',
          today,
        ),
      /Chỉ số/,
    );
  }
});

test('draft reason, final diagnosis and valid follow-up date are required before submission', () => {
  const form = { ...encounterForm(detail), reason: '   ' };
  assert.throws(
    () => encounterPayload(detail, form, false, 'doctor', today),
    /Lý do/,
  );
  assert.throws(
    () =>
      encounterPayload(
        detail,
        { ...form, reason: 'Fixture', diagnosis: '' },
        true,
        'doctor',
        today,
      ),
    /chẩn đoán/,
  );
  for (const followUp of ['2026-12-10', '2026-02-30', 'invalid']) {
    assert.throws(
      () =>
        encounterPayload(
          detail,
          { ...form, reason: 'Fixture', followUp },
          false,
          'doctor',
          today,
        ),
      /tái khám/,
    );
  }
  assert.equal(
    encounterPayload(
      detail,
      { ...form, reason: 'Fixture', followUp: today },
      false,
      'doctor',
      today,
    ).followUpDate,
    today,
  );
});
