import {
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings,
  Ticket,
} from "lucide-react";
import { useApp, type AppView } from "../context/AppContext.tsx";
import { Button } from "./ui/Button.tsx";

export type { AppView };

interface NavbarProps {
  onGoEvents: () => void;
  onGoBookings: () => void;
  onGoDashboard: () => void;
  onOpenSettings: () => void;
  onBack?: () => void;
  onForward?: () => void;
}

export function Navbar({
  onGoEvents,
  onGoBookings,
  onGoDashboard,
  onOpenSettings,
  onBack,
  onForward,
}: NavbarProps) {
  const { view, user, canManage, setView, logout } = useApp();
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6ED] bg-white">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <button
            type="button"
            onClick={onGoEvents}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#1746A2]"
          >
            <Ticket size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>EventTiket</span>
          </button>

          <nav className="hidden items-center gap-1 text-sm font-medium sm:flex">
            <button
              type="button"
              onClick={onGoEvents}
              className={`rounded-[8px] px-3 py-2 transition ${
                view === "events"
                  ? "bg-[#E8EEFA] text-[#1746A2]"
                  : "text-[#5A6577] hover:text-[#17202E]"
              }`}
            >
              Jelajah
            </button>
            <button
              type="button"
              onClick={onGoBookings}
              className={`rounded-[8px] px-3 py-2 transition ${
                view === "bookings"
                  ? "bg-[#E8EEFA] text-[#1746A2]"
                  : "text-[#5A6577] hover:text-[#17202E]"
              }`}
            >
              Tiket saya
            </button>
            {canManage && (
              <button
                type="button"
                onClick={onGoDashboard}
                className={`flex items-center gap-1.5 rounded-[8px] px-3 py-2 transition ${
                  view === "dashboard"
                    ? "bg-[#E8EEFA] text-[#1746A2]"
                    : "text-[#5A6577] hover:text-[#17202E]"
                }`}
              >
                <LayoutDashboard size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Dashboard</span>
              </button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 text-sm">
          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full bg-[#E8EEFA] px-3 py-1.5 text-xs font-semibold text-[#1746A2] md:inline-flex">
                <CircleUserRound size={16} strokeWidth={1.75} aria-hidden="true" />
                {user.fullName}
              </span>
              <Button
                variant="secondary"
                onClick={onOpenSettings}
                aria-label="Pengaturan Akun"
                title="Pengaturan Akun"
              >
                <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Pengaturan</span>
              </Button>
              <Button variant="secondary" onClick={logout}>
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Keluar</span>
              </Button>
            </div>
          ) : (
            <Button variant="primary" onClick={() => setView("auth")}>
              <LogIn size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>Masuk</span>
            </Button>
          )}
        </div>
      </div>

      {/* Sub-bar Back & Forward tepat di bawah logo dan tombol Keluar */}
      <div className="border-t border-[#F0F2F6] bg-[#FAFBFD]">
        <div className="mx-auto flex h-9 max-w-[1200px] items-center gap-1.5 px-4 sm:px-6">
          <button
            type="button"
            onClick={onBack ?? (() => window.history.back())}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#5A6577] transition hover:bg-[#E8EEFA] hover:text-[#1746A2]"
            title="Halaman sebelumnya"
          >
            <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <button
            type="button"
            onClick={onForward ?? (() => window.history.forward())}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#5A6577] transition hover:bg-[#E8EEFA] hover:text-[#1746A2]"
            title="Halaman berikutnya"
          >
            <span>Maju</span>
            <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
