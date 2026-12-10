import type { ClinicDetail } from '../../api/clinic';
import { clinicDate, validDoctorRange } from '../../utils/doctor-workflow';

// Input bounds mirror clinic.rules.ts; these are validation limits, not
// interpretations of a patient's measurements or treatment recommendations.
export const VITAL_FIELDS = [
  {
    key: 'temperature',
    label: 'Nhiệt độ',
    unit: '°C',
    min: 25,
    max: 45,
    step: 0.1,
  },
  {
    key: 'heartRate',
    label: 'Mạch',
    unit: 'lần/phút',
    min: 10,
    max: 300,
    step: 1,
  },
  {
    key: 'systolic',
    label: 'Huyết áp tâm thu',
    unit: 'mmHg',
    min: 30,
    max: 300,
    step: 1,
  },
  {
    key: 'diastolic',
    label: 'Huyết áp tâm trương',
    unit: 'mmHg',
    min: 10,
    max: 200,
    step: 1,
  },
  {
    key: 'weight',
    label: 'Cân nặng',
    unit: 'kg',
    min: 0.1,
    max: 500,
    step: 0.1,
  },
  {
    key: 'height',
    label: 'Chiều cao',
    unit: 'cm',
    min: 20,
    max: 300,
    step: 0.1,
  },
  { key: 'oxygen', label: 'SpO₂', unit: '%', min: 1, max: 100, step: 0.1 },
] as const;

export interface EncounterForm {
  symptoms: string;
  diagnosis: string;
  treatment: string;
  notes: string;
  followUp: string;
  measurements: Record<string, string>;
  reason: string;
}

export function encounterEditable(role: string, status: string): boolean {
  return (
    ['doctor', 'admin'].includes(role) &&
    ['in_consultation', 'completed'].includes(status)
  );
}

export function encounterForm(detail: ClinicDetail): EncounterForm {
  const record = detail.encounter ?? detail.legacyMedicalRecord;
  return {
    symptoms: record?.symptoms ?? detail.visit.symptoms ?? '',
    diagnosis: record?.diagnosis ?? '',
    treatment: record?.treatment ?? '',
    notes: record?.notes ?? '',
    followUp: detail.encounter?.follow_up_date?.slice(0, 10) ?? '',
    measurements: Object.fromEntries(
      Object.entries(detail.encounter?.vitals ?? {}).map(([key, value]) => [
        key,
        String(value),
      ]),
    ),
    reason: '',
  };
}

export function encounterPayload(
  detail: ClinicDetail,
  form: EncounterForm,
  finalize: boolean,
  role: string,
  today = clinicDate(),
) {
  if (!encounterEditable(role, detail.visit.status))
    throw new Error(
      'Chỉ bác sĩ hoặc quản trị mới được lưu hồ sơ khi ca đang khám hoặc đã hoàn tất.',
    );
  if (detail.encounter?.status === 'final' && !finalize)
    throw new Error('Hồ sơ đã xác nhận chỉ được bổ sung bản xác nhận mới.');
  if (!form.reason.trim() || form.reason.trim().length > 1000)
    throw new Error('Lý do lưu / chỉnh sửa phải có từ 1 đến 1000 ký tự.');
  if (finalize && !form.diagnosis.trim())
    throw new Error('Cần chẩn đoán trước khi xác nhận hồ sơ.');
  for (const field of [
    'symptoms',
    'diagnosis',
    'treatment',
    'notes',
  ] as const) {
    if (form[field].trim().length > 4000)
      throw new Error('Nội dung mỗi mục tối đa 4000 ký tự.');
  }
  if (
    form.followUp &&
    (!validDoctorRange(form.followUp, form.followUp) || form.followUp < today)
  )
    throw new Error(
      'Ngày tái khám phải hợp lệ và từ hôm nay trở đi; bỏ ngày cũ nếu không cần tái khám.',
    );
  const vitals: Record<string, number> = {};
  for (const [key, raw] of Object.entries(form.measurements)) {
    if (!raw.trim()) continue;
    const field = VITAL_FIELDS.find((item) => item.key === key);
    const value = Number(raw);
    if (
      !field ||
      !Number.isFinite(value) ||
      value < field.min ||
      value > field.max
    ) {
      throw new Error(
        `Chỉ số ${field?.label ?? key} không hợp lệ${field ? ` (từ ${field.min} đến ${field.max} ${field.unit})` : ''}.`,
      );
    }
    vitals[key] = value;
  }
  return {
    symptoms: form.symptoms.trim() || null,
    diagnosis: form.diagnosis.trim() || null,
    treatment: form.treatment.trim() || null,
    notes: form.notes.trim() || null,
    followUpDate: form.followUp || null,
    reason: form.reason.trim(),
    finalize,
    version: detail.encounter?.version ?? 0,
    medicalRecordVersion: detail.medicalRecordVersion,
    vitals,
  };
}

export function vitalDescription(key: string, value: number): string {
  const field = VITAL_FIELDS.find((item) => item.key === key);
  return field ? `${field.label}: ${value} ${field.unit}` : `${key}: ${value}`;
}
