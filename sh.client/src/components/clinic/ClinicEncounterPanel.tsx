import React, { useRef, useState } from "react";
import {
  clinicApi,
  type ClinicDetail,
  type ClinicEncounter,
} from "../../api/clinic";
import { ApiRequestError } from "../../api/client";
import { clinicDate } from "../../utils/doctor-workflow";
import {
  encounterEditable,
  encounterForm,
  encounterPayload,
  VITAL_FIELDS,
  vitalDescription,
} from "./encounter-workflow";
import {
  buttonClass,
  dateVN,
  ErrorMessage,
  Field,
  inputClass,
  labelStatus,
  printClinic,
  printableStyle,
  secondaryClass,
} from "./clinic-ui";

export function ClinicEncounterPanel({
  detail,
  role,
  onSaved,
  onReload,
  onBusyChange,
}: {
  detail: ClinicDetail;
  role: string;
  onSaved: () => void;
  onReload?: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [form, setForm] = useState(() => encounterForm(detail));
  const {
    symptoms,
    diagnosis,
    treatment,
    notes,
    followUp,
    measurements,
    reason,
  } = form;
  const field =
    (
      name:
        | "symptoms"
        | "diagnosis"
        | "treatment"
        | "notes"
        | "followUp"
        | "reason",
    ) =>
    (value: string) =>
      setForm((current) => ({ ...current, [name]: value }));
  const setSymptoms = field("symptoms"),
    setDiagnosis = field("diagnosis"),
    setTreatment = field("treatment"),
    setNotes = field("notes"),
    setFollowUp = field("followUp"),
    setReason = field("reason");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [awaitingRefresh, setAwaitingRefresh] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = encounterEditable(role, detail.visit.status);
  const locked = busy || awaitingRefresh;
  const save = async (finalize: boolean) => {
    if (busyRef.current || awaitingRefresh || !canEdit) return;
    setError(null);
    setConflict(false);
    let payload: ReturnType<typeof encounterPayload>;
    try {
      payload = encounterPayload(detail, form, finalize, role);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kiểm tra nội dung hồ sơ.");
      return;
    }
    if (
      finalize &&
      !window.confirm(
        "Xác nhận kết quả khám và hoàn tất ca? Mọi thay đổi tiếp theo sẽ được lưu thành phiên bản mới.",
      )
    )
      return;
    setBusy(true);
    busyRef.current = true;
    onBusyChange?.(true);
    try {
      const saved = await clinicApi.encounter(detail.visit.id, payload);
      setSavedMessage(
        `Đã lưu ${finalize ? "hồ sơ xác nhận" : "bản nháp"}, phiên bản ${saved.version}. Đang tải dữ liệu mới.`,
      );
      setAwaitingRefresh(true);
      setReason("");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không lưu được hồ sơ");
      setConflict(e instanceof ApiRequestError && e.statusCode === 409);
    } finally {
      busyRef.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  };
  return (
    <div className="space-y-4">
      <ErrorMessage message={error} />
      {savedMessage && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
        >
          {savedMessage}
        </p>
      )}
      {(awaitingRefresh || conflict) && (
        <button
          type="button"
          className={secondaryClass}
          disabled={busy}
          onClick={() => (onReload ?? onSaved)()}
        >
          {awaitingRefresh
            ? "Thử tải lại hồ sơ đã lưu"
            : "Bỏ nội dung chưa lưu và tải lại hồ sơ"}
        </button>
      )}
      {canEdit ? (
        <fieldset
          disabled={locked}
          className="space-y-4 rounded-2xl border border-slate-200 p-4"
        >
          <h3 className="font-bold">
            Hồ sơ khám —{" "}
            {detail.encounter
              ? `${labelStatus(detail.encounter.status)}, phiên bản ${detail.encounter.version}`
              : "Chưa có bản nháp"}
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {VITAL_FIELDS.map(({ key, label, unit, step, min, max }) => (
              <Field key={key} label={`${label} (${unit})`}>
                <input
                  type="number"
                  step={step}
                  min={min}
                  max={max}
                  className={inputClass}
                  value={measurements[key] ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      measurements: {
                        ...current.measurements,
                        [key]: e.target.value,
                      },
                    }))
                  }
                  disabled={locked}
                />
              </Field>
            ))}
          </div>
          <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <strong>Dị ứng:</strong>{" "}
            {detail.patient.allergies || "Chưa ghi nhận"}
            <br />
            <strong>Tiền sử:</strong>{" "}
            {detail.patient.medical_history || "Chưa ghi nhận"}
          </div>
          {(
            [
              ["Triệu chứng", symptoms, setSymptoms],
              ["Chẩn đoán", diagnosis, setDiagnosis],
              ["Điều trị / hướng dẫn", treatment, setTreatment],
              ["Ghi chú", notes, setNotes],
            ] as const
          ).map(([label, value, setter]) => (
            <Field key={label} label={label}>
              <textarea
                maxLength={4000}
                rows={3}
                className={inputClass}
                value={value}
                onChange={(e) => setter(e.target.value)}
                disabled={locked}
              />
            </Field>
          ))}
          <Field label="Ngày tái khám (do bác sĩ xác nhận)">
            <input
              type="date"
              min={clinicDate()}
              className={inputClass}
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              disabled={locked}
            />
          </Field>
          <Field label="Lý do lưu / chỉnh sửa">
            <input
              className={inputClass}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: kết quả khám ban đầu, bổ sung kết quả..."
              disabled={locked}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {detail.encounter?.status !== "final" && (
              <button
                className={secondaryClass}
                disabled={locked || !reason.trim()}
                onClick={() => void save(false)}
              >
                Lưu bản nháp
              </button>
            )}
            <button
              className={buttonClass}
              disabled={locked || !reason.trim() || !diagnosis.trim()}
              onClick={() => void save(true)}
            >
              {busy
                ? "Đang lưu…"
                : detail.encounter?.status === "final"
                  ? "Xác nhận bản bổ sung"
                  : "Xác nhận và hoàn tất ca"}
            </button>
          </div>
        </fieldset>
      ) : !detail.encounter && !detail.legacyMedicalRecord ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          {["doctor", "admin"].includes(role)
            ? "Bắt đầu khám để nhập hồ sơ. Ca chưa có kết quả được xác nhận."
            : "Chưa có kết quả khám được bác sĩ xác nhận."}
        </p>
      ) : null}
      {!detail.encounter && detail.legacyMedicalRecord && (
        <section className="rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="font-bold">Kết quả khám đã lưu</h3>
          <p className="text-xs text-slate-500">
            Hồ sơ khám liên kết, phiên bản {detail.medicalRecordVersion}. Chưa
            có phiếu kết quả cấu trúc.
          </p>
          <EncounterContents record={detail.legacyMedicalRecord} />
        </section>
      )}
      {detail.encounter?.status === "final" && (
        <>
          <button
            className={secondaryClass}
            onClick={() => printClinic("encounter")}
          >
            In kết quả khám
          </button>
          {printableStyle()}
          <article className="clinic-print-encounter space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-xl font-bold">Phiếu kết quả khám</h3>
            <p>
              <strong>{detail.patient.full_name}</strong> ·{" "}
              {detail.patient.patient_code}
            </p>
            <p>Bác sĩ: {detail.visit.doctor_name}</p>
            <p>
              Ca khám: {dateVN(detail.visit.scheduled_at)} · Hồ sơ phiên bản{" "}
              {detail.encounter.version}
            </p>
            <p className="whitespace-pre-wrap">
              <strong>Triệu chứng:</strong> {detail.encounter.symptoms || "—"}
            </p>
            <p className="whitespace-pre-wrap">
              <strong>Chẩn đoán:</strong> {detail.encounter.diagnosis || "—"}
            </p>
            <p className="whitespace-pre-wrap">
              <strong>Điều trị / hướng dẫn:</strong>{" "}
              {detail.encounter.treatment || "—"}
            </p>
            <p className="whitespace-pre-wrap">
              <strong>Ghi chú:</strong> {detail.encounter.notes || "—"}
            </p>
            <p>
              <strong>Chỉ số khám:</strong>{" "}
              {Object.entries(detail.encounter.vitals)
                .map(([k, v]) => vitalDescription(k, v))
                .join(" · ") || "Chưa ghi nhận"}
            </p>
            {detail.encounter.follow_up_date && (
              <p>
                <strong>Tái khám:</strong>{" "}
                {new Date(detail.encounter.follow_up_date).toLocaleDateString(
                  "vi-VN",
                  { timeZone: "Asia/Ho_Chi_Minh" },
                )}
              </p>
            )}
            <p className="text-xs text-slate-500">
              Xác nhận lúc {dateVN(detail.encounter.updated_at)}. Phiếu kết quả
              lấy từ hồ sơ được bác sĩ xác nhận.
            </p>
          </article>
        </>
      )}
      {detail.revisions.length > 0 && (
        <details className="rounded-xl border p-3">
          <summary className="cursor-pointer font-semibold">
            Lịch sử chỉnh sửa ({detail.revisions.length})
          </summary>
          <div className="mt-3 space-y-3">
            {detail.revisions.map((r) => (
              <details
                key={r.id}
                className="rounded-lg bg-slate-50 p-3 text-sm"
              >
                <summary>
                  Phiên bản {r.version} · {r.changed_by_name} ·{" "}
                  {dateVN(r.created_at)}
                </summary>
                <p>Lý do: {r.reason}</p>
                <p>Trạng thái: {labelStatus(r.snapshot.status)}</p>
                <EncounterContents record={r.snapshot} />
              </details>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function EncounterContents({
  record,
}: {
  record: Pick<
    ClinicEncounter,
    "symptoms" | "diagnosis" | "treatment" | "notes"
  > &
    Partial<Pick<ClinicEncounter, "vitals" | "follow_up_date">>;
}) {
  return (
    <div className="space-y-2 text-sm">
      {(
        [
          ["Triệu chứng", record.symptoms],
          ["Chẩn đoán", record.diagnosis],
          ["Điều trị / hướng dẫn", record.treatment],
          ["Ghi chú", record.notes],
        ] as const
      ).map(([label, value]) => (
        <p key={label} className="whitespace-pre-wrap">
          <strong>{label}:</strong> {value || "Chưa ghi nhận"}
        </p>
      ))}
      {record.vitals && (
        <p>
          <strong>Chỉ số khám:</strong>{" "}
          {Object.entries(record.vitals)
            .map(([key, value]) => vitalDescription(key, value))
            .join(" · ") || "Chưa ghi nhận"}
        </p>
      )}
      {record.follow_up_date && (
        <p>
          <strong>Tái khám:</strong>{" "}
          {new Date(record.follow_up_date).toLocaleDateString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
          })}
        </p>
      )}
    </div>
  );
}
