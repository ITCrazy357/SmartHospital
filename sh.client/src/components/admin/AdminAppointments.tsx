import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { api, type ApiAdminAppointment } from "../../api/client";
import { ListPagination } from "../ListPagination";
import { ModalCloseButton, ModalOverlay } from "../ModalOverlay";
import { useToast } from "../../contexts/ToastContext";
import { AdminLoadError } from "./AdminLoadError";
import {
  adminPresetRange,
  appointmentCancellable,
  reportRangeError,
} from "./admin-workflows";
import { useAdminResource } from "./useAdminResource";

const statusLabels: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};
const visitLabels: Record<string, string> = {
  checked_in: "Đã tiếp nhận",
  in_consultation: "Đang khám",
  completed: "Đã khám xong",
  cancelled: "Đã hủy ca",
};
type Status = "" | "pending" | "confirmed" | "completed" | "cancelled";
type Result = Awaited<ReturnType<typeof api.getAdminAppointments>>;

export function AdminAppointments() {
  const toast = useToast();
  const [range, setRange] = useState(() => adminPresetRange(30));
  const [status, setStatus] = useState<Status>("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<ApiAdminAppointment | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const dateError = reportRangeError(range.from, range.to);
  const resource = useAdminResource(
    JSON.stringify([range, status, query, page]),
    () =>
      api.getAdminAppointments({
        ...range,
        status: status || undefined,
        q: query || undefined,
        page,
      }),
    null as Result | null,
    !dateError,
  );
  const result = resource.data;
  const totalPages = Math.max(
    1,
    Math.ceil((result?.total ?? 0) / (result?.pageSize ?? 20)),
  );
  useEffect(() => {
    if (result && !resource.loading && !resource.error && page > totalPages)
      setPage(totalPages);
  }, [result, resource.loading, resource.error, page, totalPages]);
  const close = () => {
    if (!pending.current) {
      setTarget(null);
      setReason("");
      setError(null);
    }
  };
  const cancel = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target || pending.current || !appointmentCancellable(target)) return;
    if (!reason.trim()) {
      setError("Nhập lý do hủy lịch hẹn.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await api.adminCancelAppointment(target.id, reason.trim());
      toast.success(
        "Đã hủy lịch hẹn. Kiểm tra giao dịch liên quan để đối chiếu thanh toán.",
      );
      setTarget(null);
      setReason("");
      resource.reload();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Không hủy được lịch hẹn.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-bold">Lịch hẹn khám</h2>
        <p className="mt-1 text-sm text-slate-500">
          Lọc theo ngày khám (giờ Việt Nam). Lịch chưa có ca dùng ngày tạo để
          tra cứu.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Từ ngày
            <input
              type="date"
              value={range.from}
              max={range.to}
              onChange={(e) => {
                setRange({ ...range, from: e.target.value });
                setPage(1);
              }}
              className="mt-1 block rounded-lg border p-2"
            />
          </label>
          <label className="text-sm">
            Đến ngày
            <input
              type="date"
              value={range.to}
              min={range.from}
              onChange={(e) => {
                setRange({ ...range, to: e.target.value });
                setPage(1);
              }}
              className="mt-1 block rounded-lg border p-2"
            />
          </label>
          <label className="text-sm">
            Trạng thái
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as Status);
                setPage(1);
              }}
              className="mt-1 block rounded-lg border p-2"
            >
              <option value="">Tất cả</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={resource.reload}
            disabled={resource.loading || !!dateError}
            className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50"
          >
            Làm mới
          </button>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search.trim());
            setPage(1);
          }}
          className="mt-3 flex flex-wrap gap-2"
        >
          <input
            type="search"
            aria-label="Tìm lịch hẹn"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Bệnh nhân, bác sĩ, email, điện thoại hoặc mã lịch…"
            className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
          />
          <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">
            Tìm kiếm
          </button>
        </form>
      </div>
      <AdminLoadError
        message={dateError || resource.error}
        retry={dateError ? undefined : resource.reload}
      />
      {dateError || resource.error ? null : resource.loading ? (
        <div className="flex justify-center p-10">
          <Loader2
            aria-label="Đang tải lịch hẹn"
            className="h-8 w-8 animate-spin text-primary"
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {!result?.items.length ? (
            <p className="p-8 text-center text-sm text-slate-500">
              Không có lịch hẹn phù hợp.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="p-3">Ngày khám / mã lịch</th>
                    <th className="p-3">Bệnh nhân</th>
                    <th className="p-3">Bác sĩ</th>
                    <th className="p-3">Trạng thái</th>
                    <th className="p-3">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3">
                        <div>
                          {new Date(
                            item.slotTime ?? item.createdAt,
                          ).toLocaleString("vi-VN", {
                            timeZone: "Asia/Ho_Chi_Minh",
                          })}
                        </div>
                        {!item.slotTime && (
                          <p className="text-xs text-amber-700">
                            Chưa có ca khám — ngày tạo
                          </p>
                        )}
                        <p className="mt-1 break-all text-xs text-slate-400">
                          {item.id}
                        </p>
                      </td>
                      <td className="p-3">
                        <p className="font-medium">{item.patient.fullName}</p>
                        <p>{item.patient.email}</p>
                        <p>{item.patient.phone || "Chưa có số điện thoại"}</p>
                      </td>
                      <td className="p-3">{item.doctor.fullName}</td>
                      <td className="p-3">
                        <p>{statusLabels[item.status] ?? item.status}</p>
                        {item.visitStatus && (
                          <p className="text-xs text-slate-500">
                            {visitLabels[item.visitStatus] ?? item.visitStatus}
                          </p>
                        )}
                        {item.cancelReason && (
                          <p className="mt-1 max-w-64 break-words text-xs text-slate-500">
                            Lý do: {item.cancelReason}
                          </p>
                        )}
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          disabled={!appointmentCancellable(item)}
                          onClick={() => {
                            setTarget(item);
                            setReason("");
                            setError(null);
                          }}
                          className="whitespace-nowrap rounded-lg border border-red-200 px-3 py-2 font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Hủy lịch hẹn
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result && result.total > 0 && (
            <div className="p-4">
              <ListPagination
                page={page}
                totalPages={totalPages}
                totalItems={result.total}
                pageSize={result.pageSize}
                onPageChange={setPage}
                itemLabel="lịch hẹn"
              />
            </div>
          )}
        </div>
      )}
      {target && (
        <ModalOverlay open onClose={close}>
          <form
            onSubmit={cancel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-admin-appointment"
            className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
          >
            <ModalCloseButton onClose={close} disabled={busy} />
            <h3
              id="cancel-admin-appointment"
              className="pr-8 text-lg font-bold"
            >
              Xác nhận hủy lịch hẹn
            </h3>
            <p className="mt-3 text-sm">
              Bệnh nhân <strong>{target.patient.fullName}</strong>, bác sĩ{" "}
              <strong>{target.doctor.fullName}</strong>.
            </p>
            <p className="mt-2 text-sm text-amber-800">
              Kiểm tra thông tin trước khi hủy. Việc hủy lịch không xác nhận
              hoàn tiền; giao dịch cần được đối chiếu riêng.
            </p>
            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            <label className="mt-4 block text-sm font-medium">
              Lý do hủy
              <textarea
                required
                disabled={busy}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2"
              />
            </label>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={close}
                disabled={busy}
                className="rounded-lg border px-4 py-2"
              >
                Giữ lịch
              </button>
              <button
                disabled={busy || !reason.trim()}
                className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Đang hủy…" : "Xác nhận hủy"}
              </button>
            </div>
          </form>
        </ModalOverlay>
      )}
    </section>
  );
}
