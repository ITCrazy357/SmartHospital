import React, { useRef, useState } from "react";
import { api, type ApiAuthUser } from "../../api/client";
import { ModalCloseButton, ModalOverlay } from "../ModalOverlay";
import {
  managedUserPayload,
  type ManagedRole,
  type ManagedUserForm,
} from "./admin-workflows";

export function ManagedUserEditor({
  user,
  currentAdminId,
  onClose,
  onSaved,
}: {
  user: ApiAuthUser;
  currentAdminId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ManagedUserForm>({
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? "",
    role: (user.role ?? "user") as ManagedRole,
  });
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    if (!pending.current) onClose();
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending.current) return;
    setError(null);
    let payload: ReturnType<typeof managedUserPayload>;
    try {
      payload = managedUserPayload(form, user.role ?? "user");
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Thông tin không hợp lệ.",
      );
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      await api.adminUpdateUser(user.id, payload);
      onSaved();
      onClose();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Không cập nhật được tài khoản.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <ModalOverlay open onClose={close}>
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="managed-user-title"
        className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <ModalCloseButton onClose={close} disabled={busy} />
        <h2 id="managed-user-title" className="mb-5 text-lg font-bold">
          Sửa tài khoản
        </h2>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <fieldset disabled={busy} className="space-y-4">
          <label className="block text-sm font-medium">
            Họ tên
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 p-2.5"
            />
          </label>
          <label className="block text-sm font-medium">
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 p-2.5"
            />
          </label>
          <label className="block text-sm font-medium">
            Số điện thoại
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 p-2.5"
            />
          </label>
          <label className="block text-sm font-medium">
            Vai trò
            <select
              disabled={user.id === currentAdminId}
              value={form.role}
              onChange={(e) =>
                setForm({ ...form, role: e.target.value as ManagedRole })
              }
              className="mt-1 w-full rounded-xl border border-slate-300 p-2.5"
            >
              <option value="user">Bệnh nhân</option>
              <option value="admin">Quản trị</option>
              <option value="receptionist">Lễ tân</option>
              <option value="cashier">Thu ngân</option>
            </select>
          </label>
          {user.id === currentAdminId && (
            <p className="text-xs text-slate-500">
              Không đổi vai trò của tài khoản đang đăng nhập.
            </p>
          )}
        </fieldset>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={close}
            className="rounded-xl border px-4 py-2"
          >
            Hủy
          </button>
          <button
            disabled={busy}
            className="rounded-xl bg-primary px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Đang lưu…" : "Lưu tài khoản"}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
}
