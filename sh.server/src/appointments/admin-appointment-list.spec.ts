import { BadRequestException } from '@nestjs/common';
import {
  listAdminAppointments,
  normalizeAdminAppointmentFilters,
} from './admin-appointment-list';

describe('admin appointment list', () => {
  it('validates complete real dates, bounded pages, known statuses and literal search input', () => {
    for (const filters of [
      { from: '2026-02-30' },
      { from: '2026-12-12', to: '2026-12-11' },
      { status: 'invented' },
      { page: '0' },
      { page: '2.5' },
      { page: '100001' },
      { q: ['value'] },
      { q: 'a'.repeat(121) },
    ]) {
      expect(() => normalizeAdminAppointmentFilters(filters as any)).toThrow(
        BadRequestException,
      );
    }
    expect(
      normalizeAdminAppointmentFilters({
        from: '2026-12-11',
        to: '2026-12-12',
        page: '2',
        q: '  Patient  ',
      }),
    ).toMatchObject({
      from: '2026-12-11',
      to: '2026-12-12',
      page: 2,
      q: 'Patient',
      pageSize: 20,
    });
  });
  it('binds search and pagination, projects only management fields and keeps total on an empty later page', async () => {
    const db = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ total: '21' }])
        .mockResolvedValueOnce([]),
    };
    const result = await listAdminAppointments(db as any, {
      from: '2026-12-11',
      to: '2026-12-12',
      page: '3',
      q: "O'Hara_%",
    });
    expect(result).toEqual({ items: [], total: 21, page: 3, pageSize: 20 });
    expect(db.query.mock.calls[0][0]).not.toContain("O'Hara");
    expect(db.query.mock.calls[0][1]).toContain("%O'Hara\\_\\%%");
    expect(db.query.mock.calls[1][1].slice(-2)).toEqual([20, 40]);
    const sql = db.query.mock.calls[1][0];
    expect(sql).not.toContain('password_hash');
    expect(sql).not.toContain('symptoms');
    expect(sql).toContain('Asia/Ho_Chi_Minh');
  });
  it('normalizes database amounts and date values without returning internal fields', async () => {
    const db = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ total: '1' }])
        .mockResolvedValueOnce([
          {
            id: 'appointment',
            status: 'confirmed',
            createdAt: new Date('2026-12-10T03:00:00Z'),
            slotTime: new Date('2026-12-11T02:00:00Z'),
            depositAmount: '50000.00',
            cancelReason: null,
            patientId: 'patient',
            patientName: 'Patient',
            patientEmail: 'fixture@example.invalid',
            patientPhone: null,
            doctorId: 'doctor',
            doctorName: 'Doctor',
            visitStatus: 'checked_in',
          },
        ]),
    };
    expect((await listAdminAppointments(db as any, {})).items[0]).toEqual({
      id: 'appointment',
      status: 'confirmed',
      createdAt: '2026-12-10T03:00:00.000Z',
      slotTime: '2026-12-11T02:00:00.000Z',
      depositAmount: 50000,
      cancelReason: null,
      patient: {
        id: 'patient',
        fullName: 'Patient',
        email: 'fixture@example.invalid',
        phone: null,
      },
      doctor: { id: 'doctor', fullName: 'Doctor' },
      visitStatus: 'checked_in',
    });
  });
});
