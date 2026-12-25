import { CheckCircle2, Clock, LayoutDashboard, Send, ShieldCheck, X, XCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, type RoleUpgradeRequestItem, type User } from "../api/client.ts";
import { Button } from "./ui/Button.tsx";

interface AccountSettingsModalProps {
  open: boolean;
  token: string;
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
  token,
  user,
  onClose,
  onGoDashboard,
  onSuccess,
  onError,
}: AccountSettingsModalProps) {
  const [organizationName, setOrganizationName] = useState("");
  const [reason, setReason] = useState("");
  const [existingRequest, setExistingRequest] = useState<RoleUpgradeRequestItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || user.role !== "attendee") return;
    let active = true;
    setLoading(true);
    api
      .getMyRoleRequest(token)
      .then((res) => {
        if (active) setExistingRequest(res.request);
      })
      .catch(() => {
        if (active) setExistingRequest(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, token, user.role]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!organizationName.trim() || reason.trim().length < 10) {
      onError("Nama organisasi wajib diisi dan alasan minimal 10 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createRoleRequest(token, {
        organizationName: organizationName.trim(),
        reason: reason.trim(),
      });
      setExistingRequest(res.request);
      setOrganizationName("");
      setReason("");
      onSuccess(
        "Pengajuan menjadi Organizer berhasil dikirim! Admin akan meninjau pengajuan Anda.",
      );
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal mengirim pengajuan.");
    } finally {
      setSubmitting(false);
    }
  }

  const showForm =
    !loading && (!existingRequest || existingRequest.status === "rejected");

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
          <div className="space-y-4">
            {loading && (
              <p className="text-xs text-[#5A6577]">Memuat status pengajuan...</p>
            )}

            {!loading && existingRequest?.status === "pending" && (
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
            )}

            {!loading && existingRequest?.status === "approved" && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <div className="mb-1 flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Pengajuan Disetujui!</span>
                </div>
                <p className="text-xs leading-relaxed text-emerald-800">
                  Akun Anda telah disetujui menjadi <strong>Organizer</strong>. Silakan{" "}
                  <strong>keluar lalu masuk kembali</strong> agar menu Dashboard muncul.
                </p>
              </div>
            )}

            {!loading && existingRequest?.status === "rejected" && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                <div className="mb-1 flex items-center gap-2 font-semibold">
                  <XCircle className="h-4 w-4 text-rose-600" />
                  <span>Pengajuan Sebelumnya Ditolak</span>
                </div>
                <p className="text-xs leading-relaxed text-rose-800">
                  {existingRequest.adminNote
                    ? `Catatan Admin: ${existingRequest.adminNote}`
                    : "Silakan perbarui informasi pengajuan Anda dan ajukan kembali."}
                </p>
              </div>
            )}

            {showForm && (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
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
                    Alasan Pengajuan (min. 10 karakter)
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
                  <Button variant="primary" type="submit" disabled={submitting}>
                    <Send className="h-4 w-4" />
                    <span>{submitting ? "Mengirim..." : "Kirim Pengajuan"}</span>
                  </Button>
                </div>
              </form>
            )}
          </div>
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
