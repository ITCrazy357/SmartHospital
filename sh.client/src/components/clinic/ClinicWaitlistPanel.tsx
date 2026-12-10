import React, { useEffect, useRef, useState } from "react";
import { api, type ApiAppointmentSlot } from "../../api/client";
import {
  availableRescheduleSlots,
  createRequestSequence,
} from "../../utils/patientDashboard";
import {
  canBookOwnWaitlist,
  followupRegistrationDate,
} from "../../utils/clinicPatientWorkflows";
import {
  clinicApi,
  type ClinicDoctor,
  type ClinicFollowup,
  type ClinicPatient,
  type ClinicWaitlist,
} from "../../api/clinic";
import {
  buttonClass,
  dateVN,
  dayVN,
  Empty,
  ErrorMessage,
  Field,
  inputClass,
  labelStatus,
  secondaryClass,
} from "./clinic-ui";

export function ClinicWaitlistPanel({
  role,
  userId,
  onBookWaitlist,
}: {
  role: string;
  userId?: string;
  onBookWaitlist?: (doctorId: string, slotId: string) => void;
}) {
  const [rows, setRows] = useState<ClinicWaitlist[]>([]);
  const [followUps, setFollowUps] = useState<ClinicFollowup[]>([]);
  const [patients, setPatients] = useState<ClinicPatient[]>([]);
  const [doctors, setDoctors] = useState<ClinicDoctor[]>([]);
  const [patient, setPatient] = useState("");
  const [doctor, setDoctor] = useState("");
  const [date, setDate] = useState(dayVN());
  const [note, setNote] = useState("");
  const [patientQuery, setPatientQuery] = useState("");
  const [offering, setOffering] = useState<ClinicWaitlist | null>(null);
  const [slots, setSlots] = useState<ApiAppointmentSlot[]>([]);
  const [slotId, setSlotId] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<Record<string, string>>({});
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [patientLoading, setPatientLoading] = useState(false);
  const slotRequests = useRef(createRequestSequence());
  const patientRequests = useRef(createRequestSequence());
  const pending = useRef(false);
  const mounted = useRef(false);
  const registrationForm = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const canManage = ["admin", "receptionist"].includes(role);
  const canAdd = canManage || role === "user";
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      slotRequests.current.invalidate();
      patientRequests.current.invalidate();
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadErrors({});
    const load = async <T,>(
      name: string,
      work: Promise<T>,
      apply: (value: T) => void,
    ) => {
      try {
        const value = await work;
        if (!cancelled) apply(value);
      } catch (e) {
        if (!cancelled)
          setLoadErrors((previous) => ({
            ...previous,
            [name]: e instanceof Error ? e.message : "Không tải được dữ liệu",
          }));
      }
    };
    Promise.all([
      load("Danh sách chờ", clinicApi.waitlist(), setRows),
      load("Tái khám", clinicApi.followUps(), setFollowUps),
      ...(canAdd
        ? [
            load("Bệnh nhân", clinicApi.patients(), setPatients),
            load("Bác sĩ", clinicApi.doctors(), setDoctors),
          ]
        : []),
    ]).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [refresh, role]);
  const action = async (fn: () => Promise<unknown>) => {
    if (pending.current || loading) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      if (mounted.current) setRefresh((r) => r + 1);
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Không thực hiện được");
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const offer = async (row: ClinicWaitlist) => {
    if (pending.current) return;
    const request = slotRequests.current.begin();
    setError(null);
    setSlots([]);
    setSlotsError(null);
    setSlotsLoading(true);
    setSlotId("");
    setOffering(row);
    try {
      const available = await api.getDoctorSlots(row.doctor_id, dayVN());
      if (mounted.current && slotRequests.current.isCurrent(request))
        setSlots(availableRescheduleSlots(available, row.doctor_id));
    } catch (e) {
      if (mounted.current && slotRequests.current.isCurrent(request))
        setSlotsError(
          e instanceof Error ? e.message : "Không tải được khung giờ",
        );
    } finally {
      if (mounted.current && slotRequests.current.isCurrent(request))
        setSlotsLoading(false);
    }
  };
  return (
    <div className="space-y-6">
      <ErrorMessage message={error} />
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}
      {loading && (
        <p role="status">Đang tải dữ liệu tái khám / danh sách chờ…</p>
      )}
      {Object.entries(loadErrors).map(([section, message]) => (
        <ErrorMessage key={section} message={`${section}: ${message}`} />
      ))}
      <button
        className={secondaryClass}
        disabled={busy || loading}
        onClick={() => setRefresh((r) => r + 1)}
      >
        Tải lại tái khám / danh sách chờ
      </button>
      <section className="space-y-3">
        <h3 className="font-bold">Lịch tái khám đã được bác sĩ xác nhận</h3>
        {loading || loadErrors["Tái khám"] ? null : !followUps.length ? (
          <Empty>Chưa có đề nghị tái khám.</Empty>
        ) : (
          followUps.map((f) => (
            <div
              key={f.visit_id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
            >
              <div>
                <strong>{f.patient_name}</strong>
                <p className="text-sm text-slate-600">
                  {f.patient_code} · {f.doctor_name} · Ngày tái khám:{" "}
                  {f.follow_up_date.slice(0, 10)}
                </p>
              </div>
              {canAdd && (
                <button
                  className={secondaryClass}
                  disabled={busy || loading}
                  onClick={() => {
                    setPatient(f.patient_id);
                    setDoctor(f.doctor_id);
                    setDate(
                      followupRegistrationDate(f.follow_up_date, dayVN()),
                    );
                    setNote(
                      "Đăng ký theo mốc tái khám đã được bác sĩ xác nhận",
                    );
                    registrationForm.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                  }}
                >
                  Đưa vào danh sách chờ
                </button>
              )}
            </div>
          ))
        )}
      </section>
      {canAdd && (
        <form
          ref={registrationForm}
          className="space-y-3 rounded-2xl border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (date < dayVN()) {
              setError("Ngày mong muốn phải từ hôm nay trở đi.");
              return;
            }
            void action(async () => {
              await clinicApi.addWaitlist({
                patientId: patient,
                doctorId: doctor,
                preferredDate: date,
                note,
              });
              setNote("");
              setNotice("Đã thêm yêu cầu chờ. Chưa đặt lịch hoặc thu tiền.");
            });
          }}
        >
          <h3 className="font-bold">Đăng ký chờ khung giờ / tái khám</h3>
          <fieldset
            disabled={
              busy ||
              loading ||
              Boolean(loadErrors["Bệnh nhân"] || loadErrors["Bác sĩ"])
            }
            className="space-y-3 min-w-0"
          >
            <div className="flex gap-2">
              <input
                aria-label="Tìm bệnh nhân đăng ký chờ"
                className={inputClass}
                placeholder="Tìm bệnh nhân"
                value={patientQuery}
                onChange={(e) => setPatientQuery(e.target.value)}
              />
              <button
                type="button"
                className={secondaryClass}
                disabled={busy || patientLoading}
                onClick={async () => {
                  if (pending.current) return;
                  const request = patientRequests.current.begin();
                  setPatientLoading(true);
                  setPatient("");
                  try {
                    const found = await clinicApi.patients(patientQuery);
                    if (
                      mounted.current &&
                      patientRequests.current.isCurrent(request)
                    )
                      setPatients(found);
                  } catch (e) {
                    if (
                      mounted.current &&
                      patientRequests.current.isCurrent(request)
                    )
                      setError(
                        e instanceof Error
                          ? e.message
                          : "Không tìm được bệnh nhân",
                      );
                  } finally {
                    if (
                      mounted.current &&
                      patientRequests.current.isCurrent(request)
                    )
                      setPatientLoading(false);
                  }
                }}
              >
                {patientLoading ? "Đang tìm…" : "Tìm"}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Bệnh nhân">
                <select
                  required
                  className={inputClass}
                  value={patient}
                  disabled={patientLoading}
                  onChange={(e) => setPatient(e.target.value)}
                >
                  <option value="">Chọn bệnh nhân</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} · {p.patient_code}
                    </option>
                  ))}
                  {patient && !patients.some((p) => p.id === patient) && (
                    <option value={patient}>
                      {followUps.find((f) => f.patient_id === patient)
                        ?.patient_name ?? "Bệnh nhân tái khám"}
                    </option>
                  )}
                </select>
              </Field>
              <Field label="Bác sĩ">
                <select
                  required
                  className={inputClass}
                  value={doctor}
                  onChange={(e) => setDoctor(e.target.value)}
                >
                  <option value="">Chọn bác sĩ</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Ngày mong muốn">
                <input
                  required
                  type="date"
                  min={dayVN()}
                  className={inputClass}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Ghi chú">
              <textarea
                maxLength={1000}
                className={inputClass}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <button
              className={buttonClass}
              disabled={busy || patientLoading || !patient || !doctor}
            >
              Đăng ký chờ
            </button>
          </fieldset>
        </form>
      )}
      <section className="space-y-3">
        <h3 className="font-bold">Danh sách chờ</h3>
        {loading || loadErrors["Danh sách chờ"] ? null : !rows.length ? (
          <Empty>Chưa có yêu cầu chờ.</Empty>
        ) : (
          rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-xl border p-4">
              <strong>
                {row.patient_name} · {labelStatus(row.status)}
              </strong>
              <p className="text-sm text-slate-600">
                {row.doctor_name} · Ngày mong muốn:{" "}
                {row.preferred_date.slice(0, 10)}
              </p>
              {row.note && <p className="text-sm">{row.note}</p>}
              {row.slot_time && (
                <p className="text-sm font-medium">
                  Khung giờ đề nghị: {dateVN(row.slot_time)}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {canManage && ["waiting", "offered"].includes(row.status) && (
                  <button
                    className={secondaryClass}
                    disabled={busy}
                    onClick={() => void offer(row)}
                  >
                    Đề nghị khung giờ
                  </button>
                )}
                {(canManage || role === "user") && row.status === "offered" && (
                  <button
                    className={buttonClass}
                    disabled={busy}
                    onClick={() => {
                      if (
                        !window.confirm(
                          "Xác nhận bệnh nhân đồng ý khung giờ? Bạn vẫn cần hoàn tất bước đặt lịch để giữ chỗ.",
                        )
                      )
                        return;
                      void action(async () => {
                        const confirmed = await clinicApi.confirmWaitlist(
                          row.id,
                        );
                        setNotice(
                          "Đã ghi nhận đồng ý. Khung giờ chưa được giữ; hoàn tất đặt lịch và thanh toán theo luồng thông thường.",
                        );
                        if (
                          canBookOwnWaitlist(role, userId, {
                            ...row,
                            ...confirmed,
                          }) &&
                          onBookWaitlist
                        )
                          onBookWaitlist(
                            confirmed.doctor_id,
                            confirmed.offered_slot_id,
                          );
                      });
                    }}
                  >
                    Đồng ý khung giờ
                  </button>
                )}
                {canBookOwnWaitlist(role, userId, row) &&
                  onBookWaitlist &&
                  row.offered_slot_id && (
                    <button
                      className={buttonClass}
                      disabled={busy || loading}
                      onClick={() =>
                        onBookWaitlist(row.doctor_id, row.offered_slot_id!)
                      }
                    >
                      Tiếp tục đặt lịch
                    </button>
                  )}
                {role === "user" &&
                  row.status === "confirmed" &&
                  row.patient_user_id !== userId && (
                    <p className="text-sm text-slate-600">
                      Bạn đang đại diện bệnh nhân này. Liên hệ tiếp đón để giữ
                      đúng ca cho người bệnh; luồng đặt lịch trực tuyến chỉ dành
                      cho tài khoản chính chủ.
                    </p>
                  )}
                {role === "user" &&
                  row.status === "confirmed" &&
                  row.patient_user_id === userId &&
                  !canBookOwnWaitlist(role, userId, row) && (
                    <p className="text-sm text-amber-700">
                      Khung giờ đề nghị đã qua hoặc không còn hợp lệ. Liên hệ
                      tiếp đón để được đề nghị giờ mới.
                    </p>
                  )}
                {(canManage || role === "user") &&
                  row.status !== "cancelled" && (
                    <button
                      className={secondaryClass}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm("Hủy yêu cầu chờ này?"))
                          void action(() => clinicApi.cancelWaitlist(row.id));
                      }}
                    >
                      Hủy yêu cầu
                    </button>
                  )}
              </div>
            </article>
          ))
        )}
      </section>
      {offering && (
        <section className="space-y-3 rounded-2xl border border-primary bg-primary/5 p-4">
          <h3 className="font-bold">Đề nghị giờ cho {offering.patient_name}</h3>
          <ErrorMessage message={slotsError} />
          {slotsLoading ? (
            <p role="status">Đang tải khung giờ trống…</p>
          ) : !slots.length && !slotsError ? (
            <p>Chưa có ca trống trong khoảng hiện tại.</p>
          ) : null}
          <button
            className={secondaryClass}
            disabled={busy || slotsLoading}
            onClick={() => void offer(offering)}
          >
            Tải lại giờ trống
          </button>
          <Field label="Khung giờ còn trống">
            <select
              className={inputClass}
              value={slotId}
              disabled={busy || slotsLoading || Boolean(slotsError)}
              onChange={(e) => setSlotId(e.target.value)}
            >
              <option value="">Chọn khung giờ</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {dateVN(s.slotTime)}
                </option>
              ))}
            </select>
          </Field>
          <p className="text-sm text-slate-600">
            Khung giờ chỉ được đề nghị, không tự đặt hoặc tự thu tiền.
          </p>
          <div className="flex gap-2">
            <button
              className={buttonClass}
              disabled={busy || slotsLoading || !slotId || Boolean(slotsError)}
              onClick={() =>
                void action(async () => {
                  if (
                    !availableRescheduleSlots(slots, offering.doctor_id).some(
                      (s) => s.id === slotId,
                    )
                  )
                    throw new Error(
                      "Ca đã qua hoặc không còn khả dụng. Vui lòng tải lại giờ trống.",
                    );
                  await clinicApi.offerWaitlist(offering.id, slotId);
                  setOffering(null);
                  setNotice(
                    "Đã gửi đề nghị giờ trong ứng dụng. Chưa giữ ca hoặc thu tiền.",
                  );
                })
              }
            >
              Gửi đề nghị trong ứng dụng
            </button>
            <button
              className={secondaryClass}
              disabled={busy}
              onClick={() => {
                slotRequests.current.invalidate();
                setOffering(null);
                setSlots([]);
                setSlotsLoading(false);
              }}
            >
              Đóng
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
