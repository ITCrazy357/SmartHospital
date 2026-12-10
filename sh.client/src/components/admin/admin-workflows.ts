export function reportRangeError(from: string, to: string): string | null {
  const valid = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
  if (!valid(from) || !valid(to))
    return "Chọn đầy đủ ngày bắt đầu và ngày kết thúc hợp lệ.";
  return from > to ? "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc." : null;
}

export function adminPresetRange(days: number, now = new Date()) {
  const clinicNow = now.getTime() + 7 * 60 * 60 * 1000;
  return {
    from: new Date(clinicNow - (days - 1) * 86_400_000)
      .toISOString()
      .slice(0, 10),
    to: new Date(clinicNow).toISOString().slice(0, 10),
  };
}

export function appointmentCancellable(appointment: {
  status: string;
  visitStatus: string | null;
}) {
  return (
    ["pending", "confirmed"].includes(appointment.status) &&
    !["checked_in", "in_consultation", "completed"].includes(
      appointment.visitStatus ?? "",
    )
  );
}

export function parseDepositAmount(input: string): number {
  const value = input.trim();
  const amount = Number(value);
  if (
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(amount) ||
    amount < 1000 ||
    amount > 10_000_000
  ) {
    throw new Error("Tiền cọc phải là số nguyên từ 1.000 đến 10.000.000 VND.");
  }
  return amount;
}

export function adDateError(start: string, end: string): string | null {
  if (
    [start, end].some((value) => value && !Number.isFinite(Date.parse(value)))
  )
    return "Ngày giờ hiển thị quảng cáo không hợp lệ.";
  return start && end && Date.parse(start) >= Date.parse(end)
    ? "Thời gian bắt đầu phải nhỏ hơn thời gian kết thúc."
    : null;
}

export type ManagedRole = "user" | "admin" | "receptionist" | "cashier";
export interface ManagedUserForm {
  fullName: string;
  email: string;
  phone: string;
  role: ManagedRole;
}
export function managedUserPayload(form: ManagedUserForm, currentRole: string) {
  const fullName = form.fullName.trim();
  const email = form.email.trim().toLowerCase();
  if (!fullName) throw new Error("Họ tên không được để trống.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Email không hợp lệ.");
  return {
    fullName,
    email,
    phone: form.phone.trim() || null,
    ...(form.role === currentRole ? {} : { role: form.role }),
  };
}

export function createAdminRequestGate() {
  let generation = 0;
  return {
    invalidate() {
      generation++;
    },
    async run<T>(
      load: () => Promise<T>,
      callbacks: {
        start: () => void;
        success: (data: T) => void;
        error: (error: unknown) => void;
        finish: () => void;
      },
    ) {
      const request = ++generation;
      callbacks.start();
      try {
        const data = await load();
        if (generation === request) callbacks.success(data);
      } catch (error) {
        if (generation === request) callbacks.error(error);
      } finally {
        if (generation === request) callbacks.finish();
      }
    },
  };
}
