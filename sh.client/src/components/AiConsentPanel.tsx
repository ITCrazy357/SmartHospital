import React, { useEffect, useRef, useState } from "react";
import { request } from "../api/client";
type Policy = {
  enabled: boolean;
  deploymentEnabled: boolean;
  policyVersion: string;
  consented: boolean;
  disclosure: string;
};
export function AiConsentPanel({ admin = false }: { admin?: boolean }) {
  const [policy, setPolicy] = useState<Policy | null>(null),
    [accepted, setAccepted] = useState(false),
    [approvedDeployment, setApprovedDeployment] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0);
  const active = useRef(false);
  const pending = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    request<Policy>("/ai/policy")
      .then((p) => {
        if (!cancelled) {
          setPolicy(p);
          setAccepted(false);
          setApprovedDeployment(false);
        }
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Không tải được quyền AI");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refresh]);
  const perform = async (path: string, method: string, body?: unknown) => {
    if (pending.current || loading) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await request<Policy>(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (active.current) {
        setPolicy(result);
        setAccepted(false);
        setApprovedDeployment(false);
        setNotice(
          path === "/ai/consent"
            ? method === "DELETE"
              ? "Đã thu hồi đồng ý sử dụng AI của bạn."
              : "Đã lưu đồng ý sử dụng AI của bạn."
            : "Đã cập nhật trạng thái AI toàn phòng khám.",
        );
      }
    } catch (e) {
      if (active.current)
        setError(
          e instanceof Error ? e.message : "Không cập nhật được quyền AI",
        );
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  };
  return (
    <section className="rounded-xl border bg-white p-4 my-3 space-y-3 text-sm">
      <h2 className="font-bold">Quyền sử dụng AI</h2>
      {loading && <p role="status">Đang tải quyền sử dụng AI…</p>}
      {notice && (
        <p role="status" className="text-emerald-700">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}{" "}
          <button
            type="button"
            className="underline"
            disabled={busy || loading}
            onClick={() => setRefresh((r) => r + 1)}
          >
            Tải lại quyền AI
          </button>
        </p>
      )}
      {policy && (
        <>
          <p>{policy.disclosure}</p>
          <p>
            AI: {policy.enabled ? "Đang bật" : "Đang tắt"} · Đồng ý của bạn:{" "}
            {policy.consented ? "Có" : "Chưa có"}
          </p>
          <p className="text-xs text-slate-600">
            Phiên bản chính sách: {policy.policyVersion}. Đồng ý này áp dụng cho
            tài khoản của bạn; không thay thế đồng ý của bệnh nhân khác.
          </p>
          {!policy.consented && (
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={accepted}
                disabled={busy || loading}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              <span>
                Tôi đã đọc phạm vi gửi và xử lý dữ liệu ở trên (
                {policy.policyVersion}).
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-3">
            {!policy.consented && (
              <button
                className="rounded-lg border p-2"
                disabled={busy || loading || !accepted}
                onClick={() =>
                  void perform("/ai/consent", "POST", {
                    accepted: true,
                    policyVersion: policy.policyVersion,
                  })
                }
              >
                Đồng ý sử dụng AI
              </button>
            )}
            <button
              className="rounded-lg border p-2"
              disabled={busy || loading || !policy.consented}
              onClick={() => void perform("/ai/consent", "DELETE")}
            >
              Thu hồi đồng ý
            </button>
          </div>
          {admin && (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="font-bold">Điều khiển AI toàn phòng khám</h3>
              <p>
                Thay đổi này áp dụng cho cả phòng khám. Mỗi người vẫn phải tự
                đồng ý trước khi dùng AI; bật công tắc không tự gửi dữ liệu hay
                tạo yêu cầu AI.
              </p>
              {!policy.deploymentEnabled && (
                <p>
                  AI chưa được cho phép trên môi trường triển khai. Quản trị hạ
                  tầng cần cấu hình trước khi có thể bật tại đây.
                </p>
              )}
              {!policy.enabled && (
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={approvedDeployment}
                    disabled={busy || loading || !policy.deploymentEnabled}
                    onChange={(e) => setApprovedDeployment(e.target.checked)}
                  />
                  <span>
                    Tôi xác nhận cơ sở đã duyệt phạm vi xử lý dữ liệu AI cho
                    toàn phòng khám.
                  </span>
                </label>
              )}
              <button
                className="rounded-lg border p-2"
                disabled={
                  busy ||
                  loading ||
                  (!policy.enabled &&
                    (!approvedDeployment || !policy.deploymentEnabled))
                }
                onClick={() =>
                  void perform("/ai/policy", "PATCH", {
                    enabled: !policy.enabled,
                    confirmDataProcessing: approvedDeployment,
                  })
                }
              >
                {policy.enabled
                  ? "Tắt AI toàn phòng khám"
                  : "Bật AI sau khi duyệt phạm vi dữ liệu"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
