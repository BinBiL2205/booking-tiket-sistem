import { CheckCircle2, Clock, LayoutDashboard, Send, ShieldCheck, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "../api/client.ts";
import { Button } from "./ui/Button.tsx";

interface RoleUpgradeRequest {
  requestedRole: "organizer";
  organizationName: string;
  reason: string;
  submittedAt: string;
  status: "pending";
}

interface AccountSettingsModalProps {
  open: boolean;
  user: User;
  onClose: () => void;
  onGoDashboard: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const ROLE_LABEL: Record<User["role"], string> = {
  attendee: "Attendee (Peserta)",
  organizer: "Organizer (Penyelenggara)",
  admin: "Admin (Pengelola Platform)",
};

export function AccountSettingsModal({
  open,
  user,
  onClose,
  onGoDashboard,
  onSuccess,
  onError,
}: AccountSettingsModalProps) {
  const storageKey = `roleUpgradeRequest:${user.id}`;
  const [organizationName, setOrganizationName] = useState("");
  const [reason, setReason] = useState("");
  const [existingRequest, setExistingRequest] = useState<RoleUpgradeRequest | null>(null);

  useEffect(() => {
    if (!open) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        setExistingRequest(JSON.parse(saved) as RoleUpgradeRequest);
      } else {
        setExistingRequest(null);
      }
    } catch {
      setExistingRequest(null);
    }
  }, [open, storageKey]);

  if (!open) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!organizationName.trim() || !reason.trim()) {
      onError("Mohon lengkapi nama organisasi dan alasan pengajuan.");
      return;
    }

    const payload: RoleUpgradeRequest = {
      requestedRole: "organizer",
      organizationName: organizationName.trim(),
      reason: reason.trim(),
      submittedAt: new Date().toISOString(),
      status: "pending",
    };

    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
      setExistingRequest(payload);
      setOrganizationName("");
      setReason("");
      onSuccess(
        "Pengajuan menjadi Organizer berhasil dikirim! Menunggu persetujuan Admin.",
      );
      onClose();
    } catch {
      onError("Gagal menyimpan pengajuan. Silakan coba lagi.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E2E6ED] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#17202E]">Pengaturan Akun</h2>
            <p className="text-xs text-[#5A6577]">
              Informasi profil dan pengajuan akses role
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan akun"
            className="rounded-lg p-1.5 text-[#5A6577] transition hover:bg-[#F6F7F9] hover:text-[#17202E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 rounded-xl border border-[#E2E6ED] bg-[#F6F7F9] p-4 text-sm">
          <div className="font-semibold text-[#17202E]">{user.fullName}</div>
          <div className="text-xs text-[#5A6577]">{user.email}</div>
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#E8EEFA] px-3 py-1 text-xs font-semibold text-[#1746A2]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Role saat ini: {ROLE_LABEL[user.role]}</span>
          </div>
        </div>

        {user.role === "attendee" ? (
          existingRequest ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="mb-1 flex items-center gap-2 font-semibold">
                <Clock className="h-4 w-4 text-amber-600" />
                <span>Pengajuan Sedang Ditinjau</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-800">
                Pengajuan menjadi <strong>Organizer</strong> untuk{" "}
                <strong>{existingRequest.organizationName}</strong> sudah dikirim dan
                menunggu persetujuan Admin.
              </p>
              <div className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-xs text-amber-900">
                Alasan: {existingRequest.reason}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[#17202E]">
                  Ajukan Menjadi Organizer
                </h3>
                <p className="mt-0.5 text-xs text-[#5A6577]">
                  Ingin membuat dan mengelola event sendiri? Kirim pengajuan untuk
                  ditinjau oleh Admin.
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#17202E]">
                  Nama Organisasi / Komunitas
                </label>
                <input
                  type="text"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="Contoh: Komunitas Musik Senja"
                  className="w-full rounded-lg border border-[#D4DAE4] px-3 py-2 text-sm text-[#17202E] focus:border-[#1746A2] focus:outline-none focus:ring-2 focus:ring-[#1746A2]/15"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#17202E]">
                  Alasan Pengajuan
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ceritakan singkat event yang ingin Anda selenggarakan..."
                  className="w-full rounded-lg border border-[#D4DAE4] px-3 py-2 text-sm text-[#17202E] focus:border-[#1746A2] focus:outline-none focus:ring-2 focus:ring-[#1746A2]/15"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="secondary" type="button" onClick={onClose}>
                  Batal
                </Button>
                <Button variant="primary" type="submit">
                  <Send className="h-4 w-4" />
                  <span>Kirim Pengajuan</span>
                </Button>
              </div>
            </form>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div className="text-xs leading-relaxed">
                Akun Anda sudah memiliki akses{" "}
                <strong>{ROLE_LABEL[user.role]}</strong> untuk mengelola event dan
                dashboard.
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" type="button" onClick={onClose}>
                Tutup
              </Button>
              <Button
                variant="primary"
                type="button"
                onClick={() => {
                  onClose();
                  onGoDashboard();
                }}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Buka Dashboard</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
