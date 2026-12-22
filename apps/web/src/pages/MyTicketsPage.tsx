import {
  CalendarDays,
  CreditCard,
  Download,
  MapPin,
  Search,
  Ticket,
  Timer,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import type { BookingItem } from "../api/client.ts";
import { BookingDetailModal } from "../components/BookingDetailModal.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";

type BookingTab = "all" | "pending_payment" | "confirmed" | "failed";

interface MyTicketsPageProps {
  bookings: BookingItem[];
  formatRupiah: (amount: number) => string;
  formatDate: (dateStr: string) => string;
  onExploreEvents: () => void;
  onPay: (bookingId: string) => void;
  onDownloadTicket: (bookingId: string) => void;
  onCancel: (bookingId: string) => void;
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function statusMeta(status: BookingItem["status"]) {
  switch (status) {
    case "confirmed":
      return { label: "Berhasil", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "pending_payment":
      return { label: "Belum Bayar", cls: "bg-amber-50 text-amber-700 border-amber-200" };
    case "cancelled":
      return { label: "Dibatalkan", cls: "bg-rose-50 text-rose-700 border-rose-200" };
    case "expired":
      return { label: "Gagal / Kadaluarsa", cls: "bg-slate-100 text-slate-600 border-slate-200" };
  }
}

export function MyTicketsPage({
  bookings,
  formatRupiah,
  formatDate,
  onExploreEvents,
  onPay,
  onDownloadTicket,
  onCancel,
}: MyTicketsPageProps) {
  const [bookingTab, setBookingTab] = useState<BookingTab>("all");
  const [selectedBookingDetail, setSelectedBookingDetail] = useState<BookingItem | null>(null);

  const nowMs = Date.now();

  // Hilangkan pesanan yang belum dibayar / expired jika sudah melewati 24 jam
  const visibleBookings = bookings.filter((b) => {
    if (b.status === "pending_payment" || b.status === "expired") {
      const ageMs = nowMs - new Date(b.createdAt).getTime();
      if (ageMs >= TWENTY_FOUR_HOURS_MS) return false;
    }
    return true;
  });

  const filteredBookings = visibleBookings.filter((b) => {
    if (bookingTab === "all") return true;
    if (bookingTab === "pending_payment") return b.status === "pending_payment";
    if (bookingTab === "confirmed") return b.status === "confirmed";
    return b.status === "cancelled" || b.status === "expired";
  });

  const counts = {
    all: visibleBookings.length,
    pending_payment: visibleBookings.filter((b) => b.status === "pending_payment").length,
    confirmed: visibleBookings.filter((b) => b.status === "confirmed").length,
    failed: visibleBookings.filter((b) => b.status === "cancelled" || b.status === "expired").length,
  };

  const formatRemaining24h = (createdAt: string) => {
    const diff = TWENTY_FOUR_HOURS_MS - (nowMs - new Date(createdAt).getTime());
    if (diff <= 0) return "0m";
    const hours = Math.floor(diff / (60 * 60 * 1000));
    const mins = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
    return `${hours}j ${mins}m`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tiket Saya</h1>
          <p className="mt-1 text-sm text-slate-500">
            Riwayat pemesanan tiket Anda. Pesanan yang belum dibayar akan otomatis hilang setelah 24 jam.
          </p>
        </div>
        <Button size="sm" onClick={onExploreEvents} className="self-start">
          <Search className="h-3.5 w-3.5" />
          Jelajahi Event
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E6ED] pb-3">
        {[
          { key: "all" as const, label: "Semua", count: counts.all },
          { key: "pending_payment" as const, label: "Belum Bayar", count: counts.pending_payment },
          { key: "confirmed" as const, label: "Berhasil", count: counts.confirmed },
          { key: "failed" as const, label: "Gagal / Batal", count: counts.failed },
        ].map((tab) => {
          const active = bookingTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setBookingTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-[#1746A2] text-white shadow-xs"
                  : "border border-[#E2E6ED] bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E2E6ED] bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6F7F9] text-[#1746A2]">
            <Ticket className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Belum ada tiket pada kategori ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pesan tiket event favoritmu sekarang dan kelola semuanya dari sini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredBookings.map((b) => {
            const meta = statusMeta(b.status);
            return (
              <Card
                key={b.id}
                className="flex flex-col justify-between transition hover:border-[#1746A2]/30 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#F6F7F9] px-2.5 py-1 font-mono text-xs font-bold text-[#1746A2]">
                      {b.bookingCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.cls}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold text-slate-900 line-clamp-1">
                    {b.eventTitle}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="line-clamp-1">{b.eventVenue}</span>
                  </p>
                  {b.eventStartsAt && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {formatDate(b.eventStartsAt)}
                    </p>
                  )}

                  <div className="mt-3.5 flex items-center justify-between rounded-xl border border-[#E2E6ED] bg-[#F6F7F9] px-3.5 py-2.5 text-sm">
                    <span className="font-medium text-slate-700">
                      {b.ticketTypeName} × {b.quantity}
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatRupiah(b.totalPriceIdr)}
                    </span>
                  </div>

                  {b.status === "pending_payment" && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                      <Timer className="h-3.5 w-3.5" />
                      Sisa waktu bayar: {formatRemaining24h(b.createdAt)} (otomatis hilang setelah 24 jam)
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E2E6ED] pt-4">
                  <Button variant="secondary" size="sm" onClick={() => setSelectedBookingDetail(b)}>
                    Detail
                  </Button>

                  {b.status === "pending_payment" && (
                    <Button variant="primary" size="sm" className="flex-1" onClick={() => onPay(b.id)}>
                      <CreditCard className="h-3.5 w-3.5" />
                      Bayar Sekarang
                    </Button>
                  )}

                  {b.status === "confirmed" && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => onDownloadTicket(b.id)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Unduh E-Tiket PDF
                    </Button>
                  )}

                  {(b.status === "pending_payment" || b.status === "confirmed") && (
                    <Button variant="danger" size="sm" onClick={() => onCancel(b.id)}>
                      <XCircle className="h-3.5 w-3.5" />
                      Batalkan
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {selectedBookingDetail && (
        <BookingDetailModal
          booking={selectedBookingDetail}
          statusLabel={statusMeta(selectedBookingDetail.status).label}
          statusClass={statusMeta(selectedBookingDetail.status).cls}
          formatRupiah={formatRupiah}
          formatDate={formatDate}
          onClose={() => setSelectedBookingDetail(null)}
          onPay={onPay}
          onDownloadTicket={onDownloadTicket}
        />
      )}
    </div>
  );
}
