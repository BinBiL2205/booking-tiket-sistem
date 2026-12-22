import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  Heart,
  Landmark,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Share2,
  Ticket,
  Timer,
  Users,
  Wallet,
} from "lucide-react";
import type { EventDetail, User } from "../api/client.ts";
import { formatDate, formatRupiah } from "../utils/formatters.ts";

export type CheckoutStep = "detail" | "buyer" | "payment" | "eticket";
export type PaymentMethod = "qris" | "va" | "ewallet" | "card";

export interface RecentBookingSummary {
  id: string;
  bookingCode: string;
  ticketName: string;
  quantity: number;
  totalPriceIdr: number;
  status: "pending_payment" | "confirmed";
}

interface EventCheckoutPageProps {
  selectedEvent: EventDetail;
  user: User | null;
  checkoutStep: CheckoutStep;
  selectedTicketId: string | null;
  quantities: Record<string, number>;
  favorites: Record<string, boolean>;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  sameAsAccount: boolean;
  buyerErrors: { name?: string; email?: string; phone?: string };
  paymentMethod: PaymentMethod;
  promoCode: string;
  promoDiscount: number;
  countdownSec: number;
  isPaying: boolean;
  recentBooking: RecentBookingSummary | null;
  setSelectedEvent: (ev: EventDetail | null) => void;
  setCheckoutStep: (step: CheckoutStep) => void;
  setSelectedTicketId: (id: string | null) => void;
  updateQuantity: (
    ticketTypeId: string,
    ticketNameLabel: string,
    unitPrice: number,
    delta: number,
    maxQuota: number,
  ) => void;
  toggleFavorite: (eventId: string) => void;
  showToast: (msg: string) => void;
  setBuyerName: (v: string) => void;
  setBuyerEmail: (v: string) => void;
  setBuyerPhone: (v: string) => void;
  setSameAsAccount: (v: boolean) => void;
  setBuyerErrors: (v: { name?: string; email?: string; phone?: string }) => void;
  setPaymentMethod: (v: PaymentMethod) => void;
  setPromoCode: (v: string) => void;
  setIsPaying: (v: boolean) => void;
  setView: (view: "events" | "bookings" | "dashboard" | "auth") => void;
  formatCountdown: (sec: number) => string;
  handleApplyPromo: () => void;
  handleBook: (
    ticketTypeId: string,
    ticketNameLabel: string,
    unitPrice: number,
    maxQuota: number,
  ) => Promise<boolean>;
  handlePay: (bookingId: string) => Promise<void>;
  handleCheckPaymentStatus: () => Promise<void>;
  handleDownloadTicket: (bookingId: string) => Promise<void>;
  loadBookings: () => Promise<void>;
}

export function EventCheckoutPage({
  selectedEvent,
  user,
  checkoutStep,
  selectedTicketId,
  quantities,
  favorites,
  buyerName,
  buyerEmail,
  buyerPhone,
  sameAsAccount,
  buyerErrors,
  paymentMethod,
  promoCode,
  promoDiscount,
  countdownSec,
  isPaying,
  recentBooking,
  setSelectedEvent,
  setCheckoutStep,
  setSelectedTicketId,
  updateQuantity,
  toggleFavorite,
  showToast,
  setBuyerName,
  setBuyerEmail,
  setBuyerPhone,
  setSameAsAccount,
  setBuyerErrors,
  setPaymentMethod,
  setPromoCode,
  setIsPaying,
  setView,
  formatCountdown,
  handleApplyPromo,
  handleBook,
  handlePay,
  handleCheckPaymentStatus,
  handleDownloadTicket,
  loadBookings,
}: EventCheckoutPageProps) {
          const activeTicket =
            selectedEvent.ticketTypes.find((t) => t.id === selectedTicketId) ??
            selectedEvent.ticketTypes[0] ??
            null;
          const activeQty = activeTicket ? (quantities[activeTicket.id] ?? 1) : 1;
          const ticketSubtotal = activeTicket ? activeTicket.priceIdr * activeQty : 0;
          const serviceFee = ticketSubtotal > 0 ? 5000 : 0;
          const grandTotal = Math.max(0, ticketSubtotal + serviceFee - promoDiscount);

          return (
            <div className="space-y-6 pb-20 lg:pb-0">
              {/* Breadcrumb */}
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#5A6577]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEvent(null);
                    setCheckoutStep("detail");
                  }}
                  className="hover:text-[#1746A2]"
                >
                  Beranda
                </button>
                <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setCheckoutStep("detail")}
                  className="hover:text-[#1746A2]"
                >
                  Event
                </button>
                <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate font-semibold text-[#17202E]">{selectedEvent.title}</span>
              </nav>

              {/* Stepper */}
              <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#E2E6ED] bg-white px-4 py-3 text-xs font-semibold">
                {(
                  [
                    { key: "detail", label: "1. Detail event" },
                    { key: "buyer", label: "2. Data pemesan" },
                    { key: "payment", label: "3. Pembayaran" },
                    { key: "eticket", label: "4. E-ticket" },
                  ] as const
                ).map((s, idx) => (
                  <div key={s.key} className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 ${
                        checkoutStep === s.key
                          ? "bg-[#E8EEFA] text-[#1746A2]"
                          : "text-[#5A6577]"
                      }`}
                    >
                      {s.label}
                    </span>
                    {idx < 3 && (
                      <ChevronRight size={14} strokeWidth={1.75} className="text-[#E2E6ED]" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>

              {/* STEP 1: DETAIL EVENT */}
              {checkoutStep === "detail" && (
                <>
                  {selectedEvent.status === "cancelled" && (
                    <div className="rounded-[12px] border border-[#B42318]/30 bg-[#B42318]/10 px-4 py-3 text-sm font-semibold text-[#B42318]">
                      Event ini telah dibatalkan oleh penyelenggara.
                    </div>
                  )}

                  {/* Banner 16:6 */}
                  <div className="aspect-[16/6] w-full overflow-hidden rounded-[12px] border border-[#E2E6ED] bg-[#17202E]">
                    <img
                      src="https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80"
                      alt={selectedEvent.title}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="grid gap-6 lg:grid-cols-3">
                    {/* Left 2/3 */}
                    <div className="space-y-6 lg:col-span-2">
                      <div className="rounded-[12px] border border-[#E2E6ED] bg-white p-6">
                        <div className="flex items-start justify-between gap-4">
                          <h1 className="text-2xl font-extrabold text-[#17202E]">
                            {selectedEvent.title}
                          </h1>
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              aria-label="Bagikan event"
                              onClick={() => {
                                void navigator.clipboard?.writeText(window.location.href);
                                showToast("Tautan event disalin ke clipboard");
                              }}
                              className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E2E6ED] bg-white text-[#17202E] hover:border-[#1746A2]"
                            >
                              <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Simpan favorit"
                              onClick={() => toggleFavorite(selectedEvent.id)}
                              className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#E2E6ED] bg-white text-[#17202E] hover:border-[#1746A2]"
                            >
                              <Heart
                                size={16}
                                strokeWidth={1.75}
                                aria-hidden="true"
                                className={
                                  favorites[selectedEvent.id] ? "fill-[#B42318] text-[#B42318]" : ""
                                }
                              />
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2 text-sm text-[#5A6577]">
                          <p className="flex items-center gap-2">
                            <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span>
                              {formatDate(selectedEvent.startsAt)} — {formatDate(selectedEvent.endsAt)}
                            </span>
                          </p>
                          <p className="flex items-center gap-2">
                            <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span>{selectedEvent.venue}</span>
                          </p>
                        </div>

                        {/* Anchor Tabs */}
                        <div className="mt-6 flex gap-4 border-t border-[#E2E6ED] pt-4 text-sm font-semibold">
                          {[
                            { id: "sec-tentang", label: "Tentang" },
                            { id: "sec-tiket", label: "Tiket" },
                            { id: "sec-lokasi", label: "Lokasi" },
                            { id: "sec-sk", label: "S&K" },
                          ].map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() =>
                                document.getElementById(tab.id)?.scrollIntoView({ behavior: "smooth" })
                              }
                              className="text-[#5A6577] hover:text-[#1746A2]"
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <section
                        id="sec-tentang"
                        className="rounded-[12px] border border-[#E2E6ED] bg-white p-6"
                      >
                        <h2 className="text-lg font-bold text-[#17202E]">Tentang Event</h2>
                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5A6577]">
                          {selectedEvent.description}
                        </p>
                      </section>

                      <section
                        id="sec-tiket"
                        className="space-y-3 rounded-[12px] border border-[#E2E6ED] bg-white p-6"
                      >
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-bold text-[#17202E]">Kategori Tiket</h2>
                          <span className="text-xs font-medium text-[#5A6577]">
                            Maksimal 5 tiket per transaksi
                          </span>
                        </div>
                        {selectedEvent.ticketTypes.map((tt) => {
                          const qty = quantities[tt.id] ?? 1;
                          const soldOut = tt.availableQuota <= 0;
                          const lowStock = !soldOut && tt.availableQuota <= 5;
                          const isSelected = activeTicket?.id === tt.id && !soldOut;

                          return (
                            <div
                              key={tt.id}
                              onClick={() => {
                                if (!soldOut) setSelectedTicketId(tt.id);
                              }}
                              className={`cursor-pointer rounded-[12px] p-4 transition ${
                                soldOut
                                  ? "cursor-not-allowed border border-[#E2E6ED] bg-[#F6F7F9] text-[#5A6577]"
                                  : isSelected
                                    ? "border-2 border-[#1746A2] bg-[#E8EEFA]"
                                    : "border border-[#E2E6ED] bg-white hover:border-[#1746A2]"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                  <p className="font-bold text-[#17202E]">{tt.name}</p>
                                  <p className="mt-0.5 text-base font-extrabold text-[#1746A2]">
                                    {formatRupiah(tt.priceIdr)}
                                  </p>
                                  <p
                                    className={`mt-1 text-xs font-medium ${
                                      soldOut
                                        ? "text-[#5A6577]"
                                        : lowStock
                                          ? "text-[#B42318]"
                                          : "text-[#157347]"
                                    }`}
                                  >
                                    {soldOut
                                      ? "Habis terjual"
                                      : lowStock
                                        ? `Sisa sedikit: ${tt.availableQuota} tiket`
                                        : `Tersedia ${tt.availableQuota} tiket`}
                                  </p>
                                </div>

                                {!soldOut && (
                                  <div
                                    className="flex items-center gap-2"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      aria-label="Kurangi jumlah"
                                      onClick={() =>
                                        updateQuantity(
                                          tt.id,
                                          tt.name,
                                          tt.priceIdr,
                                          -1,
                                          tt.availableQuota,
                                        )
                                      }
                                      className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E2E6ED] bg-white text-[#17202E] hover:border-[#1746A2]"
                                    >
                                      <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
                                    </button>
                                    <span className="w-7 text-center text-sm font-bold">{qty}</span>
                                    <button
                                      type="button"
                                      aria-label="Tambah jumlah"
                                      onClick={() =>
                                        updateQuantity(
                                          tt.id,
                                          tt.name,
                                          tt.priceIdr,
                                          1,
                                          tt.availableQuota,
                                        )
                                      }
                                      className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E2E6ED] bg-white text-[#17202E] hover:border-[#1746A2]"
                                    >
                                      <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </section>

                      <section
                        id="sec-lokasi"
                        className="rounded-[12px] border border-[#E2E6ED] bg-white p-6"
                      >
                        <h2 className="text-lg font-bold text-[#17202E]">Lokasi</h2>
                        <p className="mt-2 flex items-center gap-2 text-sm text-[#5A6577]">
                          <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                          {selectedEvent.venue}
                        </p>
                      </section>

                      <section
                        id="sec-sk"
                        className="rounded-[12px] border border-[#E2E6ED] bg-white p-6"
                      >
                        <h2 className="text-lg font-bold text-[#17202E]">Syarat &amp; Ketentuan</h2>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#5A6577]">
                          <li>Maksimal pembelian 5 tiket per transaksi.</li>
                          <li>E-ticket PDF dengan QR code wajib ditunjukkan saat registrasi ulang.</li>
                          <li>Pembayaran diselesaikan dalam batas waktu 15 menit.</li>
                        </ul>
                      </section>
                    </div>

                    {/* Right 1/3 Sticky Summary */}
                    <aside className="hidden lg:block">
                      <div className="sticky top-24 rounded-[12px] border border-[#E2E6ED] bg-white p-6">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#5A6577]">
                          Ringkasan pesanan
                        </p>
                        {activeTicket ? (
                          <div className="mt-4 space-y-3">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-[#5A6577]">
                                {activeQty} × {activeTicket.name}
                              </span>
                              <span className="font-bold text-[#17202E]">
                                {formatRupiah(ticketSubtotal)}
                              </span>
                            </div>
                            <div className="border-t border-[#E2E6ED] pt-3">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-[#5A6577]">Total</span>
                                <span className="text-xl font-extrabold text-[#1746A2]">
                                  {formatRupiah(ticketSubtotal)}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={activeTicket.availableQuota <= 0}
                              onClick={() => {
                                if (user && sameAsAccount) {
                                  setBuyerName(user.fullName);
                                  setBuyerEmail(user.email);
                                }
                                setCheckoutStep("buyer");
                              }}
                              className="mt-2 min-h-[44px] w-full rounded-[8px] bg-[#1746A2] text-sm font-semibold text-white hover:bg-[#103578] disabled:cursor-not-allowed disabled:bg-[#E2E6ED] disabled:text-[#5A6577]"
                            >
                              Pesan tiket
                            </button>
                          </div>
                        ) : (
                          <p className="mt-3 text-sm text-[#5A6577]">Belum ada tiket tersedia.</p>
                        )}
                      </div>
                    </aside>
                  </div>

                  {/* Mobile Sticky Bottom Bar */}
                  {activeTicket && (
                    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-[#E2E6ED] bg-white px-4 py-3 lg:hidden">
                      <div>
                        <p className="text-xs text-[#5A6577]">Total ({activeQty} tiket)</p>
                        <p className="text-lg font-extrabold text-[#1746A2]">
                          {formatRupiah(ticketSubtotal)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={activeTicket.availableQuota <= 0}
                        onClick={() => setCheckoutStep("buyer")}
                        className="min-h-[44px] rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578] disabled:bg-[#E2E6ED] disabled:text-[#5A6577]"
                      >
                        Pesan tiket
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* STEP 2: DATA PEMESAN */}
              {checkoutStep === "buyer" && activeTicket && (
                <div className="grid gap-6 lg:grid-cols-3">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const errs: { name?: string; email?: string; phone?: string } = {};
                      if (buyerName.trim().length < 2) errs.name = "Nama sesuai identitas wajib diisi.";
                      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim()))
                        errs.email = "Format email tidak valid.";
                      if (buyerPhone.trim().length < 9) errs.phone = "Nomor HP minimal 9 digit.";
                      setBuyerErrors(errs);
                      if (Object.keys(errs).length > 0) return;

                      const ok = await handleBook(
                        activeTicket.id,
                        activeTicket.name,
                        activeTicket.priceIdr,
                        activeTicket.availableQuota,
                      );
                      if (ok) {
                        setCheckoutStep("payment");
                      }
                    }}
                    className="space-y-4 rounded-[12px] border border-[#E2E6ED] bg-white p-6 lg:col-span-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-[#17202E]">Data Pemesan</h2>
                      {user && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1746A2]">
                          <input
                            type="checkbox"
                            checked={sameAsAccount}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setSameAsAccount(checked);
                              if (checked) {
                                setBuyerName(user.fullName);
                                setBuyerEmail(user.email);
                              }
                            }}
                          />
                          Samakan dengan data akun
                        </label>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#17202E]">
                        Nama sesuai identitas
                      </label>
                      <input
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Contoh: Bintang Nabil"
                        className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] px-3 text-sm"
                      />
                      {buyerErrors.name && (
                        <p className="mt-1 text-xs font-medium text-[#B42318]">{buyerErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#17202E]">Email</label>
                      <input
                        type="email"
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] px-3 text-sm"
                      />
                      {buyerErrors.email && (
                        <p className="mt-1 text-xs font-medium text-[#B42318]">{buyerErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#17202E]">
                        Nomor HP
                      </label>
                      <input
                        type="tel"
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="081234567890"
                        className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] px-3 text-sm"
                      />
                      {buyerErrors.phone && (
                        <p className="mt-1 text-xs font-medium text-[#B42318]">{buyerErrors.phone}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setCheckoutStep("detail")}
                        className="min-h-[44px] rounded-[8px] border border-[#E2E6ED] px-4 text-sm font-semibold text-[#17202E]"
                      >
                        Kembali
                      </button>
                      <button
                        type="submit"
                        className="min-h-[44px] flex-1 rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578]"
                      >
                        Lanjut ke pembayaran
                      </button>
                    </div>
                  </form>

                  <aside className="rounded-[12px] border border-[#E2E6ED] bg-white p-6">
                    <h3 className="text-sm font-bold text-[#17202E]">Ringkasan pesanan</h3>
                    <p className="mt-2 text-sm font-semibold text-[#17202E]">{selectedEvent.title}</p>
                    <p className="mt-1 text-xs text-[#5A6577]">{formatDate(selectedEvent.startsAt)}</p>
                    <div className="mt-4 space-y-2 border-t border-[#E2E6ED] pt-4 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#5A6577]">
                          {activeQty} × {activeTicket.name}
                        </span>
                        <span className="font-semibold">{formatRupiah(ticketSubtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5A6577]">Biaya layanan</span>
                        <span className="font-semibold">{formatRupiah(serviceFee)}</span>
                      </div>
                      <div className="flex justify-between border-t border-[#E2E6ED] pt-2 font-extrabold text-[#1746A2]">
                        <span>Total</span>
                        <span>{formatRupiah(ticketSubtotal + serviceFee)}</span>
                      </div>
                    </div>
                  </aside>
                </div>
              )}

              {/* STEP 3: PEMBAYARAN */}
              {checkoutStep === "payment" && recentBooking && (
                <div className="space-y-4">
                  <div
                    className={`flex items-center justify-between rounded-[12px] border px-4 py-3 text-sm font-semibold ${
                      countdownSec > 0
                        ? "border-[#FFB000] bg-[#FFB000]/15 text-[#17202E]"
                        : "border-[#B42318] bg-[#B42318]/10 text-[#B42318]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Timer size={20} strokeWidth={1.75} aria-hidden="true" />
                      {countdownSec > 0
                        ? `Selesaikan dalam ${formatCountdown(countdownSec)}`
                        : "Waktu habis — pesanan dibatalkan."}
                    </span>
                    {countdownSec <= 0 && (
                      <button
                        type="button"
                        onClick={() => setCheckoutStep("detail")}
                        className="rounded-[8px] bg-[#1746A2] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Pilih tiket lagi
                      </button>
                    )}
                  </div>

                  <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-4 rounded-[12px] border border-[#E2E6ED] bg-white p-6 lg:col-span-2">
                      <h2 className="text-lg font-bold text-[#17202E]">Pilih metode pembayaran</h2>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(
                          [
                            { id: "qris", label: "QRIS", icon: QrCode },
                            { id: "va", label: "Virtual Account", icon: Landmark },
                            { id: "ewallet", label: "E-Wallet", icon: Wallet },
                            { id: "card", label: "Kartu Kredit / Debit", icon: CreditCard },
                          ] as const
                        ).map(({ id, label, icon: Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setPaymentMethod(id)}
                            className={`flex min-h-[52px] items-center gap-3 rounded-[12px] px-4 text-sm font-semibold transition ${
                              paymentMethod === id
                                ? "border-2 border-[#1746A2] bg-[#E8EEFA] text-[#1746A2]"
                                : "border border-[#E2E6ED] bg-white text-[#17202E] hover:border-[#1746A2]"
                            }`}
                          >
                            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-3 pt-2">
                        <button
                          type="button"
                          disabled={isPaying || countdownSec <= 0}
                          onClick={async () => {
                            setIsPaying(true);
                            try {
                              await handlePay(recentBooking.id);
                            } finally {
                              setIsPaying(false);
                            }
                          }}
                          className="min-h-[44px] flex-1 rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578] disabled:cursor-not-allowed disabled:bg-[#E2E6ED] disabled:text-[#5A6577]"
                        >
                          {isPaying ? "Memproses..." : `Bayar ${formatRupiah(grandTotal)}`}
                        </button>
                        <button
                          type="button"
                          onClick={handleCheckPaymentStatus}
                          className="min-h-[44px] rounded-[8px] border border-[#E2E6ED] bg-white px-4 text-sm font-semibold text-[#17202E] hover:border-[#1746A2]"
                        >
                          Cek status
                        </button>
                      </div>
                    </div>

                    <aside className="space-y-4 rounded-[12px] border border-[#E2E6ED] bg-white p-6">
                      <h3 className="text-sm font-bold text-[#17202E]">Kode promo &amp; rincian</h3>
                      <div className="flex gap-2">
                        <input
                          value={promoCode}
                          onChange={(e) => setPromoCode(e.target.value)}
                          placeholder="Kode promo (mis. HEMAT10)"
                          className="min-h-[44px] flex-1 rounded-[8px] border border-[#E2E6ED] px-3 text-sm"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          className="min-h-[44px] rounded-[8px] border border-[#E2E6ED] px-3 text-xs font-semibold text-[#17202E] hover:border-[#1746A2]"
                        >
                          Pakai
                        </button>
                      </div>
                      <div className="space-y-2 border-t border-[#E2E6ED] pt-4 text-sm">
                        <div className="flex justify-between">
                          <span className="text-[#5A6577]">Harga tiket</span>
                          <span>{formatRupiah(recentBooking.totalPriceIdr)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#5A6577]">Biaya layanan</span>
                          <span>{formatRupiah(serviceFee)}</span>
                        </div>
                        {promoDiscount > 0 && (
                          <div className="flex justify-between text-[#157347]">
                            <span>Diskon promo</span>
                            <span>-{formatRupiah(promoDiscount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between border-t border-[#E2E6ED] pt-2 text-base font-extrabold text-[#1746A2]">
                          <span>Total</span>
                          <span>{formatRupiah(grandTotal)}</span>
                        </div>
                      </div>
                    </aside>
                  </div>
                </div>
              )}

              {/* STEP 4: E-TICKET */}
              {checkoutStep === "eticket" && recentBooking && (
                <div className="mx-auto max-w-md rounded-[12px] border border-[#E2E6ED] bg-white p-6 text-center">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#157347]/10 px-3 py-1 text-xs font-bold text-[#157347]">
                    <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    Pembayaran berhasil
                  </div>
                  <h2 className="mt-3 text-xl font-extrabold text-[#17202E]">
                    {selectedEvent.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#5A6577]">
                    {formatDate(selectedEvent.startsAt)} · {selectedEvent.venue}
                  </p>

                  <div className="my-5 border-t border-dashed border-[#E2E6ED]" />

                  <div className="mx-auto flex h-[200px] w-[200px] items-center justify-center rounded-[8px] border border-[#E2E6ED] bg-white p-3">
                    <QrCode size={172} strokeWidth={1.5} className="text-[#17202E]" aria-hidden="true" />
                  </div>

                  <p className="mt-4 text-sm font-bold text-[#17202E]">
                    {buyerName || user?.fullName || "Pengunjung"}
                  </p>
                  <p className="text-xs text-[#5A6577]">
                    {recentBooking.ticketName} × {recentBooking.quantity} ·{" "}
                    <span className="font-mono font-bold text-[#1746A2]">
                      {recentBooking.bookingCode}
                    </span>
                  </p>

                  <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => handleDownloadTicket(recentBooking.id)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] bg-[#1746A2] px-4 text-sm font-semibold text-white hover:bg-[#103578]"
                    >
                      <Download size={18} strokeWidth={1.75} aria-hidden="true" />
                      Unduh PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => showToast("Pengingat jadwal ditambahkan")}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] border border-[#E2E6ED] bg-white px-4 text-sm font-semibold text-[#17202E] hover:border-[#1746A2]"
                    >
                      <CalendarPlus size={18} strokeWidth={1.75} aria-hidden="true" />
                      Tambah ke kalender
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
}

