import { BadRequestException } from '@nestjs/common';
import type { DataSource } from 'typeorm';

export type AdminAppointmentFilters = {
  from?: string;
  to?: string;
  status?: string;
  q?: string;
  page?: string;
};
function day(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000-')
  )
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
export function normalizeAdminAppointmentFilters(
  input: AdminAppointmentFilters,
) {
  const today = new Date(Date.now() + 7 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const from = input.from ?? today,
    to = input.to ?? from;
  if (!day(from) || !day(to) || from > to)
    throw new BadRequestException('Khoảng ngày khám không hợp lệ');
  if ((Date.parse(to) - Date.parse(from)) / 86400000 > 366)
    throw new BadRequestException('Chỉ xem tối đa 367 ngày mỗi lần');
  const status = input.status ?? '';
  if (
    typeof status !== 'string' ||
    !['', 'pending', 'confirmed', 'completed', 'cancelled'].includes(status)
  )
    throw new BadRequestException('Trạng thái lịch hẹn không hợp lệ');
  if (
    input.q !== undefined &&
    (typeof input.q !== 'string' || input.q.length > 120)
  )
    throw new BadRequestException('Từ khóa tối đa 120 ký tự');
  const rawPage = input.page ?? '1';
  if (typeof rawPage !== 'string' || !/^\d{1,6}$/.test(rawPage))
    throw new BadRequestException('Trang không hợp lệ');
  const page = Number(rawPage);
  if (page < 1 || page > 100000)
    throw new BadRequestException('Trang không hợp lệ');
  return { from, to, status, q: (input.q ?? '').trim(), page, pageSize: 20 };
}

/** Read-only management projection: excludes clinical notes and authentication fields. */
export async function listAdminAppointments(
  db: Pick<DataSource, 'query'>,
  input: AdminAppointmentFilters,
) {
  const filter = normalizeAdminAppointmentFilters(input);
  const search = `%${filter.q.replace(/[\\%_]/g, '\\$&')}%`;
  // Slots are hospital wall time. Creation timestamps use the database UTC clock.
  // Convert them separately instead of treating the two timestamp columns as one time zone.
  const joins = `FROM appointments a
    JOIN users patient ON patient.id=a.user_id JOIN users doctor ON doctor.id=a.doctor_id
    LEFT JOIN appointment_slots slot ON slot.id=a.slot_id
    LEFT JOIN clinic_visits visit ON visit.appointment_id=a.id`;
  const calendarTime =
    "COALESCE(slot.slot_time, a.created_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh')";
  const where = `WHERE ${calendarTime} >= $1::date::timestamp
    AND ${calendarTime} < ($2::date + INTERVAL '1 day')
    AND ($3::text='' OR a.status=$3)
    AND ($4::text='%%' OR patient.full_name ILIKE $4 OR patient.email ILIKE $4 OR patient.phone ILIKE $4 OR doctor.full_name ILIKE $4 OR a.id::text ILIKE $4)`;
  const params = [filter.from, filter.to, filter.status, search];
  const count = await db.query(
    `SELECT count(*) AS total ${joins} ${where}`,
    params,
  );
  const rows = await db.query(
    `SELECT a.id,a.status,a.created_at AT TIME ZONE 'UTC' AS "createdAt",a.deposit_amount AS "depositAmount",a.cancel_reason AS "cancelReason",
    slot.slot_time AT TIME ZONE 'Asia/Ho_Chi_Minh' AS "slotTime",patient.id AS "patientId",patient.full_name AS "patientName",patient.email AS "patientEmail",patient.phone AS "patientPhone",
    doctor.id AS "doctorId",doctor.full_name AS "doctorName",visit.status AS "visitStatus"
    ${joins} ${where} ORDER BY ${calendarTime} DESC,a.id DESC LIMIT $5 OFFSET $6`,
    [...params, filter.pageSize, (filter.page - 1) * filter.pageSize],
  );
  const iso = (value: Date | string | null) =>
    value == null
      ? null
      : value instanceof Date
        ? value.toISOString()
        : new Date(value).toISOString();
  return {
    items: rows.map((row: Record<string, any>) => ({
      id: row.id,
      status: row.status,
      createdAt: iso(row.createdAt),
      slotTime: iso(row.slotTime),
      depositAmount:
        row.depositAmount == null ? null : Number(row.depositAmount),
      cancelReason: row.cancelReason,
      patient: {
        id: row.patientId,
        fullName: row.patientName,
        email: row.patientEmail,
        phone: row.patientPhone,
      },
      doctor: { id: row.doctorId, fullName: row.doctorName },
      visitStatus: row.visitStatus,
    })),
    total: Number(count[0]?.total ?? 0),
    page: filter.page,
    pageSize: filter.pageSize,
  };
}
