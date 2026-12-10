import test from "node:test";
import assert from "node:assert/strict";
import type { ApiAppointment, ApiAppointmentSlot } from "../api/client.ts";
import {
  partitionPatientAppointments,
  availableRescheduleSlots,
  createRequestSequence,
} from "./patientDashboard.ts";

const now = Date.parse("2026-12-11T00:00:00Z");
const appointment = (id: string, status: string, slotTime?: string) =>
  ({
    id,
    status,
    createdAt: "2026-12-10T00:00:00Z",
    slot: slotTime ? { slotTime } : null,
  }) as ApiAppointment;

test("patient history retains cancelled, completed and unscheduled records", () => {
  const rows = [
    appointment("future", "confirmed", "2026-12-12T00:00:00Z"),
    appointment("cancelled", "cancelled"),
    appointment("completed", "completed", "2026-12-15T00:00:00Z"),
    appointment("missing", "pending"),
    appointment("invalid", "confirmed", "invalid"),
    appointment("past", "confirmed", "2026-12-10T00:00:00Z"),
  ];
  const result = partitionPatientAppointments(rows, now);
  assert.deepEqual(
    result.upcoming.map((a) => a.id),
    ["future"],
  );
  assert.equal(result.past.length, 5);
  assert.deepEqual(
    new Set([...result.upcoming, ...result.past].map((a) => a.id)),
    new Set(rows.map((a) => a.id)),
  );
});

test("rescheduling offers only future available slots belonging to the same doctor", () => {
  const slot = (
    id: string,
    doctorId: string,
    status: string,
    slotTime: string,
  ) => ({ id, doctorId, status, slotTime }) as ApiAppointmentSlot;
  const rows = [
    slot("later", "d", "available", "2026-12-13T00:00:00Z"),
    slot("first", "d", "available", "2026-12-12T00:00:00Z"),
    slot("booked", "d", "booked", "2026-12-12T00:00:00Z"),
    slot("other", "other", "available", "2026-12-12T00:00:00Z"),
    slot("old", "d", "available", "2026-12-10T00:00:00Z"),
    slot("bad", "d", "available", "invalid"),
  ];
  assert.deepEqual(
    availableRescheduleSlots(rows, "d", now).map((s) => s.id),
    ["first", "later"],
  );
});

test("only the latest selected record or doctor response may update the panel", () => {
  const requests = createRequestSequence();
  const first = requests.begin();
  const next = requests.begin();
  assert.equal(requests.isCurrent(first), false);
  assert.equal(requests.isCurrent(next), true);
  requests.invalidate();
  assert.equal(requests.isCurrent(next), false);
});

test("an appointment moves into history when its start time is reached", () => {
  const rows = [appointment("start", "confirmed", "2026-12-11T00:00:00Z")];
  assert.equal(partitionPatientAppointments(rows, now - 1).upcoming.length, 1);
  assert.equal(partitionPatientAppointments(rows, now).upcoming.length, 0);
});
