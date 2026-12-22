import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CircleUserRound,
  CreditCard,
  Download,
  Drama,
  Heart,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Minus,
  Music,
  Plus,
  Presentation,
  Search,
  SlidersHorizontal,
  Ticket,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  type AttendeeItem,
  type BookingItem,
  type EventDetail,
  type EventItem,
  type ManagedEventItem,
  type PaginationMeta,
  type User,
} from "./api/client.ts";

type View = "events" | "bookings" | "dashboard" | "auth";
type SortOption = "starts_at_asc" | "starts_at_desc" | "created_at_desc";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function parseIndonesianPrice(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Harga tiket wajib diisi." };
  }
  if (trimmed.includes(",")) {
    return {
      ok: false,
      error: "Nominal harga tidak boleh menggunakan koma (,). Gunakan angka bulat atau titik ribuan yang tepat (contoh: 100000 atau 100.000).",
    };
  }
  if (trimmed.includes(".")) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(trimmed)) {
      return {
        ok: false,
        error: "Format titik pada harga tidak tepat. Gunakan pemisah 3 digit ribuan (contoh: 100.000 atau 1.500.000).",
      };
    }
    return { ok: true, value: Number(trimmed.replace(/\./g, "")) };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "Nominal harga hanya boleh berisi angka." };
  }
  return { ok: true, value: Number(trimmed) };
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function statusBadgeClass(status: string) {
  switch (status) {
    case "confirmed":
    case "published":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "pending_payment":
    case "draft":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    default:
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
  }
}

export default function App() {
  const [view, setView] = useState<View>("events");
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("token"));
  const [user, setUser] = useState<User | null>(null);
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
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [recentBooking, setRecentBooking] = useState<{
    id: string;
    bookingCode: string;
    ticketName: string;
    quantity: number;
    totalPriceIdr: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [managedEvents, setManagedEvents] = useState<ManagedEventItem[]>([]);
  const [attendees, setAttendees] = useState<AttendeeItem[]>([]);
  const [attendeeEventTitle, setAttendeeEventTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
  const [evStatus, setEvStatus] = useState<"draft" | "published">("published");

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

  function showToast(text: string) {
    setToast(text);
    window.setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 2500);
  }

  async function openEvent(id: string) {
    setError(null);
    setMessage(null);
    setRecentBooking(null);
    setLoading(true);
    try {
      const res = await api.getEvent(id);
      setSelectedEvent(res.event);
      const initialQty: Record<string, number> = {};
      for (const tt of res.event.ticketTypes) {
        initialQty[tt.id] = 1;
      }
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
      setView("dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat dashboard organizer");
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
    showToast(`${ticketNameLabel}: ${next} tiket (${formatRupiah(unitPrice * next)})`);
  }

  async function handleBook(
    ticketTypeId: string,
    ticketNameLabel: string,
    unitPrice: number,
    maxQuota: number,
  ) {
    if (!token) {
      setView("auth");
      setError("Silakan masuk terlebih dahulu untuk memesan tiket.");
      return;
    }
    const quantity = quantities[ticketTypeId] ?? 1;
    if (quantity < 1 || quantity > 5) {
      setError("Jumlah tiket harus antara 1 sampai 5 per transaksi.");
      return;
    }
    if (quantity > maxQuota) {
      setError(`Kuota tidak mencukupi (tersisa ${maxQuota} tiket).`);
      return;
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
      });
      showToast(`Pesanan ${created.bookingCode} berhasil dibuat!`);
      const detail = await api.getEvent(selectedEvent!.id);
      setSelectedEvent(detail.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memesan tiket");
    }
  }

  async function handlePay(bookingId: string) {
    if (!token) return;
    setError(null);
    try {
      const res = await api.checkoutPayment(token, bookingId);
      window.open(res.payment.redirectUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuka pembayaran Midtrans");
    }
  }

  async function handleCancel(bookingId: string) {
    if (!token) return;
    setError(null);
    setMessage(null);
    try {
      await api.cancelBooking(token, bookingId);
      setMessage("Booking berhasil dibatalkan dan kuota tiket telah dikembalikan.");
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membatalkan booking");
    }
  }

  async function handleDownloadTicket(bookingId: string) {
    if (!token) return;
    setError(null);
    try {
      const res = await api.getTicketUrl(token, bookingId);
      window.open(`${api.baseUrl}${res.downloadUrl}`, "_blank", "noopener,noreferrer");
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
        status: evStatus,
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
      showToast(`Tiket "${ticketName}" (${formatRupiah(parsedPrice.value)}) ditambahkan`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah jenis tiket");
    }
  }

  async function handleToggleStatus(ev: ManagedEventItem) {
    if (!token) return;
    const nextStatus = ev.status === "published" ? "draft" : "published";
    setError(null);
    setMessage(null);
    try {
      await api.updateEventStatus(token, ev.id, nextStatus);
      setMessage(`Status event "${ev.title}" diubah menjadi ${nextStatus}.`);
      await loadDashboard();
      await fetchEvents(1, search, sort);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status event");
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
      setError(err instanceof Error ? err.message : "Gagal memuat daftar peserta");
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

  const canManage = user?.role === "organizer" || user?.role === "admin";
  const totalRevenue = managedEvents.reduce((acc, ev) => acc + ev.revenueIdr, 0);
  const totalTicketsSold = managedEvents.reduce((acc, ev) => acc + ev.ticketsSold, 0);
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
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E6ED] bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => {
                setSelectedEvent(null);
                setView("events");
              }}
              className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#1746A2]"
            >
              <Ticket size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>EventTiket</span>
            </button>

            <nav className="hidden items-center gap-1 text-sm font-medium sm:flex">
              <button
                type="button"
                onClick={() => {
                  setSelectedEvent(null);
                  setView("events");
                }}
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
                onClick={loadBookings}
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
                  onClick={loadDashboard}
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
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[#E2E6ED] bg-white px-3.5 text-sm font-semibold text-[#17202E] hover:border-[#1746A2]"
                >
                  <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setView("auth")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#1746A2] px-4 text-sm font-semibold text-white hover:bg-[#103578]"
              >
                <LogIn size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* LANDING PAGE HERO & FLOATING SEARCH (only on catalog view) */}
      {view === "events" && !selectedEvent && (
        <section className="relative bg-[#17202E]">
          <div className="relative mx-auto h-[280px] max-w-[1200px] overflow-hidden sm:h-[380px]">
            <img
              src="https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80"
              alt="Banner event unggulan"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-[#17202E]/70" />
            <div className="absolute inset-0 flex flex-col justify-center px-4 pb-10 sm:px-6">
              <span className="inline-flex w-fit items-center rounded-full bg-[#FFB000] px-3 py-1 text-xs font-bold text-[#17202E]">
                Event Pilihan
              </span>
              <h1 className="mt-3 max-w-2xl text-[28px] leading-tight font-extrabold text-white sm:text-[40px]">
                {featuredEvent ? featuredEvent.title : "Temukan Workshop & Event Terbaik"}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] font-medium text-white/90">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
                  {featuredEvent ? formatDate(featuredEvent.startsAt) : "Jadwal terbaru"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                  {featuredEvent ? featuredEvent.venue : "Jakarta & Sekitarnya"}
                </span>
              </div>
              {featuredEvent && (
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => openEvent(featuredEvent.id)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578]"
                  >
                    <Ticket size={20} strokeWidth={1.75} aria-hidden="true" />
                    <span>Beli tiket</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Floating Search Bar */}
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const combined = [search.trim(), cityFilter.trim()].filter(Boolean).join(" ");
                void fetchEvents(1, combined, sort);
              }}
              style={{ boxShadow: "var(--shadow-float)" }}
              className="relative z-10 -mt-8 grid gap-2 rounded-[12px] border border-[#E2E6ED] bg-white p-3 sm:grid-cols-4"
            >
              <div className="relative">
                <Search
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 left-3 text-[#5A6577]"
                />
                <input
                  placeholder="Cari nama event atau topik"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] bg-white pr-3 pl-10 text-sm text-[#17202E] placeholder:text-[#5A6577]"
                />
              </div>
              <div className="relative">
                <MapPin
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 left-3 text-[#5A6577]"
                />
                <input
                  placeholder="Kota (mis. Jakarta)"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] bg-white pr-3 pl-10 text-sm text-[#17202E] placeholder:text-[#5A6577]"
                />
              </div>
              <div className="relative">
                <CalendarDays
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 left-3 text-[#5A6577]"
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="min-h-[44px] w-full rounded-[8px] border border-[#E2E6ED] bg-white pr-3 pl-10 text-sm text-[#17202E]"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] rounded-[8px] bg-[#1746A2] px-4 text-sm font-semibold text-white hover:bg-[#103578]"
              >
                Cari event
              </button>
            </form>
          </div>
        </section>
      )}

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6">
        {/* Global Alerts */}
        {message && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-xs">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-xs">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* AUTH VIEW */}
        {view === "auth" && (
          <div className="mx-auto mt-4 max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <div className="mb-5 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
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
            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Nama Lengkap
                  </label>
                  <input
                    required
                    placeholder="Contoh: Bintang Nabil"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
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
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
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
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                {authMode === "login" ? "Masuk Sekarang" : "Daftar Akun"}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-slate-600">
              {authMode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
              <button
                type="button"
                onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
                className="font-semibold text-indigo-600 hover:underline"
              >
                {authMode === "login" ? "Daftar" : "Masuk"}
              </button>
            </p>
          </div>
        )}

        {/* EVENTS CATALOG */}
        {view === "events" && !selectedEvent && (
          <div className="space-y-6">
            {/* Sticky Filter Bar */}
            <div className="sticky top-16 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6ED] bg-[#F6F7F9]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                {(
                  [
                    { label: "Semua", icon: Ticket },
                    { label: "Musik", icon: Music },
                    { label: "Olahraga", icon: Trophy },
                    { label: "Workshop", icon: Presentation },
                    { label: "Teater", icon: Drama },
                  ] as const
                ).map(({ label, icon: Icon }) => {
                  const active = category === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setCategory(label);
                        const q = label === "Semua" ? search : label;
                        void fetchEvents(1, q, sort);
                      }}
                      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                        active
                          ? "bg-[#E8EEFA] text-[#1746A2]"
                          : "border border-[#E2E6ED] bg-white text-[#5A6577] hover:border-[#1746A2] hover:text-[#17202E]"
                      }`}
                    >
                      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A6577]">
                  <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                  Urutkan:
                </span>
                <select
                  value={sort}
                  onChange={(e) => {
                    const nextSort = e.target.value as SortOption;
                    setSort(nextSort);
                    void fetchEvents(1, search, nextSort);
                  }}
                  className="min-h-[38px] rounded-[8px] border border-[#E2E6ED] bg-white px-3 text-xs font-semibold text-[#17202E]"
                >
                  <option value="starts_at_asc">Event terdekat</option>
                  <option value="starts_at_desc">Jadwal terjauh</option>
                  <option value="created_at_desc">Terbaru</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#17202E] sm:text-[24px]">
                Event terdekat
              </h2>
              <span className="text-[13px] font-medium text-[#5A6577]">
                {pagination.total} event tersedia
              </span>
            </div>

            {/* Event Grid States: Loading / Error / Empty / Data */}
            {loading ? (
              <div className="grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3 min-[1100px]:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-72 animate-pulse rounded-[12px] border border-[#E2E6ED] bg-white"
                  >
                    <div className="aspect-video w-full rounded-t-[12px] bg-[#E2E6ED]" />
                    <div className="space-y-3 p-4">
                      <div className="h-4 w-3/4 rounded bg-[#E2E6ED]" />
                      <div className="h-3 w-1/2 rounded bg-[#E2E6ED]" />
                      <div className="h-3 w-2/3 rounded bg-[#E2E6ED]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-[12px] border border-[#E2E6ED] bg-white p-10 text-center">
                <AlertCircle
                  size={32}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="mx-auto text-[#B42318]"
                />
                <p className="mt-3 text-base font-bold text-[#17202E]">Event gagal dimuat.</p>
                <button
                  type="button"
                  onClick={() => fetchEvents(pagination.page, search, sort)}
                  className="mt-4 inline-flex min-h-[44px] items-center rounded-[8px] bg-[#1746A2] px-5 text-sm font-semibold text-white hover:bg-[#103578]"
                >
                  Coba lagi
                </button>
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-[12px] border border-[#E2E6ED] bg-white p-10 text-center">
                <Ticket
                  size={32}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="mx-auto text-[#5A6577]"
                />
                <p className="mt-3 text-base font-bold text-[#17202E]">
                  Belum ada event yang cocok. Coba ubah kota atau tanggal.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-4 inline-flex min-h-[44px] items-center rounded-[8px] border border-[#E2E6ED] bg-white px-5 text-sm font-semibold text-[#17202E] hover:border-[#1746A2]"
                >
                  Hapus filter
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3 min-[1100px]:grid-cols-4">
                  {events.map((ev) => {
                    const isFav = Boolean(favorites[ev.id]);
                    return (
                      <article
                        key={ev.id}
                        className="group relative flex flex-col overflow-hidden rounded-[12px] border border-[#E2E6ED] bg-white transition hover:border-[#1746A2]"
                      >
                        <button
                          type="button"
                          aria-label="Simpan favorit"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(ev.id);
                          }}
                          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#17202E] hover:text-[#B42318]"
                        >
                          <Heart
                            size={16}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className={isFav ? "fill-[#B42318] text-[#B42318]" : ""}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEvent(ev.id)}
                          className="flex flex-1 flex-col text-left"
                        >
                          <div className="relative aspect-video w-full overflow-hidden bg-[#E2E6ED]">
                            <img
                              src="https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80"
                              alt={ev.title}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#FFB000] px-2.5 py-0.5 text-[11px] font-bold text-[#17202E]">
                              Tersedia
                            </span>
                          </div>

                          <div className="flex flex-1 flex-col justify-between p-4">
                            <div>
                              <h3 className="line-clamp-2 text-[16px] leading-snug font-bold text-[#17202E] group-hover:text-[#1746A2]">
                                {ev.title}
                              </h3>
                              <p className="mt-2.5 flex items-center gap-1.5 text-[13px] font-medium text-[#5A6577]">
                                <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
                                <span>{formatDate(ev.startsAt)}</span>
                              </p>
                              <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-[#5A6577]">
                                <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                                <span className="truncate">{ev.venue}</span>
                              </p>
                            </div>

                            <div className="mt-4 border-t border-[#E2E6ED] pt-3">
                              <p className="text-[12px] font-medium text-[#5A6577]">Tiket &amp; jadwal</p>
                              <p className="text-[18px] font-extrabold text-[#1746A2]">
                                Lihat tiket
                              </p>
                            </div>
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </div>

                {/* Pagination */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E2E6ED] bg-white px-4 py-3 text-sm text-[#5A6577]">
                  <span>
                    Halaman <strong className="text-[#17202E]">{pagination.page}</strong> dari{" "}
                    <strong className="text-[#17202E]">{pagination.totalPages}</strong> · Total{" "}
                    {pagination.total} event
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => fetchEvents(pagination.page - 1, search, sort)}
                      className="min-h-[40px] rounded-[8px] border border-[#E2E6ED] bg-white px-3.5 font-semibold text-[#17202E] hover:border-[#1746A2] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => fetchEvents(pagination.page + 1, search, sort)}
                      className="min-h-[40px] rounded-[8px] border border-[#E2E6ED] bg-white px-3.5 font-semibold text-[#17202E] hover:border-[#1746A2] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* EVENT DETAIL & QUANTITY CHECKOUT */}
        {view === "events" && selectedEvent && (
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Katalog
            </button>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {formatDate(selectedEvent.startsAt)} — {formatDate(selectedEvent.endsAt)}
                </span>
                <h1 className="mt-3 text-2xl font-bold text-slate-900">{selectedEvent.title}</h1>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-500">
                  <MapPin className="h-4 w-4 text-indigo-500" />
                  {selectedEvent.venue}
                </p>
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Tentang Event
                  </h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {selectedEvent.description}
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-lg font-bold text-slate-900">Pilihan Tiket & Checkout</h2>
                <p className="text-xs text-slate-500">
                  Pilih jumlah (1–5 tiket), pesan, dan selesaikan pembayaran untuk membuka e-tiket.
                </p>

                {recentBooking && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-amber-800">
                        {recentBooking.bookingCode}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        MENUNGGU PEMBAYARAN
                      </span>
                    </div>
                    <p className="mt-1.5 font-semibold text-slate-900">
                      {recentBooking.ticketName} × {recentBooking.quantity}
                    </p>
                    <p className="text-xs text-slate-600">
                      Total: <strong>{formatRupiah(recentBooking.totalPriceIdr)}</strong>
                    </p>
                    <p className="mt-1.5 text-[11px] text-amber-800">
                      Selesaikan pembayaran via Midtrans agar e-tiket PDF dapat diunduh di tab Tiket Saya.
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => handlePay(recentBooking.id)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Bayar Sekarang (Midtrans)
                      </button>
                    </div>
                  </div>
                )}

                {selectedEvent.ticketTypes.length === 0 ? (
                  <p className="text-sm text-slate-500">Belum ada jenis tiket tersedia.</p>
                ) : (
                  <div className="space-y-3 pt-2">
                    {selectedEvent.ticketTypes.map((tt) => {
                      const qty = quantities[tt.id] ?? 1;
                      const soldOut = tt.availableQuota <= 0;
                      return (
                        <div
                          key={tt.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-slate-900">{tt.name}</p>
                              <p className="text-sm font-semibold text-indigo-600">
                                {formatRupiah(tt.priceIdr)}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                soldOut
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {soldOut ? "Habis" : `Sisa ${tt.availableQuota}`}
                            </span>
                          </div>

                          {!soldOut && (
                            <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-slate-600">Jumlah</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(
                                        tt.id,
                                        tt.name,
                                        tt.priceIdr,
                                        -1,
                                        tt.availableQuota,
                                      )
                                    }
                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="w-6 text-center text-sm font-bold">{qty}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(
                                        tt.id,
                                        tt.name,
                                        tt.priceIdr,
                                        1,
                                        tt.availableQuota,
                                      )
                                    }
                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-xs text-slate-600">
                                <span>
                                  {formatRupiah(tt.priceIdr)} × {qty}
                                </span>
                                <span className="text-sm font-bold text-slate-900">
                                  {formatRupiah(tt.priceIdr * qty)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleBook(tt.id, tt.name, tt.priceIdr, tt.availableQuota)
                                }
                                className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                              >
                                Pesan {qty} Tiket ({formatRupiah(tt.priceIdr * qty)})
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MY BOOKINGS */}
        {view === "bookings" && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Tiket Saya</h1>
              <p className="text-sm text-slate-500">
                Kelola pesanan, lakukan pembayaran Midtrans, atau unduh e-tiket PDF resmi.
              </p>
            </div>
            {bookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Ticket className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Kamu belum memiliki riwayat booking tiket.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-600">
                          {b.bookingCode}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${statusBadgeClass(
                            b.status,
                          )}`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <h2 className="mt-2 text-lg font-bold text-slate-900">{b.eventTitle}</h2>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5" />
                        {b.eventVenue}
                      </p>
                      <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                        <span className="font-medium text-slate-700">
                          {b.ticketTypeName} × {b.quantity}
                        </span>
                        <span className="font-bold text-slate-900">
                          {formatRupiah(b.totalPriceIdr)}
                        </span>
                      </div>
                    </div>

                    {b.status !== "cancelled" && b.status !== "expired" && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                        {b.status === "pending_payment" && (
                          <button
                            type="button"
                            onClick={() => handlePay(b.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Bayar (Midtrans)
                          </button>
                        )}
                        {b.status === "confirmed" && (
                          <button
                            type="button"
                            onClick={() => handleDownloadTicket(b.id)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <Download className="h-3.5 w-3.5" />
                            E-Tiket PDF
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCancel(b.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Batal
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ORGANIZER / ADMIN DASHBOARD */}
        {view === "dashboard" && canManage && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Dashboard {user?.role === "admin" ? "Admin" : "Organizer"}
              </h1>
              <p className="text-sm text-slate-500">
                Pantau revenue, kelola event, atur kuota tiket, dan lihat daftar peserta.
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
                <p className="mt-2 text-2xl font-bold text-slate-900">{totalTicketsSold}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>Event Dikelola</span>
                  <CalendarDays className="h-4 w-4 text-violet-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">{managedEvents.length}</p>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <form
                onSubmit={handleCreateEvent}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h2 className="text-base font-bold text-slate-900">Buat Event Baru</h2>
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
                    <label className="mb-1 block text-xs font-medium text-slate-500">Mulai</label>
                    <input
                      required
                      type="datetime-local"
                      value={evStartsAt}
                      onChange={(e) => setEvStartsAt(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">Selesai</label>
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
                  onChange={(e) => setEvStatus(e.target.value as "draft" | "published")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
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
                <h2 className="text-base font-bold text-slate-900">Tambah Jenis Tiket</h2>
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
              <h2 className="mb-4 text-base font-bold text-slate-900">Daftar Event & Revenue</h2>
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
                        {ev.venue} · Terjual <strong>{ev.ticketsSold}</strong> tiket · Revenue{" "}
                        <strong className="text-emerald-700">{formatRupiah(ev.revenueIdr)}</strong>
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
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(ev)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {ev.status === "published" ? "Set Draft" : "Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev)}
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
                  <p className="text-sm text-slate-500">Belum ada peserta pada event ini.</p>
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
                            <td className="py-2.5 pr-3 font-mono text-xs">{a.bookingCode}</td>
                            <td className="py-2.5 pr-3 font-medium">{a.attendeeName}</td>
                            <td className="py-2.5 pr-3 text-slate-600">{a.attendeeEmail}</td>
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
          </div>
        )}
      </main>

      <footer className="border-t border-[#E2E6ED] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-[13px] text-[#5A6577] sm:px-6">
          <div className="flex items-center gap-2 font-semibold text-[#17202E]">
            <Ticket size={16} strokeWidth={1.75} aria-hidden="true" className="text-[#1746A2]" />
            <span>EventTiket</span>
          </div>
          <div className="flex flex-wrap gap-6">
            <span>Bantuan</span>
            <span>Syarat &amp; Ketentuan</span>
            <span>Metode Pembayaran: QRIS, Virtual Account, E-Wallet (Midtrans)</span>
          </div>
        </div>
      </footer>

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
