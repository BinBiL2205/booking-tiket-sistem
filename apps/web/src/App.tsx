import { AlertCircle, CheckCircle2, Ticket, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  type AttendeeItem,
  type BookingItem,
  type EventDetail,
  type EventItem,
  type ManagedEventItem,
  type PaginationMeta,
  type RoleUpgradeRequestItem,
} from "./api/client.ts";
import { AccountSettingsModal } from "./components/AccountSettingsModal.tsx";
import { Navbar } from "./components/Navbar.tsx";
import { useApp } from "./context/AppContext.tsx";
import { AuthPage } from "./pages/AuthPage.tsx";
import { DashboardPage } from "./pages/DashboardPage.tsx";
import {
  EventCheckoutPage,
  type CheckoutStep,
  type PaymentMethod,
} from "./pages/EventCheckoutPage.tsx";
import { EventsPage, type SortOption } from "./pages/EventsPage.tsx";
import { MyTicketsPage } from "./pages/MyTicketsPage.tsx";
import {
  formatDate,
  formatRupiah,
  parseIndonesianPrice,
} from "./utils/formatters.ts";

export default function App() {
  const {
    view,
    setView,
    token,
    setToken,
    user,
    setUser,
    canManage,
    toast,
    showToast,
    message,
    setMessage,
    error,
    setError,
  } = useApp();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [category, setCategory] = useState("Semua");
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [sort, setSort] = useState<SortOption>("starts_at_asc");
  const [selectedEvent, setSelectedEvent] = useState<EventDetail | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<CheckoutStep>("detail");
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerErrors, setBuyerErrors] = useState<{
    name?: string;
    email?: string;
    phone?: string;
  }>({});
  const [sameAsAccount, setSameAsAccount] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("qris");
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [countdownSec, setCountdownSec] = useState(15 * 60);
  const [isPaying, setIsPaying] = useState(false);
  const [recentBooking, setRecentBooking] = useState<{
    id: string;
    bookingCode: string;
    ticketName: string;
    quantity: number;
    totalPriceIdr: number;
    status: "pending_payment" | "confirmed";
  } | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [managedEvents, setManagedEvents] = useState<ManagedEventItem[]>([]);
  const [attendees, setAttendees] = useState<AttendeeItem[]>([]);
  const [attendeeEventTitle, setAttendeeEventTitle] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [roleRequests, setRoleRequests] = useState<RoleUpgradeRequestItem[]>([]);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Create Event form state
  const [evTitle, setEvTitle] = useState("");
  const [evVenue, setEvVenue] = useState("");
  const [evDescription, setEvDescription] = useState("");
  const [evStartsAt, setEvStartsAt] = useState("");
  const [evEndsAt, setEvEndsAt] = useState("");
  const [evStatus, setEvStatus] = useState<"draft" | "published" | "cancelled" | "archived">(
    "published",
  );

  // Add Ticket Type form state
  const [ticketEventId, setTicketEventId] = useState("");
  const [ticketName, setTicketName] = useState("");
  const [ticketPrice, setTicketPrice] = useState("100000");
  const [ticketQuota, setTicketQuota] = useState("20");

  async function fetchEvents(page = 1, searchQuery = search, sortBy = sort) {
    setError(null);
    setLoading(true);
    try {
      const res = await api.listEvents({
        page,
        limit: 6,
        search: searchQuery.trim() || undefined,
        sort: sortBy,
      });
      setEvents(res.events);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat event");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchEvents(1, "", "starts_at_asc");
  }, []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    api
      .me(token)
      .then((res) => setUser(res.user))
      .catch(() => {
        localStorage.removeItem("token");
        setToken(null);
      });
  }, [token]);

  // showToast is provided by AppContext

  useEffect(() => {
    if ((view === "bookings" || view === "dashboard") && !token) {
      setView("auth");
    } else if (view === "dashboard" && user && !canManage) {
      setView("events");
    }
  }, [view, token, user, canManage, setView]);

  useEffect(() => {
    if (!token) {
      setBookings([]);
      setManagedEvents([]);
      setAttendees([]);
      setSelectedEvent(null);
      setRecentBooking(null);
    }
  }, [token]);

  useEffect(() => {
    if (checkoutStep !== "payment" || countdownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [checkoutStep, countdownSec]);

  function formatCountdown(sec: number) {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  async function openEvent(id: string) {
    setError(null);
    setMessage(null);
    setRecentBooking(null);
    setCheckoutStep("detail");
    setPromoCode("");
    setPromoDiscount(0);
    setLoading(true);
    try {
      const res = await api.getEvent(id);
      setSelectedEvent(res.event);
      const initialQty: Record<string, number> = {};
      let firstAvailable: string | null = null;
      for (const tt of res.event.ticketTypes) {
        initialQty[tt.id] = 1;
        if (!firstAvailable && tt.availableQuota > 0) {
          firstAvailable = tt.id;
        }
      }
      setSelectedTicketId(firstAvailable);
      setQuantities(initialQty);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat event");
    } finally {
      setLoading(false);
    }
  }

  async function loadBookings() {
    if (!token) {
      setView("auth");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.myBookings(token);
      setBookings(res.bookings);
      setView("bookings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat booking");
    } finally {
      setLoading(false);
    }
  }

  async function loadDashboard() {
    if (!token) {
      setView("auth");
      return;
    }
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await api.listManagedEvents(token);
      setManagedEvents(res.events);
      setTicketEventId((prev) => prev || res.events[0]?.id || "");
      if (user?.role === "admin") {
        try {
          const reqRes = await api.listRoleRequests(token);
          setRoleRequests(reqRes.requests);
        } catch {
          setRoleRequests([]);
        }
      }
      setView("dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat dashboard organizer",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAuth(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res =
        authMode === "login"
          ? await api.login({ email, password })
          : await api.register({ fullName, email, password });
      localStorage.setItem("token", res.accessToken);
      setToken(res.accessToken);
      setUser(res.user);
      setMessage(`Selamat datang, ${res.user.fullName}!`);
      setView("events");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal");
    }
  }

  function updateQuantity(
    ticketTypeId: string,
    ticketNameLabel: string,
    unitPrice: number,
    delta: number,
    maxQuota: number,
  ) {
    const current = quantities[ticketTypeId] ?? 1;
    const next = current + delta;
    if (next < 1) {
      setError("Minimal pemesanan adalah 1 tiket.");
      return;
    }
    if (next > 5) {
      setError("Maksimal pemesanan 5 tiket per transaksi.");
      return;
    }
    if (next > maxQuota) {
      setError(`Jumlah melebihi sisa kuota tersedia (${maxQuota} tiket).`);
      return;
    }
    setError(null);
    setQuantities((prev) => ({ ...prev, [ticketTypeId]: next }));
    showToast(
      `${ticketNameLabel}: ${next} tiket (${formatRupiah(unitPrice * next)})`,
    );
  }

  async function handleBook(
    ticketTypeId: string,
    ticketNameLabel: string,
    unitPrice: number,
    maxQuota: number,
  ) {
    if (!token) {
      setView("auth");
      setError("Silakan masuk terlebih dahulu untuk melanjutkan pemesanan.");
      return false;
    }
    const quantity = quantities[ticketTypeId] ?? 1;
    if (quantity < 1 || quantity > 5) {
      setError("Jumlah tiket harus antara 1 sampai 5 per transaksi.");
      return false;
    }
    if (quantity > maxQuota) {
      setError(`Stok habis atau tidak mencukupi (tersisa ${maxQuota} tiket).`);
      setCheckoutStep("detail");
      return false;
    }

    setError(null);
    setMessage(null);
    try {
      const res = await api.createBooking(token, { ticketTypeId, quantity });
      const created = res.booking;
      setRecentBooking({
        id: created.id,
        bookingCode: created.bookingCode,
        ticketName: ticketNameLabel,
        quantity,
        totalPriceIdr: unitPrice * quantity,
        status: "pending_payment",
      });
      setCountdownSec(15 * 60);
      showToast(`Pesanan ${created.bookingCode} berhasil dibuat!`);
      const detail = await api.getEvent(selectedEvent!.id);
      setSelectedEvent(detail.event);
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Stok habis atau gagal memesan tiket.",
      );
      setCheckoutStep("detail");
      return false;
    }
  }

  function handleApplyPromo() {
    if (!promoCode.trim()) return;
    if (promoCode.trim().toUpperCase() === "HEMAT10") {
      setPromoDiscount(10000);
      showToast("Kode promo HEMAT10 diterapkan (-Rp10.000)");
    } else {
      setPromoDiscount(0);
      setError("Kode promo tidak valid atau sudah kedaluwarsa.");
    }
  }

  async function handleCheckPaymentStatus() {
    if (!token || !recentBooking) return;
    setError(null);
    try {
      const res = await api.myBookings(token);
      const found = res.bookings.find((b) => b.id === recentBooking.id);
      if (found && found.status === "confirmed") {
        setRecentBooking({ ...recentBooking, status: "confirmed" });
        setCheckoutStep("eticket");
        showToast("Pembayaran terkonfirmasi! E-ticket siap diunduh.");
      } else {
        showToast("Pembayaran masih tertunda. Selesaikan di halaman Midtrans.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengecek status pembayaran",
      );
    }
  }

  async function handlePay(bookingId: string) {
    if (!token) return;
    setError(null);
    try {
      const res = await api.checkoutPayment(token, bookingId);
      if (!res.payment.redirectUrl) {
        const bookingsRes = await api.myBookings(token);
        setBookings(bookingsRes.bookings);
        setRecentBooking((prev) =>
          prev && prev.id === bookingId
            ? { ...prev, status: "confirmed" }
            : prev,
        );
        setSelectedEvent(null);
        setView("bookings");
        setMessage(
          "Tiket gratis berhasil dikonfirmasi! E-tiket Anda siap diunduh.",
        );
        showToast("Tiket gratis berhasil dikonfirmasi!");
        return;
      }
      window.open(res.payment.redirectUrl, "_blank", "noopener,noreferrer");
      showToast(
        "Selesaikan pembayaran di tab Midtrans. Status akan diperbarui otomatis.",
      );

      let attempts = 0;
      const maxAttempts = 40;
      let stopped = false;

      const checkConfirmed = async () => {
        if (stopped) return;
        attempts += 1;
        try {
          const bookingsRes = await api.myBookings(token);
          const updated = bookingsRes.bookings.find((b) => b.id === bookingId);
          if (updated?.status === "confirmed") {
            stopped = true;
            window.clearInterval(intervalId);
            window.removeEventListener("focus", onFocus);
            setBookings(bookingsRes.bookings);
            setRecentBooking((prev) =>
              prev && prev.id === bookingId
                ? { ...prev, status: "confirmed" }
                : prev,
            );
            setSelectedEvent(null);
            setView("bookings");
            setMessage(
              "Pembayaran Midtrans berhasil! E-tiket Anda siap diunduh di halaman Tiket Saya.",
            );
            showToast("Pembayaran berhasil! E-tiket siap diunduh.");
            return;
          }
        } catch {
          // ignore transient polling errors
        }
        if (attempts >= maxAttempts) {
          stopped = true;
          window.clearInterval(intervalId);
          window.removeEventListener("focus", onFocus);
        }
      };

      const onFocus = () => {
        void checkConfirmed();
      };
      window.addEventListener("focus", onFocus);
      const intervalId = window.setInterval(() => {
        void checkConfirmed();
      }, 3000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal membuka pembayaran Midtrans",
      );
    }
  }

  async function handleCancel(bookingId: string) {
    if (!token) return;
    setError(null);
    setMessage(null);
    try {
      await api.cancelBooking(token, bookingId);
      setMessage(
        "Booking berhasil dibatalkan dan kuota tiket telah dikembalikan.",
      );
      await loadBookings();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membatalkan booking",
      );
    }
  }

  async function handleDownloadTicket(bookingId: string) {
    if (!token) return;
    setError(null);
    try {
      const res = await api.getTicketUrl(token, bookingId);
      window.open(
        `${api.baseUrl}${res.downloadUrl}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengunduh e-tiket");
    }
  }

  async function handleCreateEvent(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setMessage(null);
    try {
      await api.createEvent(token, {
        title: evTitle,
        venue: evVenue,
        description: evDescription,
        startsAt: new Date(evStartsAt).toISOString(),
        endsAt: new Date(evEndsAt).toISOString(),
        status: evStatus as "draft" | "published" | "cancelled",
      });
      setEvTitle("");
      setEvVenue("");
      setEvDescription("");
      setEvStartsAt("");
      setEvEndsAt("");
      setMessage("Event baru berhasil disimpan!");
      await loadDashboard();
      await fetchEvents(1, search, sort);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat event");
    }
  }

  async function handleAddTicketType(e: FormEvent) {
    e.preventDefault();
    if (!token || !ticketEventId) return;
    setError(null);
    setMessage(null);

    const parsedPrice = parseIndonesianPrice(ticketPrice);
    if (!parsedPrice.ok) {
      setError(parsedPrice.error);
      return;
    }

    try {
      await api.createTicketType(token, ticketEventId, {
        name: ticketName,
        priceIdr: parsedPrice.value,
        totalQuota: Number(ticketQuota),
      });
      setTicketName("");
      setMessage("Jenis tiket & kuota berhasil ditambahkan!");
      showToast(
        `Tiket "${ticketName}" (${formatRupiah(parsedPrice.value)}) ditambahkan`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menambah jenis tiket",
      );
    }
  }

  async function handleChangeStatus(
    ev: ManagedEventItem,
    nextStatus: "draft" | "published" | "cancelled" | "archived",
  ) {
    if (!token) return;
    setError(null);
    setMessage(null);
    try {
      await api.updateEventStatus(
        token,
        ev.id,
        nextStatus as "draft" | "published" | "cancelled",
      );
      setMessage(`Status event "${ev.title}" diubah menjadi ${nextStatus}.`);
      await loadDashboard();
      await fetchEvents(1, search, sort);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengubah status event",
      );
    }
  }

  async function handleDeleteEvent(ev: ManagedEventItem) {
    if (!token) return;
    setError(null);
    setMessage(null);
    try {
      await api.deleteEvent(token, ev.id);
      setMessage(`Event "${ev.title}" berhasil dihapus.`);
      await loadDashboard();
      await fetchEvents(1, search, sort);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menghapus event (pastikan belum ada transaksi booking).",
      );
    }
  }

  async function handleViewAttendees(ev: ManagedEventItem) {
    if (!token) return;
    setError(null);
    try {
      const res = await api.listEventAttendees(token, ev.id);
      setAttendees(res.attendees);
      setAttendeeEventTitle(ev.title);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat daftar peserta",
      );
    }
  }

  async function handleReviewRoleRequest(
    requestId: string,
    status: "approved" | "rejected",
  ) {
    if (!token) return;
    setError(null);
    setMessage(null);
    try {
      await api.reviewRoleRequest(token, requestId, { status });
      const reqRes = await api.listRoleRequests(token);
      setRoleRequests(reqRes.requests);
      setMessage(
        status === "approved"
          ? "Pengajuan disetujui! Role user telah diperbarui menjadi Organizer."
          : "Pengajuan telah ditolak.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses pengajuan role",
      );
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setBookings([]);
    setManagedEvents([]);
    setAttendees([]);
    setAttendeeEventTitle(null);
    setView("events");
  }

  // canManage is provided by AppContext
  const totalRevenue = managedEvents.reduce(
    (acc, ev) => acc + ev.revenueIdr,
    0,
  );
  const totalTicketsSold = managedEvents.reduce(
    (acc, ev) => acc + ev.ticketsSold,
    0,
  );
  const featuredEvent = events[0] ?? null;

  function toggleFavorite(id: string) {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function clearAllFilters() {
    setSearch("");
    setCityFilter("");
    setDateFilter("");
    setCategory("Semua");
    void fetchEvents(1, "", sort);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F9] text-[#17202E]">
      <Navbar
        onGoEvents={() => {
          setSelectedEvent(null);
          setView("events");
        }}
        onGoBookings={loadBookings}
        onGoDashboard={loadDashboard}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {view === "events" && !selectedEvent && (
        <EventsPage
          featuredEvent={featuredEvent}
          events={events}
          pagination={pagination}
          loading={loading}
          error={error}
          search={search}
          cityFilter={cityFilter}
          dateFilter={dateFilter}
          category={category}
          sort={sort}
          favorites={favorites}
          onSearchChange={setSearch}
          onCityFilterChange={setCityFilter}
          onDateFilterChange={setDateFilter}
          onCategoryChange={setCategory}
          onSortChange={setSort}
          onFetchEvents={(page, q, nextSort) => {
            void fetchEvents(page, q, nextSort);
          }}
          onClearFilters={clearAllFilters}
          onToggleFavorite={toggleFavorite}
          onOpenEvent={openEvent}
        />
      )}

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6">
        {/* AUTH VIEW */}
        {view === "auth" && (
          <AuthPage
            authMode={authMode}
            fullName={fullName}
            email={email}
            password={password}
            onChangeFullName={setFullName}
            onChangeEmail={setEmail}
            onChangePassword={setPassword}
            onToggleMode={() =>
              setAuthMode(authMode === "login" ? "register" : "login")
            }
            onSubmit={handleAuth}
          />
        )}
        {view === "events" && selectedEvent && (
          <EventCheckoutPage
            selectedEvent={selectedEvent}
            user={user}
            checkoutStep={checkoutStep}
            selectedTicketId={selectedTicketId}
            quantities={quantities}
            favorites={favorites}
            buyerName={buyerName}
            buyerEmail={buyerEmail}
            buyerPhone={buyerPhone}
            sameAsAccount={sameAsAccount}
            buyerErrors={buyerErrors}
            paymentMethod={paymentMethod}
            promoCode={promoCode}
            promoDiscount={promoDiscount}
            countdownSec={countdownSec}
            isPaying={isPaying}
            recentBooking={recentBooking}
            setSelectedEvent={setSelectedEvent}
            setCheckoutStep={setCheckoutStep}
            setSelectedTicketId={setSelectedTicketId}
            updateQuantity={updateQuantity}
            toggleFavorite={toggleFavorite}
            showToast={showToast}
            setBuyerName={setBuyerName}
            setBuyerEmail={setBuyerEmail}
            setBuyerPhone={setBuyerPhone}
            setSameAsAccount={setSameAsAccount}
            setBuyerErrors={setBuyerErrors}
            setPaymentMethod={setPaymentMethod}
            setPromoCode={setPromoCode}
            setIsPaying={setIsPaying}
            setView={setView}
            formatCountdown={formatCountdown}
            handleApplyPromo={handleApplyPromo}
            handleBook={handleBook}
            handlePay={handlePay}
            handleCheckPaymentStatus={handleCheckPaymentStatus}
            handleDownloadTicket={handleDownloadTicket}
            loadBookings={loadBookings}
          />
        )}

        {/* MY BOOKINGS */}
        {view === "bookings" && (
          <MyTicketsPage
            bookings={bookings}
            formatRupiah={formatRupiah}
            formatDate={formatDate}
            onExploreEvents={() => {
              setSelectedEvent(null);
              setView("events");
            }}
            onPay={handlePay}
            onDownloadTicket={handleDownloadTicket}
            onCancel={handleCancel}
          />
        )}
        {view === "dashboard" && canManage && (
          <DashboardPage
            user={user}
            totalRevenue={totalRevenue}
            totalTicketsSold={totalTicketsSold}
            managedEvents={managedEvents}
            attendees={attendees}
            attendeeEventTitle={attendeeEventTitle}
            evTitle={evTitle}
            evVenue={evVenue}
            evDescription={evDescription}
            evStartsAt={evStartsAt}
            evEndsAt={evEndsAt}
            evStatus={evStatus}
            ticketEventId={ticketEventId}
            ticketName={ticketName}
            ticketPrice={ticketPrice}
            ticketQuota={ticketQuota}
            setEvTitle={setEvTitle}
            setEvVenue={setEvVenue}
            setEvDescription={setEvDescription}
            setEvStartsAt={setEvStartsAt}
            setEvEndsAt={setEvEndsAt}
            setEvStatus={setEvStatus}
            setTicketEventId={setTicketEventId}
            setTicketName={setTicketName}
            setTicketPrice={setTicketPrice}
            setTicketQuota={setTicketQuota}
            handleCreateEvent={handleCreateEvent}
            handleAddTicketType={handleAddTicketType}
            handleViewAttendees={handleViewAttendees}
            handleChangeStatus={handleChangeStatus}
            handleDeleteEvent={handleDeleteEvent}
            roleRequests={roleRequests}
            handleReviewRoleRequest={handleReviewRoleRequest}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E6ED] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-[13px] text-[#5A6577] sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-[#17202E]">
            <Ticket
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-[#1746A2]"
            />
            <span>EventTiket</span>
          </div>
          <div className="flex flex-wrap gap-6">
            <span>Bantuan</span>
            <span>Syarat &amp; Ketentuan</span>
            <span>
              Metode Pembayaran: QRIS, Virtual Account, E-Wallet (Midtrans)
            </span>
          </div>
        </div>
      </footer>

      {user && token && (
        <AccountSettingsModal
          open={settingsOpen}
          token={token}
          user={user}
          onClose={() => setSettingsOpen(false)}
          onGoDashboard={loadDashboard}
          onSuccess={(msg) => setMessage(msg)}
          onError={(msg) => setError(msg)}
        />
      )}

      {/* Notifikasi Sukses / Error / Toast di tengah layar */}
      {(error || message || toast) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
          onClick={() => {
            setError(null);
            setMessage(null);
          }}
        >
          <div
            className={`flex w-full max-w-md items-start gap-3 rounded-2xl border px-5 py-4 text-sm font-medium shadow-2xl ${
              error
                ? "border-rose-200 bg-white text-rose-800"
                : message
                  ? "border-emerald-200 bg-white text-emerald-800"
                  : "border-slate-700 bg-slate-900 text-white"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {error ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            ) : message ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            )}
            <span className="flex-1 leading-relaxed">
              {error ?? message ?? toast}
            </span>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMessage(null);
              }}
              aria-label="Tutup notifikasi"
              className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
