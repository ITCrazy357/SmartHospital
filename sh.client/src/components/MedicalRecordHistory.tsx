import React, { useEffect, useState } from "react";
import { request } from "../api/client";

type Revision = {
  version: number;
  reason: string;
  actor_name: string;
  created_at: string;
  snapshot: {
    symptoms?: string;
    diagnosis?: string;
    treatment?: string;
    notes?: string;
  } | null;
};
export function MedicalRecordHistory({ recordId }: { recordId: string }) {
  const [state, setState] = useState<{
    recordId: string;
    rows: Revision[];
    error: string;
    loading: boolean;
  }>({ recordId, rows: [], error: "", loading: true });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setState({ recordId, rows: [], error: "", loading: true });
    request<Revision[]>(
      `/medical-records/me/records/${encodeURIComponent(recordId)}/revisions`,
    )
      .then((rows) => {
        if (active) setState({ recordId, rows, error: "", loading: false });
      })
      .catch((e) => {
        if (active)
          setState({
            recordId,
            rows: [],
            error:
              e instanceof Error
                ? e.message
                : "Không tải được lịch sử chỉnh sửa",
            loading: false,
          });
      });
    return () => {
      active = false;
    };
  }, [recordId, reload]);
  const current = state.recordId === recordId;
  return (
    <details className="mt-4 rounded-lg border p-3">
      <summary className="cursor-pointer font-medium">
        Lịch sử chỉnh sửa
      </summary>
      {!current || state.loading ? (
        <p role="status" className="py-3 text-sm text-slate-500">
          Đang tải lịch sử…
        </p>
      ) : state.error ? (
        <div role="alert" className="py-3 text-red-700">
          <p>{state.error}</p>
          <button
            type="button"
            className="mt-2 underline"
            onClick={() => setReload((n) => n + 1)}
          >
            Thử lại
          </button>
        </div>
      ) : state.rows.length === 0 ? (
        <p className="py-3 text-sm text-slate-500">
          Chưa có lịch sử chỉnh sửa.
        </p>
      ) : (
        state.rows.map((r) => (
          <article key={r.version} className="border-b py-3 text-sm space-y-1">
            <p className="font-medium">
              Phiên bản {r.version} · {r.actor_name} ·{" "}
              {new Date(r.created_at).toLocaleString("vi-VN")}
            </p>
            <p>Lý do: {r.reason || "—"}</p>
            {(
              [
                ["Triệu chứng", "symptoms"],
                ["Chẩn đoán", "diagnosis"],
                ["Điều trị", "treatment"],
                ["Ghi chú", "notes"],
              ] as const
            ).map(([label, field]) =>
              r.snapshot?.[field] ? (
                <p key={field} className="whitespace-pre-wrap">
                  <strong>{label}: </strong>
                  {r.snapshot[field]}
                </p>
              ) : null,
            )}
          </article>
        ))
      )}
    </details>
  );
}
