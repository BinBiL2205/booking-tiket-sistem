import { Ticket } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";

interface AuthPageProps {
  authMode: "login" | "register";
  fullName: string;
  email: string;
  password: string;
  onChangeFullName: (value: string) => void;
  onChangeEmail: (value: string) => void;
  onChangePassword: (value: string) => void;
  onToggleMode: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function AuthPage({
  authMode,
  fullName,
  email,
  password,
  onChangeFullName,
  onChangeEmail,
  onChangePassword,
  onToggleMode,
  onSubmit,
}: AuthPageProps) {
  return (
    <Card className="mx-auto mt-4 max-w-md p-7 shadow-sm">
      <div className="mb-5 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8EEFA] text-[#1746A2]">
          <Ticket className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {authMode === "login" ? "Masuk ke EventTiket" : "Buat Akun Baru"}
          </h1>
          <p className="text-xs text-slate-500">
            Pesan tiket workshop & event dengan aman dan cepat.
          </p>
        </div>
      </div>
      <form onSubmit={onSubmit} className="space-y-4">
        {authMode === "register" && (
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Nama Lengkap
            </label>
            <input
              required
              placeholder="Contoh: Bintang Nabil"
              value={fullName}
              onChange={(e) => onChangeFullName(e.target.value)}
              className="w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-sm focus:border-[#1746A2] focus:ring-2 focus:ring-[#1746A2]/15 focus:outline-none"
            />
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Email
          </label>
          <input
            required
            type="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => onChangeEmail(e.target.value)}
            className="w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-sm focus:border-[#1746A2] focus:ring-2 focus:ring-[#1746A2]/15 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Password
          </label>
          <input
            required
            type="password"
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => onChangePassword(e.target.value)}
            className="w-full rounded-lg border border-[#E2E6ED] px-3 py-2 text-sm focus:border-[#1746A2] focus:ring-2 focus:ring-[#1746A2]/15 focus:outline-none"
          />
        </div>
        <Button type="submit" className="w-full">
          {authMode === "login" ? "Masuk Sekarang" : "Daftar Akun"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        {authMode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
        <button
          type="button"
          onClick={onToggleMode}
          className="font-semibold text-[#1746A2] hover:underline"
        >
          {authMode === "login" ? "Daftar" : "Masuk"}
        </button>
      </p>
    </Card>
  );
}
