import React, { useEffect, useRef, useState } from "react";
import {
  api,
  ApiRequestError,
  AUTH_CLEARED_EVENT,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  resolveApiAssetUrl,
  type ApiAuthUser,
} from "../api/client";
import {
  validateNewPasswordPair,
  validateUpdateProfileForm,
} from "../utils/patient-register.validation";
import { useToast } from "../contexts/ToastContext";
import { AvatarPicker } from "./AvatarPicker";
import { ModalCloseButton, ModalOverlay } from "./ModalOverlay";

type Props = {
  user: ApiAuthUser;
  onClose: () => void;
  onUpdated: (user: ApiAuthUser) => void;
};
const inputClass =
  "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-50";
const buttonClass =
  "rounded-xl bg-primary px-4 py-2 font-semibold text-white disabled:opacity-50";

/** Separate saves: a failed avatar/password request cannot obscure a successful profile update. */
export function AccountSettings({ user, onClose, onUpdated }: Props) {
  const toast = useToast();
  const [name, setName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLElement>("input")?.focus();
    return () => previous?.focus();
  }, []);
  useEffect(() => {
    if (busy) dialog.current?.focus();
  }, [busy]);
  const close = () => {
    if (!pending.current) onClose();
  };
  const perform = async (
    action: (sameSession: () => boolean) => Promise<void>,
  ) => {
    if (pending.current) return;
    const token = getStoredToken();
    const sameSession = () =>
      mounted.current &&
      Boolean(token) &&
      getStoredToken() === token &&
      getStoredUser()?.id === user.id;
    pending.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await action(sameSession);
    } catch (e) {
      if (sameSession()) {
        setError(
          e instanceof Error
            ? e.message
            : "Không lưu được thay đổi. Vui lòng thử lại.",
        );
        if (e instanceof ApiRequestError) setFields(e.fieldErrors ?? {});
      }
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const fieldError = (key: string) =>
    fields[key] ? (
      <p className="mt-1 text-sm text-red-700">{fields[key]}</p>
    ) : null;
  return (
    <ModalOverlay open onClose={close} zClass="z-[80]">
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-settings-title"
        className="relative w-full max-w-xl space-y-6 rounded-2xl bg-white p-5 shadow-xl sm:p-7"
        onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const elements = Array.from(
            dialog.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled):not([type="file"]), [tabindex="0"]',
            ) ?? [],
          );
          const first = elements[0],
            last = elements[elements.length - 1];
          if (!elements.length) {
            e.preventDefault();
            dialog.current?.focus();
            return;
          }
          if (
            e.shiftKey &&
            (document.activeElement === first ||
              document.activeElement === dialog.current)
          ) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
      >
        <ModalCloseButton onClose={close} disabled={busy} />
        <h2 id="account-settings-title" className="pr-8 text-xl font-bold">
          Tài khoản của tôi
        </h2>
        <p className="break-all text-sm text-slate-600">{user.email}</p>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <form
          aria-label="Thông tin tài khoản"
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const invalid = validateUpdateProfileForm({
              fullName: name,
              phone,
            });
            if (invalid) {
              setFields(invalid);
              setError("Vui lòng kiểm tra thông tin.");
              return;
            }
            void perform(async (sameSession) => {
              const result = await api.updateMyProfile({
                fullName: name.trim(),
                phone: phone.trim(),
              });
              if (sameSession()) {
                onUpdated(result.user);
                toast.success("Đã lưu thông tin tài khoản.");
              }
            });
          }}
        >
          <h3 className="font-bold">Thông tin cá nhân</h3>
          <label className="block text-sm">
            Họ tên
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
              maxLength={255}
              autoComplete="name"
              required
            />
            {fieldError("fullName")}
          </label>
          <label className="block text-sm">
            Số điện thoại
            <input
              className={inputClass}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={busy}
              autoComplete="tel"
              required
            />
            {fieldError("phone")}
          </label>
          <button className={buttonClass} disabled={busy}>
            Lưu thông tin
          </button>
        </form>
        <form
          aria-label="Ảnh tài khoản"
          className="space-y-3 border-t pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!avatar) return;
            if (
              !["image/jpeg", "image/png", "image/gif", "image/webp"].includes(
                avatar.type,
              ) ||
              avatar.size > 20 * 1024 * 1024
            ) {
              setError("Chọn ảnh JPEG, PNG, GIF hoặc WebP tối đa 20 MB.");
              return;
            }
            void perform(async (sameSession) => {
              const result = await api.updateMyAvatar(avatar);
              if (sameSession()) {
                onUpdated(result.user);
                setAvatar(null);
                toast.success("Đã cập nhật ảnh đại diện.");
              }
            });
          }}
        >
          <AvatarPicker
            file={avatar}
            onChange={setAvatar}
            existingImageUrl={resolveApiAssetUrl(user.avatarUrl)}
            disabled={busy}
          />
          <button className={buttonClass} disabled={busy || !avatar}>
            Lưu ảnh đại diện
          </button>
        </form>
        <form
          aria-label="Đổi mật khẩu tài khoản"
          className="space-y-3 border-t pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            const invalid =
              validateNewPasswordPair(
                passwords.password,
                passwords.confirmPassword,
              ) ?? {};
            if (!passwords.currentPassword)
              invalid.currentPassword = "Vui lòng nhập mật khẩu hiện tại";
            if (Object.keys(invalid).length) {
              setFields(invalid);
              setError("Vui lòng kiểm tra mật khẩu.");
              return;
            }
            void perform(async (sameSession) => {
              await api.changeMyPassword(passwords);
              if (!sameSession()) return;
              setPasswords({
                currentPassword: "",
                password: "",
                confirmPassword: "",
              });
              clearStoredAuth();
              window.dispatchEvent(
                new CustomEvent(AUTH_CLEARED_EVENT, {
                  detail: { reason: "password_changed" },
                }),
              );
              toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
              onClose();
            });
          }}
        >
          <h3 className="font-bold">Đổi mật khẩu</h3>
          <p className="text-sm text-slate-600">
            Đổi thành công sẽ đăng xuất tất cả thiết bị. Mật khẩu mới cần ít
            nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
          </p>
          {(
            [
              ["currentPassword", "Mật khẩu hiện tại", "current-password"],
              ["password", "Mật khẩu mới", "new-password"],
              ["confirmPassword", "Nhập lại mật khẩu mới", "new-password"],
            ] as const
          ).map(([key, label, autoComplete]) => (
            <label key={key} className="block text-sm">
              {label}
              <input
                className={inputClass}
                type="password"
                value={passwords[key]}
                onChange={(e) =>
                  setPasswords((p) => ({ ...p, [key]: e.target.value }))
                }
                autoComplete={autoComplete}
                disabled={busy}
                required
              />
              {fieldError(key)}
            </label>
          ))}
          <button className={buttonClass} disabled={busy}>
            Đổi mật khẩu và đăng nhập lại
          </button>
        </form>
      </div>
    </ModalOverlay>
  );
}
