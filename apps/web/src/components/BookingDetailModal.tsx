import { CreditCard, Download, XCircle } from "lucide-react";
import type { BookingItem } from "../api/client.ts";
import { Button } from "./ui/Button.tsx";

interface BookingDetailModalProps {
  booking: BookingItem;
  statusLabel: string;
  statusClass: string;
  formatRupiah: (amount: number) => string;
  formatDate: (dateStr: string) => string;
  onClose: () => void;
  onPay: (bookingId: string) => void;
  onDownloadTicket: (bookingId: string) => void;
}

export function BookingDetailModal({
  booking,
  statusLabel,
  statusClass,
  formatRupiah,
  formatDate,
  onClose,
  onPay,
  onDownloadTicket,
}: BookingDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E6ED] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E6ED] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Detail Pemesanan
            </p>
            <h3 className="mt-0.5 font-mono text-base font-bold text-[#1746A2]">
              {booking.bookingCode}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Status</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusClass}`}>
              {statusLabel}
            </span>
          </div>
          <div className="flex items-start justify-between gap-4">
            <span className="text-slate-500">Event</span>
            <span className="text-right font-semibold text-slate-900">{booking.eventTitle}</span>
          </div>
          <div className="flex items-start justify-between gap-4">
            <span className="text-slate-500">Lokasi</span>
            <span className="text-right text-slate-700">{booking.eventVenue}</span>
          </div>
          {booking.eventStartsAt && (
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Jadwal Event</span>
              <span className="text-slate-700">{formatDate(booking.eventStartsAt)}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Tanggal Pesan</span>
            <span className="text-slate-700">{formatDate(booking.createdAt)}</span>
          </div>
          <div className="rounded-xl border border-[#E2E6ED] bg-[#F6F7F9] p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Kategori Tiket</span>
              <span>Jumlah</span>
            </div>
            <div className="mt-1 flex items-center justify-between font-semibold text-slate-900">
              <span>{booking.ticketTypeName}</span>
              <span>{booking.quantity} tiket</span>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E6ED] pt-2.5">
              <span className="text-xs font-semibold text-slate-600">Total Pembayaran</span>
              <span className="text-base font-bold text-[#1746A2]">
                {formatRupiah(booking.totalPriceIdr)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#E2E6ED] pt-4">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Tutup
          </Button>
          {booking.status === "pending_payment" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onClose();
                onPay(booking.id);
              }}
            >
              <CreditCard className="h-3.5 w-3.5" />
              Bayar Sekarang
            </Button>
          )}
          {booking.status === "confirmed" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onClose();
                onDownloadTicket(booking.id);
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Unduh E-Tiket PDF
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
