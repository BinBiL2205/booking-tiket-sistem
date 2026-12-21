import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  type AttendeeItem,
  type BookingItem,
  type EventDetail,
  type EventItem,
  type PaginationMeta,
  type User,
} from "./api/client.ts";

type View = "events" | "bookings" | "dashboard" | "auth";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR" }).format(amount);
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
  const [selectedEvent, setSelectedEvent] = useState<EventDetail | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [managedEvents, setManagedEvents] = useState<EventItem[]>([]);
  const [attendees, setAttendees] = useState<AttendeeItem[]>([]);
  const [attendeeEventTitle, setAttendeeEventTitle] = useState<string | null>(null);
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

  async function fetchEvents(page = 1, searchQuery = search) {
    setError(null);
    try {
      const res = await api.listEvents({
        page,
        limit: 6,
        search: searchQuery.trim() || undefined,
      });
      setEvents(res.events);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat event");
    }
  }

  useEffect(() => {
    void fetchEvents(1, "");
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

  async function openEvent(id: string) {
    setError(null);
    setMessage(null);
    try {
      const res = await api.getEvent(id);
      setSelectedEvent(res.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat event");
    }
  }

  async function loadBookings() {
    if (!token) {
      setView("auth");
      return;
    }
    setError(null);
    try {
      const res = await api.myBookings(token);
      setBookings(res.bookings);
      setView("bookings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat booking");
    }
  }

  async function loadDashboard() {
    if (!token) {
      setView("auth");
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const res = await api.listManagedEvents(token);
      setManagedEvents(res.events);
      setTicketEventId((prev) => prev || res.events[0]?.id || "");
      setView("dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat dashboard organizer");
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
      setMessage(`Berhasil masuk sebagai ${res.user.fullName}`);
      setView("events");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal");
    }
  }

  async function handleBook(ticketTypeId: string) {
    if (!token) {
      setView("auth");
      setError("Silakan login terlebih dahulu untuk memesan tiket");
      return;
    }
    setError(null);
    setMessage(null);
    try {
      await api.createBooking(token, { ticketTypeId, quantity: 1 });
      setMessage("Tiket berhasil dipesan! Cek tab Tiket Saya untuk bayar atau unduh e-tiket.");
      if (selectedEvent) {
        await openEvent(selectedEvent.id);
      }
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
      setMessage("Booking berhasil dibatalkan dan kuota dikembalikan.");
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
      setMessage("Event berhasil dibuat!");
      await loadDashboard();
      await fetchEvents(1, search);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat event");
    }
  }

  async function handleAddTicketType(e: FormEvent) {
    e.preventDefault();
    if (!token || !ticketEventId) return;
    setError(null);
    setMessage(null);
    try {
      await api.createTicketType(token, ticketEventId, {
        name: ticketName,
        priceIdr: Number(ticketPrice),
        totalQuota: Number(ticketQuota),
      });
      setTicketName("");
      setMessage("Jenis tiket berhasil ditambahkan!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah jenis tiket");
    }
  }

  async function handleViewAttendees(ev: EventItem) {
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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <button
            type="button"
            onClick={() => {
              setSelectedEvent(null);
              setView("events");
            }}
            className="text-lg font-bold tracking-tight text-indigo-600"
          >
            EventTiket
          </button>
          <nav className="flex items-center gap-2 text-sm">
            <button
              type="button"
              onClick={() => {
                setSelectedEvent(null);
                setView("events");
              }}
              className="rounded px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={loadBookings}
              className="rounded px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Tiket Saya
            </button>
            {canManage && (
              <button
                type="button"
                onClick={loadDashboard}
                className="rounded px-3 py-1.5 font-medium text-indigo-700 hover:bg-indigo-50"
              >
                Dashboard
              </button>
            )}
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 sm:inline">
                  {user.fullName} ({user.role})
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setView("auth")}
                className="rounded bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
              >
                Masuk
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {message && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {view === "auth" && (
          <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="mb-4 text-xl font-semibold">
              {authMode === "login" ? "Masuk ke Akun" : "Daftar Akun Baru"}
            </h1>
            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Nama Lengkap
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                {authMode === "login" ? "Masuk" : "Daftar"}
              </button>
            </form>
            <p className="mt-4 text-center text-sm text-slate-600">
              {authMode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
              <button
                type="button"
                onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
                className="font-medium text-indigo-600 hover:underline"
              >
                {authMode === "login" ? "Daftar" : "Masuk"}
              </button>
            </p>
          </div>
        )}

        {view === "events" && !selectedEvent && (
          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-bold">Katalog Event & Workshop</h1>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void fetchEvents(1, search);
                }}
                className="flex gap-2"
              >
                <input
                  placeholder="Cari event atau lokasi..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Cari
                </button>
              </form>
            </div>
            {events.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada event yang cocok.</p>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div>
                        <h2 className="text-lg font-semibold text-slate-900">{ev.title}</h2>
                        <p className="mt-1 text-sm text-slate-500">{ev.venue}</p>
                        <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                          {ev.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEvent(ev.id)}
                        className="mt-4 w-fit rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        Lihat Tiket
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-6 flex items-center justify-between text-sm text-slate-600">
                  <span>
                    Halaman {pagination.page} dari {pagination.totalPages} ({pagination.total} event)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => fetchEvents(pagination.page - 1, search)}
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => fetchEvents(pagination.page + 1, search)}
                      className="rounded border border-slate-300 bg-white px-3 py-1.5 font-medium disabled:opacity-50"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {view === "events" && selectedEvent && (
          <div>
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="mb-4 text-sm font-medium text-indigo-600 hover:underline"
            >
              ← Kembali ke Katalog
            </button>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h1 className="text-2xl font-bold">{selectedEvent.title}</h1>
              <p className="mt-1 text-sm text-slate-500">{selectedEvent.venue}</p>
              <p className="mt-3 text-sm text-slate-700">{selectedEvent.description}</p>

              <h2 className="mt-6 mb-3 text-lg font-semibold">Pilihan Tiket</h2>
              <div className="space-y-3">
                {selectedEvent.ticketTypes.map((tt) => (
                  <div
                    key={tt.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{tt.name}</p>
                      <p className="text-sm text-slate-600">
                        {formatRupiah(tt.priceIdr)} · Sisa kuota:{" "}
                        <span className="font-semibold">{tt.availableQuota}</span> / {tt.totalQuota}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={tt.availableQuota <= 0}
                      onClick={() => handleBook(tt.id)}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {tt.availableQuota > 0 ? "Pesan 1 Tiket" : "Habis"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {view === "bookings" && (
          <div>
            <h1 className="mb-6 text-2xl font-bold">Tiket Saya</h1>
            {bookings.length === 0 ? (
              <p className="text-sm text-slate-500">Kamu belum memiliki booking.</p>
            ) : (
              <div className="space-y-3">
                {bookings.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                        {b.bookingCode} · {b.status}
                      </p>
                      <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
                        {b.eventTitle}
                      </h2>
                      <p className="text-sm text-slate-600">
                        {b.ticketTypeName} × {b.quantity} · {formatRupiah(b.totalPriceIdr)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {b.status === "confirmed" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePay(b.id)}
                            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                          >
                            Bayar (Midtrans)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadTicket(b.id)}
                            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                          >
                            Unduh E-Tiket PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancel(b.id)}
                            className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Batalkan
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {view === "dashboard" && canManage && (
          <div className="space-y-8">
            <h1 className="text-2xl font-bold">
              Dashboard {user?.role === "admin" ? "Admin" : "Organizer"}
            </h1>

            <div className="grid gap-6 md:grid-cols-2">
              <form
                onSubmit={handleCreateEvent}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h2 className="text-lg font-semibold">Buat Event Baru</h2>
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
                  placeholder="Deskripsi Event (min. 10 karakter)"
                  value={evDescription}
                  onChange={(e) => setEvDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Mulai</label>
                    <input
                      required
                      type="datetime-local"
                      value={evStartsAt}
                      onChange={(e) => setEvStartsAt(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Selesai</label>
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
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h2 className="text-lg font-semibold">Tambah Jenis Tiket</h2>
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
                    <label className="mb-1 block text-xs text-slate-500">Harga (IDR)</label>
                    <input
                      required
                      type="number"
                      min={0}
                      value={ticketPrice}
                      onChange={(e) => setTicketPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Kuota Total</label>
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

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-lg font-semibold">Daftar Event yang Dikelola</h2>
              <div className="space-y-2">
                {managedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{ev.title}</p>
                      <p className="text-xs text-slate-500">
                        {ev.venue} · {ev.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleViewAttendees(ev)}
                      className="rounded border border-indigo-300 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                    >
                      Lihat Peserta
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {attendeeEventTitle && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 text-lg font-semibold">Peserta: {attendeeEventTitle}</h2>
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
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendees.map((a) => (
                          <tr key={a.bookingId} className="border-b border-slate-100">
                            <td className="py-2 pr-3 font-mono text-xs">{a.bookingCode}</td>
                            <td className="py-2 pr-3">{a.attendeeName}</td>
                            <td className="py-2 pr-3 text-slate-600">{a.attendeeEmail}</td>
                            <td className="py-2 pr-3">{a.ticketTypeName}</td>
                            <td className="py-2 pr-3">{a.quantity}</td>
                            <td className="py-2 uppercase text-xs font-semibold">{a.status}</td>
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
    </div>
  );
}
