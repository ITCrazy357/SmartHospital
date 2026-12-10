import React, { useEffect, useRef, useState } from "react";
import {
  api,
  type ApiAppointment,
  type ApiAppointmentSlot,
} from "../api/client";
import {
  availableRescheduleSlots,
  createRequestSequence,
} from "../utils/patientDashboard";

interface PatientAppointmentToolsProps {
  appointments: ApiAppointment[];
  loading: boolean;
  onChanged: (appointment: ApiAppointment) => void;
}

export function PatientAppointmentTools({
  appointments,
  loading,
  onChanged,
}: PatientAppointmentToolsProps) {
  const [selected, setSelected] = useState<ApiAppointment | null>(null);
  const [slots, setSlots] = useState<ApiAppointmentSlot[]>([]);
  const [slotId, setSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const requests = useRef(createRequestSequence());
  const submitting = useRef(false);
  useEffect(() => () => requests.current.invalidate(), []);

  const select = async (a: ApiAppointment) => {
    if (submitting.current) return;
    const request = requests.current.begin();
    setSelected(a);
    setSlots([]);
    setSlotId("");
    setReason("");
    setError("");
    setSuccess("");
    setSlotsLoading(true);
    try {
      const rows = await api.getDoctorSlots(
        a.doctorId,
        new Date().toISOString(),
      );
      if (requests.current.isCurrent(request))
        setSlots(availableRescheduleSlots(rows, a.doctorId));
    } catch (e) {
      if (requests.current.isCurrent(request))
        setError(e instanceof Error ? e.message : "Không tải được ca khám");
    } finally {
      if (requests.current.isCurrent(request)) setSlotsLoading(false);
    }
  };
  const close = () => {
    if (submitting.current) return;
    requests.current.invalidate();
    setSelected(null);
    setSlots([]);
    setSlotId("");
    setError("");
    setSlotsLoading(false);
  };
  const move = async () => {
    const slot = slots.find((s) => s.id === slotId);
    if (!selected || !slot || !reason.trim() || submitting.current) return;
    if (Date.parse(slot.slotTime) <= Date.now()) {
      setError("Ca khám đã qua. Vui lòng tải lại ca mới.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await api.rescheduleAppointment(selected.id, slotId, reason.trim());
      onChanged({ ...selected, slotId, slot: { slotTime: slot.slotTime } });
      setSelected(null);
      setSlots([]);
      setSlotId("");
      setSuccess("Đã đổi lịch khám. Tiền cọc được giữ nguyên.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đổi được lịch");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <section
      className="rounded-xl border bg-white p-4 space-y-3"
      aria-busy={busy}
    >
      <h2 className="font-bold">Tiếp tục thanh toán / đổi lịch</h2>
      {success && (
        <p role="status" className="text-emerald-700">
          {success}
        </p>
      )}
      {loading ? (
        <p role="status">Đang tải lịch khám…</p>
      ) : appointments.length === 0 ? (
        <p className="text-sm text-slate-500">
          Chưa có lịch khám trong trang này.
        </p>
      ) : (
        appointments.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap gap-3 items-center border-b py-2"
          >
            <span className="flex-1">
              {a.doctor?.fullName ?? "Bác sĩ"} ·{" "}
              {a.slot
                ? new Date(a.slot.slotTime).toLocaleString("vi-VN")
                : "Chưa có giờ khám"}
            </span>
            <a
              className="text-primary underline"
              href={`?view=booking-success&appointmentId=${encodeURIComponent(a.id)}`}
            >
              {a.status === "pending"
                ? "Tiếp tục thanh toán"
                : "Trạng thái thanh toán"}
            </a>
            {a.status === "confirmed" &&
              a.slot &&
              Date.parse(a.slot.slotTime) > Date.now() && (
                <button
                  type="button"
                  className="border rounded-lg p-2 disabled:opacity-50"
                  disabled={busy}
                  onClick={() => void select(a)}
                >
                  Đổi lịch
                </button>
              )}
          </div>
        ))
      )}
      {selected && (
        <div className="rounded-xl bg-slate-50 p-3 space-y-3">
          <p className="font-medium">
            Chọn ca mới của {selected.doctor?.fullName ?? "bác sĩ"}. Tiền cọc
            giữ nguyên.
          </p>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          {slotsLoading ? (
            <p role="status">Đang tải ca khám…</p>
          ) : slots.length === 0 && !error ? (
            <p>
              Chưa có ca khám trống. Bạn có thể tải lại hoặc liên hệ phòng khám.
            </p>
          ) : null}
          <label className="block">
            Ca mới
            <select
              className="block border rounded-lg p-2 w-full"
              value={slotId}
              disabled={busy || slotsLoading}
              onChange={(e) => setSlotId(e.target.value)}
            >
              <option value="">Chọn giờ</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {new Date(s.slotTime).toLocaleString("vi-VN")}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Lý do
            <input
              className="block border rounded-lg p-2 w-full"
              value={reason}
              disabled={busy}
              maxLength={1000}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="border rounded-lg p-2"
              disabled={busy || slotsLoading || !slotId || !reason.trim()}
              onClick={() => void move()}
            >
              {busy ? "Đang đổi lịch…" : "Xác nhận đổi lịch"}
            </button>
            <button
              type="button"
              disabled={busy || slotsLoading}
              onClick={() => void select(selected)}
            >
              Tải lại ca
            </button>
            <button type="button" disabled={busy} onClick={close}>
              Đóng
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
