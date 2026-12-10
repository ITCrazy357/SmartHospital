import React from "react";
import {
  Activity,
  ArrowUpRight,
  Hospital,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { ApiAuthUser } from "../api/client";
import { defaultDashboardViewForUser } from "../utils/dashboardRbac";

type Props = {
  user: ApiAuthUser;
  view: string;
  onNavigate: (view: string) => void;
  onAccount: () => void;
  onLogout: () => void;
  children: React.ReactNode;
};

const roleLabels = {
  admin: "Quản trị viên",
  doctor: "Bác sĩ",
  user: "Bệnh nhân",
  receptionist: "Tiếp đón",
  cashier: "Thu ngân",
};

// Sidebar composition follows https://ui.shadcn.com/docs/components/sidebar.
export function WorkspaceShell({
  user,
  view,
  onNavigate,
  onAccount,
  onLogout,
  children,
}: Props) {
  const role = user.role ?? "user";
  const home = defaultDashboardViewForUser(user);
  const links = [
    { view: home, label: "Khu vực của tôi", icon: LayoutGrid },
    ...(home === "dashboard-clinic"
      ? []
      : [{ view: "dashboard-clinic", label: "Phòng khám", icon: Hospital }]),
    { view: "dashboard-ai", label: "Quyền AI và dữ liệu", icon: ShieldCheck },
  ];
  return (
    <div className="workspace-shell">
      <aside className="workspace-sidebar">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate(home)}
            className="workspace-brand"
          >
            <span className="workspace-brand-icon">
              <Activity size={21} aria-hidden />
            </span>
            SmartHospital
          </button>
          <button
            type="button"
            className="workspace-link lg:hidden"
            aria-label="Đăng xuất"
            onClick={onLogout}
          >
            <LogOut size={17} aria-hidden />
          </button>
        </div>
        <nav aria-label="Khu vực làm việc" className="workspace-links">
          {links.map(({ view: target, label, icon: Icon }) => (
            <button
              key={target}
              type="button"
              className="workspace-link"
              aria-current={view === target ? "page" : undefined}
              onClick={() => onNavigate(target)}
            >
              <Icon size={17} aria-hidden className="shrink-0" />
              {label}
            </button>
          ))}
          <button type="button" onClick={onAccount} className="workspace-link">
            <UserRound size={17} aria-hidden className="shrink-0" />
            Tài khoản của tôi
          </button>
          {role === "user" && (
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="workspace-link"
            >
              <ArrowUpRight size={17} aria-hidden className="shrink-0" />
              Trang đặt khám
            </button>
          )}
        </nav>
        <div className="workspace-identity">
          <span className="workspace-avatar" aria-hidden>
            {user.fullName.trim().slice(0, 1).toUpperCase() || "S"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {user.fullName}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">{roleLabels[role]}</p>
          </div>
          <button
            type="button"
            className="workspace-link px-2!"
            aria-label="Đăng xuất"
            onClick={onLogout}
          >
            <LogOut size={17} aria-hidden />
          </button>
        </div>
      </aside>
      <main className="workspace-main">{children}</main>
    </div>
  );
}
