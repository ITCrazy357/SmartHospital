import { CalendarClock, CalendarPlus, Info, Plus, Trash2 } from "lucide-react";
import React, { useEffect, useState, useRef } from "react";
import { api, request, type ApiAuthUser } from "../api/client";
import { createLatestRequest } from "../utils/doctor-workflow";
type Rule = {
  weekday: number;
  startTime: string;
  endTime: string;
  intervalMinutes: number;
};
type Plan = {
  rules: Rule[];
  exceptions: { workDate: string; closed: boolean; reason: string }[];
  version: string;
  isLocked: boolean;
};
type Preview = {
  expectedVersion: string;
  bookedConflicts: number;
  slotsToClose: number;
  slotsToOpen: number;
};
export function ScheduleManager() {
  const [doctors, setDoctors] = useState<ApiAuthUser[]>([]),
    [doctorId, setDoctorId] = useState(""),
    [plan, setPlan] = useState<Plan | null>(null),
    [rules, setRules] = useState<Rule[]>([]),
    [preview, setPreview] = useState<Preview | null>(null);
  const [date, setDate] = useState(""),
    [reason, setReason] = useState(""),
    [closed, setClosed] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const busyRef = useRef(false);
  const planRequest = useRef(createLatestRequest());
  const currentDoctor = useRef(doctorId);
  currentDoctor.current = doctorId;
  const [exceptionPreview, setExceptionPreview] = useState<Preview | null>(
      null,
    ),
    [exceptionConfirmed, setExceptionConfirmed] = useState(false);
  const [usersRetry, setUsersRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    api
      .getAdminUsers("doctor")
      .then((rows) => {
        if (!cancelled) setDoctors(rows);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [usersRetry]);
  const load = async () => {
    if (!doctorId || doctorId !== currentDoctor.current) return;
    setLoading(true);
    setError("");
    await planRequest.current.run(
      () => request<Plan>(`/admin/schedules/${doctorId}`),
      {
        success: (p) => {
          setPlan(p);
          setRules(p.rules);
          setPreview(null);
          setConfirmed(false);
          setExceptionPreview(null);
          setExceptionConfirmed(false);
        },
        failure: (e) =>
          setError(e instanceof Error ? e.message : "Không tải được lịch"),
        finish: () => setLoading(false),
      },
    );
  };
  useEffect(() => {
    if (!doctorId) {
      setLoading(false);
      return;
    }
    void load();
    return () => planRequest.current.invalidate();
  }, [doctorId]);
  const action = async (fn: () => Promise<unknown>) => {
    if (busyRef.current || loading) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không cập nhật được lịch");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const update = (index: number, patch: Partial<Rule>) => {
    setRules((r) => r.map((x, i) => (i === index ? { ...x, ...patch } : x)));
    setPreview(null);
    setConfirmed(false);
  };
  return (
    <section className="workspace-card">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-4 py-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <CalendarClock size={22} aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-tight">Ca làm việc</h2>
            <p className="mt-1 text-sm text-slate-600">
              Khung giờ định kỳ và ngoại lệ theo ngày
            </p>
          </div>
        </div>
        <label className="block w-full max-w-xs text-sm font-medium">
          Bác sĩ
          <select
            className="workspace-control mt-1"
            value={doctorId}
            disabled={busy}
            onChange={(e) => {
              setDoctorId(e.target.value);
              setPlan(null);
              setRules([]);
              setPreview(null);
              setConfirmed(false);
              setExceptionPreview(null);
              setExceptionConfirmed(false);
              setDate("");
              setReason("");
              setError("");
            }}
          >
            <option value="">Chọn bác sĩ</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fullName}
                {d.isLocked ? " (đang khóa)" : ""}
              </option>
            ))}
          </select>
        </label>
      </header>
      <div className="space-y-4 p-4 sm:p-6">
        {!doctorId && !error && (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-600">
            Chọn bác sĩ để xem và chỉnh sửa ca làm việc.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {error}{" "}
            <button
              type="button"
              className="ml-2 underline"
              disabled={busy || loading}
              onClick={() => {
                setError("");
                if (doctorId) void load();
                else setUsersRetry((value) => value + 1);
              }}
            >
              Thử tải lại
            </button>
          </p>
        )}
        {loading && <p role="status">Đang tải lịch làm việc…</p>}
        {plan && (
          <fieldset
            disabled={busy || loading}
            className="min-w-0 space-y-4 disabled:opacity-70"
          >
            <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              <Info
                size={17}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden
              />
              Xem trước ảnh hưởng và xử lý ca đã đặt trước khi áp dụng lịch mới.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">Khung giờ hằng tuần</h3>
              <span className="text-xs text-slate-500">
                Giờ Việt Nam · {rules.length} khung giờ
              </span>
            </div>
            {rules.length === 0 && (
              <p className="text-sm text-slate-600">
                Chưa có khung giờ. Thêm khung giờ để lập lịch.
              </p>
            )}
            <div className="grid gap-2 min-[1280px]:grid-cols-2">
              {rules.map((r, i) => (
                <div
                  key={i}
                  className="grid grid-cols-2 items-end gap-2 rounded-xl border border-slate-200 bg-slate-50/65 p-3 text-xs font-medium text-slate-700 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.75fr)_auto] [&_label]:min-w-0"
                >
                  <label>
                    Thứ
                    <select
                      className="workspace-control mt-1"
                      value={r.weekday}
                      onChange={(e) =>
                        update(i, { weekday: Number(e.target.value) })
                      }
                    >
                      {[1, 2, 3, 4, 5].map((d) => (
                        <option key={d} value={d}>
                          Thứ {d + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Từ
                    <input
                      className="workspace-control mt-1"
                      type="time"
                      value={r.startTime}
                      onChange={(e) => update(i, { startTime: e.target.value })}
                    />
                  </label>
                  <label>
                    Đến
                    <input
                      className="workspace-control mt-1"
                      type="time"
                      value={r.endTime}
                      onChange={(e) => update(i, { endTime: e.target.value })}
                    />
                  </label>
                  <label>
                    Phút/ca
                    <select
                      className="workspace-control mt-1"
                      value={r.intervalMinutes}
                      onChange={(e) =>
                        update(i, { intervalMinutes: Number(e.target.value) })
                      }
                    >
                      {[10, 15, 20, 30, 60].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="workspace-button workspace-button-danger col-span-2 sm:col-span-1"
                    title="Bỏ khung giờ"
                    aria-label={`Bỏ khung giờ thứ ${r.weekday + 1}, ${r.startTime} đến ${r.endTime}`}
                    onClick={() => {
                      setRules((x) => x.filter((_, j) => i !== j));
                      setPreview(null);
                      setConfirmed(false);
                    }}
                  >
                    <Trash2 size={16} aria-hidden />{" "}
                    <span className="sm:sr-only">Bỏ khung giờ</span>
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="workspace-button"
                onClick={() => {
                  setRules((r) => [
                    ...r,
                    {
                      weekday: 1,
                      startTime: "08:00",
                      endTime: "11:30",
                      intervalMinutes: 15,
                    },
                  ]);
                  setPreview(null);
                  setConfirmed(false);
                }}
              >
                <Plus size={16} aria-hidden /> Thêm khung giờ
              </button>
              <button
                className="workspace-button workspace-button-primary"
                disabled={busy}
                onClick={() =>
                  void action(async () => {
                    setPreview(null);
                    setConfirmed(false);
                    setPreview(
                      await request<Preview>(
                        `/admin/schedules/${doctorId}/preview`,
                        { method: "POST", body: JSON.stringify({ rules }) },
                      ),
                    );
                  })
                }
              >
                Xem trước ảnh hưởng
              </button>
            </div>
            {preview && (
              <div className="bg-amber-50 rounded-xl p-3 space-y-3">
                <p>
                  Mở {preview.slotsToOpen} ca; đóng {preview.slotsToClose} ca
                  trống; {preview.bookedConflicts} ca đã đặt bị ảnh hưởng.
                </p>
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  Tôi đã kiểm tra ảnh hưởng và xác nhận thay đổi
                </label>
                <button
                  className="workspace-button"
                  disabled={busy || !confirmed || preview.bookedConflicts > 0}
                  onClick={() =>
                    void action(async () => {
                      await request(`/admin/schedules/${doctorId}`, {
                        method: "PUT",
                        body: JSON.stringify({
                          rules,
                          confirm: true,
                          expectedVersion: preview.expectedVersion,
                        }),
                      });
                      await load();
                    })
                  }
                >
                  Áp dụng lịch
                </button>
              </div>
            )}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/65 p-4">
              <h3 className="font-semibold">Ngoại lệ theo ngày</h3>
              <label className="block">
                Ngày
                <input
                  className="workspace-control mt-1"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setExceptionPreview(null);
                    setExceptionConfirmed(false);
                  }}
                />
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  checked={closed}
                  onChange={(e) => {
                    setClosed(e.target.checked);
                    setExceptionPreview(null);
                    setExceptionConfirmed(false);
                  }}
                />
                Đóng toàn bộ ca trống trong ngày
              </label>
              <label className="block">
                Lý do
                <input
                  className="workspace-control mt-1"
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setExceptionPreview(null);
                    setExceptionConfirmed(false);
                  }}
                />
              </label>
              <button
                className="workspace-button"
                disabled={busy || !date || !reason.trim()}
                onClick={() =>
                  void action(async () => {
                    setExceptionPreview(null);
                    setExceptionConfirmed(false);
                    setExceptionPreview(
                      await request<Preview>(
                        `/admin/schedules/${doctorId}/exceptions/preview`,
                        {
                          method: "POST",
                          body: JSON.stringify({
                            workDate: date,
                            closed,
                            reason,
                          }),
                        },
                      ),
                    );
                    setExceptionConfirmed(false);
                  })
                }
              >
                Xem trước ngoại lệ
              </button>
              {exceptionPreview && (
                <div className="rounded-lg bg-amber-50 p-3 space-y-2">
                  <p>
                    Đóng {exceptionPreview.slotsToClose} ca trống;{" "}
                    {exceptionPreview.bookedConflicts} ca đã đặt bị ảnh hưởng.
                  </p>
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={exceptionConfirmed}
                      onChange={(e) => setExceptionConfirmed(e.target.checked)}
                    />
                    Tôi đã kiểm tra ngày và ảnh hưởng
                  </label>
                  <button
                    className="workspace-button"
                    disabled={
                      busy ||
                      !exceptionConfirmed ||
                      exceptionPreview.bookedConflicts > 0
                    }
                    onClick={() =>
                      void action(async () => {
                        await request(
                          `/admin/schedules/${doctorId}/exceptions`,
                          {
                            method: "POST",
                            body: JSON.stringify({
                              workDate: date,
                              closed,
                              reason,
                              confirm: true,
                              expectedVersion: exceptionPreview.expectedVersion,
                            }),
                          },
                        );
                        await load();
                      })
                    }
                  >
                    Xác nhận ngoại lệ
                  </button>
                </div>
              )}
              {plan.exceptions.map((e) => (
                <p key={e.workDate}>
                  {e.workDate} · {e.closed ? "Đóng" : "Mở theo lịch thường"} ·{" "}
                  {e.reason}
                </p>
              ))}
            </div>
            <button
              className="workspace-button"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  setExceptionPreview(null);
                  setExceptionConfirmed(false);
                  await request(`/admin/schedules/${doctorId}/generate`, {
                    method: "POST",
                  });
                  await load();
                })
              }
            >
              <CalendarPlus size={17} aria-hidden /> Bổ sung ca cho 30 ngày tới
            </button>
          </fieldset>
        )}
      </div>
    </section>
  );
}
