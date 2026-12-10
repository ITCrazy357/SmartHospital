import type { ApiAppointmentSlot } from '../api/client';

export function chooseInitialBookingSlot(slots: ApiAppointmentSlot[], doctorId: string, offeredId?: string | null, now = new Date()) {
  const slot = offeredId ? slots.find(s => s.id === offeredId && s.doctorId === doctorId && s.status === 'available' && Date.parse(s.slotTime) > now.getTime()) ?? null : null;
  return { slot, unavailable: Boolean(offeredId && !slot) };
}
