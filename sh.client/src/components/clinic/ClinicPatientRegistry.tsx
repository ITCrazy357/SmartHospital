import React, { useEffect, useRef, useState } from "react";
import { createRequestSequence } from "../../utils/patientDashboard";
import {
  clinicApi,
  type ClinicAccount,
  type ClinicPatient,
  type PatientAccess,
} from "../../api/clinic";
import {
  buttonClass,
  Empty,
  ErrorMessage,
  Field,
  inputClass,
  secondaryClass,
} from "./clinic-ui";

export function ClinicPatientRegistry({ role }: { role: string }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ClinicPatient[]>([]);
  const [selected, setSelected] = useState<ClinicPatient | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    dateOfBirth: "",
    sex: "unspecified",
    address: "",
    allergies: "",
    medicalHistory: "",
    userId: "",
  });
  const [accounts, setAccounts] = useState<ClinicAccount[]>([]);
  const [accountQuery, setAccountQuery] = useState("");
  const [access, setAccess] = useState<PatientAccess[]>([]);
  const [representative, setRepresentative] = useState("");
  const [relationship, setRelationship] = useState("");
  const [checkedRepresentation, setCheckedRepresentation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsSearched, setAccountsSearched] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const selectedRequest = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(false);
  const accountRequests = useRef(createRequestSequence());
  const accessRequests = useRef(createRequestSequence());
  const canRegister = ["admin", "receptionist"].includes(role);
  const canEdit = ["admin", "receptionist", "doctor"].includes(role);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      selectedRequest.current++;
      accountRequests.current.invalidate();
      accessRequests.current.invalidate();
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setListError(null);
    clinicApi
      .patients(query, page)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((e) => {
        if (!cancelled)
          setListError(
            e instanceof Error ? e.message : "Không tải được bệnh nhân",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, page, refresh]);
  const loadAccess = async (id: string, request = selectedRequest.current) => {
    const accessRequest = accessRequests.current.begin();
    const current = () =>
      mounted.current &&
      request === selectedRequest.current &&
      accessRequests.current.isCurrent(accessRequest);
    setAccessLoading(true);
    setAccessError(null);
    try {
      const rows = await clinicApi.access(id);
      if (current()) setAccess(rows);
    } catch (e) {
      if (current())
        setAccessError(
          e instanceof Error ? e.message : "Không tải được người đại diện",
        );
    } finally {
      if (current()) setAccessLoading(false);
    }
  };
  const select = (p: ClinicPatient | null, afterSave = false) => {
    if (pending.current && !afterSave) return;
    const request = ++selectedRequest.current;
    setSelected(p);
    setError(null);
    setNotice(null);
    setAccessError(null);
    setAccessLoading(false);
    setAccountsLoading(false);
    setAccountsSearched(false);
    accountRequests.current.invalidate();
    accessRequests.current.invalidate();
    setAccess([]);
    setAccounts([]);
    setAccountQuery("");
    setRepresentative("");
    setRelationship("");
    setCheckedRepresentation(false);
    setForm({
      fullName: p?.full_name ?? "",
      phone: p?.phone ?? "",
      dateOfBirth: p?.date_of_birth?.slice(0, 10) ?? "",
      sex: p?.sex ?? "unspecified",
      address: p?.address ?? "",
      allergies: p?.allergies ?? "",
      medicalHistory: p?.medical_history ?? "",
      userId: p?.user_id ?? "",
    });
    if (p && canRegister) void loadAccess(p.id, request);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending.current || !canEdit) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const body =
        role === "doctor"
          ? {
              allergies: form.allergies,
              medicalHistory: form.medicalHistory,
              version: selected?.version,
            }
          : {
              fullName: form.fullName,
              phone: form.phone,
              dateOfBirth: form.dateOfBirth || null,
              sex: form.sex,
              address: form.address,
              userId: form.userId || null,
              version: selected?.version,
              ...(role === "admin" && selected
                ? {
                    allergies: form.allergies,
                    medicalHistory: form.medicalHistory,
                  }
                : {}),
            };
      const saved = selected
        ? await clinicApi.updatePatient(selected.id, body)
        : await clinicApi.createPatient(body);
      if (!mounted.current) return;
      select(saved, true);
      setNotice(
        selected ? "Đã lưu cập nhật bệnh nhân." : "Đã tạo mã bệnh nhân.",
      );
      setRefresh((v) => v + 1);
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Không lưu được bệnh nhân");
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const searchAccounts = async () => {
    if (pending.current || accountQuery.trim().length < 3) return;
    const request = accountRequests.current.begin();
    setAccountsLoading(true);
    setAccounts([]);
    setRepresentative("");
    if (!selected) setForm((f) => ({ ...f, userId: "" }));
    setError(null);
    try {
      const rows = await clinicApi.accounts(accountQuery.trim());
      if (mounted.current && accountRequests.current.isCurrent(request)) {
        setAccounts(rows);
        setAccountsSearched(true);
      }
    } catch (e) {
      if (mounted.current && accountRequests.current.isCurrent(request))
        setError(e instanceof Error ? e.message : "Không tìm được tài khoản");
    } finally {
      if (mounted.current && accountRequests.current.isCurrent(request))
        setAccountsLoading(false);
    }
  };
  const changeAccountQuery = (value: string) => {
    accountRequests.current.invalidate();
    setAccountsLoading(false);
    setAccounts([]);
    setRepresentative("");
    setAccountsSearched(false);
    if (!selected) setForm((f) => ({ ...f, userId: "" }));
    setAccountQuery(value);
  };
  const changeAccess = async (
    work: () => Promise<unknown>,
    message: string,
  ) => {
    if (!selected || pending.current) return;
    const id = selected.id,
      request = selectedRequest.current;
    pending.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
      if (!mounted.current || request !== selectedRequest.current) return;
      setNotice(message);
      setRepresentative("");
      setRelationship("");
      setCheckedRepresentation(false);
      await loadAccess(id, request);
    } catch (e) {
      if (mounted.current && request === selectedRequest.current)
        setError(
          e instanceof Error ? e.message : "Không cập nhật được quyền đại diện",
        );
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <ErrorMessage message={error} />
      <ErrorMessage message={listError} />
      {listError && (
        <button
          type="button"
          className={secondaryClass}
          disabled={loading}
          onClick={() => setRefresh((n) => n + 1)}
        >
          Tải lại danh sách bệnh nhân
        </button>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}
      {role === "user" && (
        <p className="text-sm text-slate-600">
          Bạn có thể xem hồ sơ của mình và người đã ủy quyền. Liên hệ phòng khám
          để cập nhật thông tin tiếp đón, tiền sử hoặc dị ứng; thông tin tài
          khoản chỉnh tại “Tài khoản của tôi”.
        </p>
      )}
      <fieldset disabled={busy} className="space-y-4 min-w-0">
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Tìm bệnh nhân"
            className={`${inputClass} flex-1 min-w-48`}
            placeholder="Tìm họ tên, mã bệnh nhân, số điện thoại"
            maxLength={100}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
          {canRegister && (
            <button className={buttonClass} onClick={() => select(null)}>
              Đăng ký bệnh nhân
            </button>
          )}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="space-y-2" aria-busy={loading}>
            {loading || listError || !rows.length ? (
              <Empty>
                {loading
                  ? "Đang tải…"
                  : listError
                    ? "Danh sách bệnh nhân chưa tải được."
                    : "Không tìm thấy bệnh nhân."}
              </Empty>
            ) : (
              rows.map((p) => (
                <button
                  key={p.id}
                  className={`w-full rounded-xl border p-3 text-left ${selected?.id === p.id ? "border-primary bg-primary/5" : "border-slate-200 bg-white"}`}
                  onClick={() => select(p)}
                >
                  <strong>{p.full_name}</strong>
                  <p className="text-sm text-slate-600">
                    {p.patient_code} · {p.phone || "Chưa có SĐT"}
                  </p>
                </button>
              ))
            )}
            <div className="flex items-center justify-between gap-3">
              <button
                className={secondaryClass}
                disabled={page <= 1 || busy || loading}
                onClick={() => setPage((p) => p - 1)}
              >
                Trước
              </button>
              <span className="text-sm">Trang {page}</span>
              <button
                className={secondaryClass}
                disabled={
                  busy ||
                  loading ||
                  Boolean(listError) ||
                  page >= 10000 ||
                  page * 30 >= (rows[0]?.total ?? 0)
                }
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </button>
            </div>
          </section>
          <section className="space-y-4">
            {(selected || canRegister) && (
              <form
                onSubmit={save}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <h3 className="font-bold">
                  {selected
                    ? `${selected.patient_code} — ${selected.full_name}`
                    : "Bệnh nhân mới"}
                </h3>
                <Field label="Họ tên">
                  <input
                    required
                    maxLength={255}
                    className={inputClass}
                    value={form.fullName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, fullName: e.target.value }))
                    }
                    disabled={!canRegister || busy}
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Ngày sinh">
                    <input
                      type="date"
                      max={new Date().toLocaleDateString("en-CA", {
                        timeZone: "Asia/Ho_Chi_Minh",
                      })}
                      className={inputClass}
                      value={form.dateOfBirth}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, dateOfBirth: e.target.value }))
                      }
                      disabled={!canRegister || busy}
                    />
                  </Field>
                  <Field label="Giới tính">
                    <select
                      className={inputClass}
                      value={form.sex}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, sex: e.target.value }))
                      }
                      disabled={!canRegister || busy}
                    >
                      <option value="unspecified">Chưa cung cấp</option>
                      <option value="female">Nữ</option>
                      <option value="male">Nam</option>
                      <option value="other">Khác</option>
                    </select>
                  </Field>
                </div>
                <Field label="Số điện thoại">
                  <input
                    maxLength={50}
                    className={inputClass}
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value }))
                    }
                    disabled={!canRegister || busy}
                  />
                </Field>
                <Field label="Địa chỉ">
                  <input
                    maxLength={1000}
                    className={inputClass}
                    value={form.address}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, address: e.target.value }))
                    }
                    disabled={!canRegister || busy}
                  />
                </Field>
                {["doctor", "admin", "user"].includes(role) && (
                  <>
                    <Field label="Dị ứng">
                      <textarea
                        maxLength={4000}
                        className={inputClass}
                        value={form.allergies}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, allergies: e.target.value }))
                        }
                        disabled={!canEdit || !selected || busy}
                      />
                    </Field>
                    <Field label="Tiền sử">
                      <textarea
                        maxLength={4000}
                        className={inputClass}
                        value={form.medicalHistory}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            medicalHistory: e.target.value,
                          }))
                        }
                        disabled={!canEdit || !selected || busy}
                      />
                    </Field>
                  </>
                )}
                {canRegister && !selected && (
                  <div className="space-y-2 border-t pt-3">
                    <p className="text-sm text-slate-600">
                      Liên kết tài khoản bệnh nhân nếu đã đăng ký; có thể để
                      trống cho người đến quầy.
                    </p>
                    <div className="flex gap-2">
                      <input
                        aria-label="Tìm tài khoản bệnh nhân"
                        className={inputClass}
                        value={accountQuery}
                        maxLength={100}
                        onChange={(e) => changeAccountQuery(e.target.value)}
                        placeholder="Email, họ tên hoặc SĐT (tối thiểu 3 ký tự)"
                      />
                      <button
                        type="button"
                        className={secondaryClass}
                        disabled={
                          accountQuery.trim().length < 3 ||
                          busy ||
                          accountsLoading
                        }
                        onClick={() => void searchAccounts()}
                      >
                        Tìm
                      </button>
                    </div>
                    <Field label="Tài khoản bệnh nhân">
                      <select
                        className={inputClass}
                        value={form.userId}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, userId: e.target.value }))
                        }
                      >
                        <option value="">Chưa liên kết</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.full_name} · {a.email}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}
                {canEdit && (selected || canRegister) && (
                  <button
                    className={buttonClass}
                    disabled={busy || !form.fullName.trim()}
                  >
                    {busy
                      ? "Đang lưu…"
                      : selected
                        ? "Lưu cập nhật"
                        : "Tạo mã bệnh nhân"}
                  </button>
                )}
              </form>
            )}
            {selected && canRegister && (
              <section className="space-y-3 rounded-2xl border p-4">
                <h3 className="font-bold">Người đại diện / đặt thay</h3>
                <p className="text-sm text-slate-600">
                  Người được cấp quyền có thể xem hồ sơ khám đã xác nhận của
                  bệnh nhân này. Chỉ cấp sau khi kiểm tra quyền đại diện.
                </p>
                {accessLoading && (
                  <p role="status" className="text-sm">
                    Đang tải quyền đại diện…
                  </p>
                )}
                <ErrorMessage message={accessError} />
                {accessError && (
                  <button
                    type="button"
                    className={secondaryClass}
                    onClick={() => void loadAccess(selected.id)}
                  >
                    Tải lại người đại diện
                  </button>
                )}
                {!accessLoading && !accessError && access.length === 0 && (
                  <p className="text-sm text-slate-500">
                    Chưa cấp quyền cho người đại diện nào.
                  </p>
                )}
                {access.map((a) => (
                  <div
                    key={a.user_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm"
                  >
                    <p>
                      {a.full_name} · {a.email}
                      <br />
                      Quan hệ: {a.relationship}
                    </p>
                    <button
                      className={secondaryClass}
                      disabled={busy}
                      onClick={() => {
                        if (
                          !window.confirm(
                            "Thu hồi quyền truy cập của người đại diện này?",
                          )
                        )
                          return;
                        void changeAccess(
                          () => clinicApi.revokeAccess(selected.id, a.user_id),
                          "Đã thu hồi quyền đại diện.",
                        );
                      }}
                    >
                      Thu hồi
                    </button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    aria-label="Tìm người đại diện"
                    className={inputClass}
                    value={accountQuery}
                    maxLength={100}
                    onChange={(e) => changeAccountQuery(e.target.value)}
                    placeholder="Tìm tài khoản người đại diện"
                  />
                  <button
                    className={secondaryClass}
                    disabled={
                      busy || accountsLoading || accountQuery.trim().length < 3
                    }
                    onClick={() => void searchAccounts()}
                  >
                    Tìm
                  </button>
                </div>
                <Field label="Tài khoản đại diện">
                  <select
                    className={inputClass}
                    value={representative}
                    onChange={(e) => setRepresentative(e.target.value)}
                  >
                    <option value="">Chọn tài khoản</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.full_name} · {a.email}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Quan hệ với bệnh nhân">
                  <input
                    maxLength={40}
                    className={inputClass}
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="Cha/mẹ, người giám hộ…"
                  />
                </Field>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={checkedRepresentation}
                    onChange={(e) => setCheckedRepresentation(e.target.checked)}
                  />
                  Đã kiểm tra danh tính và căn cứ đại diện của người được cấp
                  quyền.
                </label>
                <button
                  className={buttonClass}
                  disabled={
                    busy ||
                    !representative ||
                    !relationship.trim() ||
                    !checkedRepresentation
                  }
                  onClick={() => {
                    if (
                      !representative ||
                      !relationship.trim() ||
                      !checkedRepresentation
                    )
                      return;
                    void changeAccess(
                      () =>
                        clinicApi.grantAccess(selected.id, {
                          userId: representative,
                          relationship: relationship.trim(),
                          confirmed: true,
                        }),
                      "Đã cấp quyền đại diện sau khi xác minh.",
                    );
                  }}
                >
                  Cấp quyền đã xác minh
                </button>
              </section>
            )}
          </section>
        </div>
        {accountsLoading && (
          <p role="status" className="text-sm">
            Đang tìm tài khoản…
          </p>
        )}
        {accountsSearched && !accountsLoading && accounts.length === 0 && (
          <p className="text-sm text-slate-500">
            Không tìm thấy tài khoản bệnh nhân phù hợp.
          </p>
        )}
      </fieldset>
    </div>
  );
}
