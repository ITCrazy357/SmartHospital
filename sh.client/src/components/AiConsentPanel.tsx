import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Cloud,
  Database,
  Loader2,
  LockKeyhole,
  Power,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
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
    [loadFailed, setLoadFailed] = useState(false),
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
    setLoadFailed(false);
    setNotice("");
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
        if (!cancelled) {
          setLoadFailed(true);
          setError(e instanceof Error ? e.message : "Không tải được quyền AI");
        }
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

  const confirmedPolicy = !loading && !loadFailed ? policy : null;
  return (
    <div className="workspace-page">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="workspace-title">Quyền sử dụng AI và dữ liệu</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Xem trạng thái AI, phạm vi xử lý dữ liệu và lựa chọn đồng ý của bạn.
          </p>
        </div>
        <button
          type="button"
          className="workspace-button"
          disabled={busy || loading}
          onClick={() => setRefresh((r) => r + 1)}
        >
          <RotateCw size={16} aria-hidden /> Tải lại trạng thái
        </button>
      </header>
      {loading && (
        <div
          role="status"
          className="workspace-card flex items-center gap-3 p-5 text-sm text-slate-600"
        >
          <Loader2
            size={19}
            className="animate-spin text-primary"
            aria-hidden
          />{" "}
          Đang kiểm tra trạng thái AI…
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <span>
            {loadFailed ? "Chưa xác minh được trạng thái AI. " : ""}
            {error}
          </span>
          <button
            type="button"
            className="workspace-button"
            disabled={busy || loading}
            onClick={() => setRefresh((r) => r + 1)}
          >
            Tải lại quyền AI
          </button>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900"
        >
          <CheckCircle2 size={18} className="shrink-0" aria-hidden />
          {notice}
        </div>
      )}
      {confirmedPolicy && (
        <>
          <div
            className={
              admin ? "grid gap-3 md:grid-cols-3" : "grid gap-3 sm:grid-cols-2"
            }
          >
            <StatusCard
              icon={Power}
              title="AI toàn phòng khám"
              positive={confirmedPolicy.enabled}
              label={confirmedPolicy.enabled ? "Đã bật" : "Đang tắt"}
              detail={
                confirmedPolicy.enabled
                  ? "Phòng khám đã cho phép sử dụng AI."
                  : "Các tính năng AI hiện chưa sử dụng được."
              }
            />
            <StatusCard
              icon={ShieldCheck}
              title="Đồng ý của bạn"
              positive={confirmedPolicy.consented}
              label={confirmedPolicy.consented ? "Đã đồng ý" : "Chưa đồng ý"}
              detail="Áp dụng cho dữ liệu của tài khoản này."
            />
            {admin && (
              <StatusCard
                icon={Cloud}
                title="Cấu hình triển khai"
                positive={confirmedPolicy.deploymentEnabled}
                label={
                  confirmedPolicy.deploymentEnabled
                    ? "Đã cho phép"
                    : "Chưa cấu hình"
                }
                detail={
                  confirmedPolicy.deploymentEnabled
                    ? "Môi trường cho phép phòng khám bật AI."
                    : "Môi trường hiện chưa cho phép bật AI."
                }
              />
            )}
          </div>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <section
              className="workspace-card p-5 sm:p-6"
              aria-labelledby="ai-data-title"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-primary">
                  <Database size={20} aria-hidden />
                </span>
                <h2 id="ai-data-title" className="text-lg font-bold">
                  Dữ liệu được xử lý
                </h2>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-700">
                {confirmedPolicy.disclosure}
              </p>
              <p className="mt-4 border-t border-slate-200 pt-3 text-xs font-medium text-slate-600">
                Phiên bản chính sách {confirmedPolicy.policyVersion}
              </p>
            </section>
            <section
              className="workspace-card space-y-4 p-5 sm:p-6"
              aria-labelledby="ai-consent-title"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-primary">
                  <LockKeyhole size={20} aria-hidden />
                </span>
                <h2 id="ai-consent-title" className="text-lg font-bold">
                  Lựa chọn của bạn
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
                {confirmedPolicy.consented
                  ? "Bạn đã đồng ý theo phiên bản chính sách hiện tại. Bạn có thể thu hồi đồng ý bất cứ lúc nào."
                  : "Bạn có thể đồng ý sau khi đọc phạm vi xử lý dữ liệu. Việc khám và xem hồ sơ vẫn hoạt động khi bạn chưa đồng ý."}
              </p>
              {confirmedPolicy.consented ? (
                <button
                  type="button"
                  className="workspace-button workspace-button-danger"
                  disabled={busy}
                  onClick={() => void perform("/ai/consent", "DELETE")}
                >
                  Thu hồi đồng ý
                </button>
              ) : (
                <>
                  <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0"
                      checked={accepted}
                      disabled={busy}
                      onChange={(e) => setAccepted(e.target.checked)}
                    />
                    Tôi đã đọc phạm vi gửi và xử lý dữ liệu AI.
                  </label>
                  <button
                    type="button"
                    className="workspace-button workspace-button-primary"
                    disabled={busy || !accepted}
                    onClick={() =>
                      void perform("/ai/consent", "POST", {
                        accepted: true,
                        policyVersion: confirmedPolicy.policyVersion,
                      })
                    }
                  >
                    Đồng ý sử dụng AI
                  </button>
                </>
              )}
            </section>
          </div>
          {admin && (
            <section
              className="workspace-card space-y-4 p-5 sm:p-6"
              aria-labelledby="ai-clinic-title"
              aria-busy={busy}
            >
              <h2 id="ai-clinic-title" className="text-lg font-bold">
                Điều khiển AI toàn phòng khám
              </h2>
              <p className="text-sm leading-relaxed text-slate-700">
                Mỗi người tự quyết định việc đồng ý xử lý dữ liệu của mình. Thao
                tác bật AI chỉ thay đổi cấu hình sử dụng.
              </p>
              {!confirmedPolicy.deploymentEnabled ? (
                <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">
                  <CircleAlert
                    size={18}
                    className="mt-0.5 shrink-0"
                    aria-hidden
                  />
                  <span>
                    Để cho phép bật AI, đặt{" "}
                    <code className="font-semibold">AI_ENABLED=true</code> cho
                    backend, triển khai lại rồi tải lại trạng thái tại đây.
                  </span>
                </p>
              ) : (
                <>
                  {!confirmedPolicy.enabled && (
                    <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 shrink-0"
                        checked={approvedDeployment}
                        disabled={busy}
                        onChange={(e) =>
                          setApprovedDeployment(e.target.checked)
                        }
                      />
                      Tôi xác nhận cơ sở đã duyệt phạm vi xử lý dữ liệu AI cho
                      toàn phòng khám.
                    </label>
                  )}
                  <button
                    type="button"
                    className={
                      "workspace-button " +
                      (confirmedPolicy.enabled
                        ? "workspace-button-danger"
                        : "workspace-button-primary")
                    }
                    disabled={
                      busy || (!confirmedPolicy.enabled && !approvedDeployment)
                    }
                    onClick={() =>
                      void perform("/ai/policy", "PATCH", {
                        enabled: !confirmedPolicy.enabled,
                        confirmDataProcessing: approvedDeployment,
                      })
                    }
                  >
                    <Power size={16} aria-hidden />
                    {confirmedPolicy.enabled
                      ? "Tắt AI toàn phòng khám"
                      : "Bật AI sau khi duyệt phạm vi dữ liệu"}
                  </button>
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function StatusCard({
  icon: Icon,
  title,
  label,
  detail,
  positive,
}: {
  icon: typeof Power;
  title: string;
  label: string;
  detail: string;
  positive: boolean;
}) {
  return (
    <section className="workspace-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Icon size={20} className="text-primary" aria-hidden />
        <span
          className={
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " +
            (positive
              ? "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200"
              : "bg-slate-100 text-slate-700")
          }
        >
          <span
            className={
              "size-1.5 rounded-full " +
              (positive ? "bg-teal-600" : "bg-slate-500")
            }
            aria-hidden
          />
          {label}
        </span>
      </div>
      <h2 className="mt-3 text-sm font-bold">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{detail}</p>
    </section>
  );
}
