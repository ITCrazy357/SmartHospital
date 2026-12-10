import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseInitialBookingSlot } from './bookingSelection.ts';
import { groupSlotsByDate, formatSlotTime } from './appointmentSlots.ts';
import type { ApiAppointmentSlot } from '../api/client';

test('waitlist booking selects only its offered, still available slot for the same doctor', () => {
  const slot = { id: 'offered', doctorId: 'doctor', slotTime: '2030-01-07T18:30:00Z', status: 'available' } as const;
  assert.equal(chooseInitialBookingSlot([slot], 'doctor', 'offered', new Date('2030-01-01')).slot?.id, 'offered');
  for (const invalid of [{ ...slot, status: 'booked' }, { ...slot, doctorId: 'other' }, { ...slot, slotTime: 'invalid' }] as ApiAppointmentSlot[]) {
    assert.equal(chooseInitialBookingSlot([invalid], 'doctor', 'offered', new Date('2030-01-01')).slot, null);
  }
  assert.equal(chooseInitialBookingSlot([slot], 'doctor', 'offered', new Date('2031-01-01')).unavailable, true);
});
test('booking calendar and times follow Vietnam clinic day instead of UTC date', () => {
  const slot: ApiAppointmentSlot = { id: 'offered', doctorId: 'doctor', slotTime: '2030-01-07T18:30:00Z', status: 'available' };
  assert.equal(groupSlotsByDate([slot])['2030-01-08'][0].id, 'offered');
  assert.match(formatSlotTime(slot.slotTime), /01:30/);
});
