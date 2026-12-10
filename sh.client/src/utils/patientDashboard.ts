import type { ApiAppointment, ApiAppointmentSlot } from "../api/client";

export function partitionPatientAppointments(
  rows: ApiAppointment[],
  now = Date.now(),
) {
  const timestamp = (a: ApiAppointment) =>
    a.slot?.slotTime ? Date.parse(a.slot.slotTime) : NaN;
  const upcoming: ApiAppointment[] = [],
    past: ApiAppointment[] = [];
  for (const a of rows) {
    if (
      ["pending", "confirmed"].includes(a.status.toLowerCase()) &&
      timestamp(a) > now
    )
      upcoming.push(a);
    else past.push(a);
  }
  upcoming.sort((a, b) => timestamp(a) - timestamp(b));
  past.sort(
    (a, b) =>
      (timestamp(b) || Date.parse(b.createdAt) || 0) -
      (timestamp(a) || Date.parse(a.createdAt) || 0),
  );
  return { upcoming, past };
}

export function availableRescheduleSlots(
  rows: ApiAppointmentSlot[],
  doctorId: string,
  now = Date.now(),
) {
  return rows
    .filter(
      (s) =>
        s.doctorId === doctorId &&
        s.status === "available" &&
        Date.parse(s.slotTime) > now,
    )
    .sort((a, b) => Date.parse(a.slotTime) - Date.parse(b.slotTime));
}

export function createRequestSequence() {
  let generation = 0;
  return {
    begin: () => ++generation,
    isCurrent: (token: number) => token === generation,
    invalidate: () => {
      generation++;
    },
  };
}
