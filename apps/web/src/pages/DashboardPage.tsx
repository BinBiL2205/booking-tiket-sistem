import { CalendarDays, CheckCircle2, Clock, Ticket, Trash2, TrendingUp, UserCheck, Users, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AttendeeItem, ManagedEventItem, RoleUpgradeRequestItem, User } from "../api/client.ts";
import { formatRupiah, statusBadgeClass } from "../utils/formatters.ts";

interface DashboardPageProps {
  user: User | null;
  totalRevenue: number;
  totalTicketsSold: number;
  managedEvents: ManagedEventItem[];
  attendees: AttendeeItem[];
  attendeeEventTitle: string | null;
  evTitle: string;
  evVenue: string;
  evDescription: string;
  evStartsAt: string;
  evEndsAt: string;
  evStatus: "draft" | "published" | "cancelled" | "archived";
  ticketEventId: string;
  ticketName: string;
  ticketPrice: string;
  ticketQuota: string;
  setEvTitle: (v: string) => void;
  setEvVenue: (v: string) => void;
  setEvDescription: (v: string) => void;
  setEvStartsAt: (v: string) => void;
  setEvEndsAt: (v: string) => void;
  setEvStatus: (v: "draft" | "published" | "cancelled" | "archived") => void;
  setTicketEventId: (v: string) => void;
  setTicketName: (v: string) => void;
  setTicketPrice: (v: string) => void;
  setTicketQuota: (v: string) => void;
  handleCreateEvent: (e: FormEvent) => Promise<void>;
  handleAddTicketType: (e: FormEvent) => Promise<void>;
  handleViewAttendees: (ev: ManagedEventItem) => Promise<void>;
  handleChangeStatus: (
    ev: ManagedEventItem,
    nextStatus: "draft" | "published" | "cancelled" | "archived",
  ) => Promise<void>;
  handleDeleteEvent: (ev: ManagedEventItem) => Promise<void>;
  roleRequests?: RoleUpgradeRequestItem[];
  handleReviewRoleRequest?: (
    requestId: string,
    status: "approved" | "rejected",
  ) => Promise<void>;
}

export function DashboardPage({
  user,
  totalRevenue,
  totalTicketsSold,
  managedEvents,
  attendees,
  attendeeEventTitle,
  evTitle,
  evVenue,
  evDescription,
  evStartsAt,
  evEndsAt,
  evStatus,
  ticketEventId,
  ticketName,
  ticketPrice,
  ticketQuota,
  setEvTitle,
  setEvVenue,
  setEvDescription,
  setEvStartsAt,
  setEvEndsAt,
  setEvStatus,
  setTicketEventId,
  setTicketName,
  setTicketPrice,
  setTicketQuota,
  handleCreateEvent,
  handleAddTicketType,
  handleViewAttendees,
  handleChangeStatus,
  handleDeleteEvent,
  roleRequests = [],
  handleReviewRoleRequest,
}: DashboardPageProps) {
  const [evBannerUrl, setEvBannerUrl] = useState("");
  const [toastError, setToastError] = useState<string | null>(null);

  const showErrorToast = (message: string) => {
    setToastError(message);
    setTimeout(() => setToastError(null), 5000);
  };

  const onSubmitCreateEvent = async (e: FormEvent) => {
    if (evTitle.trim() && evBannerUrl.trim()) {
      try {
        const raw = localStorage.getItem("event_banner_map");
        const map: Record<string, string> = raw
          ? (JSON.parse(raw) as Record<string, string>)
          : {};
        map[evTitle.trim()] = evBannerUrl.trim();
        localStorage.setItem("event_banner_map", JSON.stringify(map));
      } catch {
        // ignore storage errors
      }
    }
    await handleCreateEvent(e);
    setEvBannerUrl("");
  };

  const onClickDeleteEvent = async (ev: ManagedEventItem) => {
    try {
      await handleDeleteEvent(ev);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Event tidak dapat dihapus karena sudah memiliki riwayat booking.";
      showErrorToast(message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Dashboard {user?.role === "admin" ? "Admin" : "Organizer"}
        </h1>
        <p className="text-sm text-slate-500">
          Pantau revenue, kelola event, atur kuota tiket, dan lihat daftar
          peserta.
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Total Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatRupiah(totalRevenue)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Tiket Terjual</span>
            <Ticket className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {totalTicketsSold}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Event Dikelola</span>
            <CalendarDays className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {managedEvents.length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={onSubmitCreateEvent}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="text-base font-bold text-slate-900">
            Buat Event Baru
          </h2>
          <input
            required
            placeholder="Judul Event"
            value={evTitle}
            onChange={(e) => setEvTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Lokasi / Venue"
            value={evVenue}
            onChange={(e) => setEvVenue(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div>
            <input
              type="url"
              placeholder="URL Gambar / Banner Event (opsional)"
              value={evBannerUrl}
              onChange={(e) => setEvBannerUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {evBannerUrl.trim() && (
              <img
                src={evBannerUrl}
                alt="Preview banner event"
                className="mt-2 h-28 w-full rounded-lg border border-slate-200 object-cover"
              />
            )}
          </div>
          <textarea
            required
            rows={3}
            placeholder="Deskripsi Event (min. 10 karakter)"
            value={evDescription}
            onChange={(e) => setEvDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Mulai
              </label>
              <input
                required
                type="datetime-local"
                value={evStartsAt}
                onChange={(e) => setEvStartsAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Selesai
              </label>
              <input
                required
                type="datetime-local"
                value={evEndsAt}
                onChange={(e) => setEvEndsAt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
          </div>
          <select
            value={evStatus}
            onChange={(e) =>
              setEvStatus(
                e.target.value as
                  | "draft"
                  | "published"
                  | "cancelled"
                  | "archived",
              )
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="cancelled">Cancelled</option>
            <option value="archived">Archived</option>
          </select>
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Simpan Event
          </button>
        </form>

        <form
          onSubmit={handleAddTicketType}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <h2 className="text-base font-bold text-slate-900">
            Tambah Jenis Tiket
          </h2>
          <select
            required
            value={ticketEventId}
            onChange={(e) => setTicketEventId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {managedEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Nama Tiket (mis. Early Bird / VIP)"
            value={ticketName}
            onChange={(e) => setTicketName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Harga (IDR)
              </label>
              <input
                required
                type="text"
                inputMode="numeric"
                placeholder="Contoh: 150000 atau 150.000"
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Kuota Total
              </label>
              <input
                required
                type="number"
                min={1}
                value={ticketQuota}
                onChange={(e) => setTicketQuota(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Tambah Tiket
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Daftar Event & Revenue
        </h2>
        <div className="space-y-2.5">
          {managedEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-slate-900">{ev.title}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${statusBadgeClass(
                      ev.status,
                    )}`}
                  >
                    {ev.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {ev.venue} · Terjual <strong>{ev.ticketsSold}</strong> tiket ·
                  Revenue{" "}
                  <strong className="text-emerald-700">
                    {formatRupiah(ev.revenueIdr)}
                  </strong>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleViewAttendees(ev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  <Users className="h-3.5 w-3.5" />
                  Peserta
                </button>
                <select
                  aria-label={`Ubah status ${ev.title}`}
                  value={ev.status}
                  onChange={(e) =>
                    handleChangeStatus(
                      ev,
                      e.target.value as
                        | "draft"
                        | "published"
                        | "cancelled"
                        | "archived",
                    )
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="archived">Archived</option>
                </select>
                <button
                  type="button"
                  onClick={() => onClickDeleteEvent(ev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {attendeeEventTitle && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Peserta: {attendeeEventTitle}
          </h2>
          {attendees.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada peserta pada event ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Kode</th>
                    <th className="py-2 pr-3">Nama</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Tiket</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {attendees.map((a) => (
                    <tr key={a.bookingId} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-mono text-xs">
                        {a.bookingCode}
                      </td>
                      <td className="py-2.5 pr-3 font-medium">
                        {a.attendeeName}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {a.attendeeEmail}
                      </td>
                      <td className="py-2.5 pr-3">{a.ticketTypeName}</td>
                      <td className="py-2.5 pr-3">{a.quantity}</td>
                      <td className="py-2.5 pr-3 font-medium">
                        {formatRupiah(a.totalPriceIdr)}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${statusBadgeClass(
                            a.status,
                          )}`}
                        >
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ADMIN: Pengajuan Role Organizer */}
      {user?.role === "admin" && (
        <div className="mt-8 rounded-2xl border border-[#E2E6ED] bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <UserCheck className="h-5 w-5 text-[#1746A2]" />
              <h3 className="text-lg font-bold text-[#17202E]">
                Pengajuan Menjadi Organizer
              </h3>
              {roleRequests.filter((r) => r.status === "pending").length > 0 && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  {roleRequests.filter((r) => r.status === "pending").length} menunggu
                </span>
              )}
            </div>
          </div>

          {roleRequests.length === 0 ? (
            <p className="text-sm text-[#5A6577]">
              Belum ada pengajuan role organizer dari attendee.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6ED] text-xs font-semibold uppercase text-[#5A6577]">
                    <th className="py-2.5 pr-3">Pemohon</th>
                    <th className="py-2.5 pr-3">Organisasi</th>
                    <th className="py-2.5 pr-3">Alasan</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F6]">
                  {roleRequests.map((reqItem) => (
                    <tr key={reqItem.id} className="align-top">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-[#17202E]">
                          {reqItem.fullName ?? "-"}
                        </div>
                        <div className="text-xs text-[#5A6577]">
                          {reqItem.email ?? "-"}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-medium text-[#17202E]">
                        {reqItem.organizationName}
                      </td>
                      <td className="max-w-xs py-3 pr-3 text-xs leading-relaxed text-[#5A6577]">
                        {reqItem.reason}
                      </td>
                      <td className="py-3 pr-3">
                        {reqItem.status === "pending" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            Menunggu
                          </span>
                        ) : reqItem.status === "approved" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Disetujui
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                            <XCircle className="h-3 w-3" />
                            Ditolak
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {reqItem.status === "pending" && handleReviewRoleRequest ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewRoleRequest(reqItem.id, "approved")
                              }
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewRoleRequest(reqItem.id, "rejected")
                              }
                              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#5A6577]">Selesai</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {toastError && (
        <div
          role="alert"
          className="fixed top-4 right-4 z-50 max-w-md rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <span>{toastError}</span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="font-semibold text-red-600 hover:text-red-900"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
