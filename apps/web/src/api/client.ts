const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:4000";

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "organizer" | "attendee";
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  status: string;
}

export interface TicketType {
  id: string;
  name: string;
  priceIdr: number;
  totalQuota: number;
  availableQuota: number;
}

export interface EventDetail extends EventItem {
  ticketTypes: TicketType[];
}

export interface ManagedEventItem extends EventItem {
  ticketsSold: number;
  revenueIdr: number;
}

export interface BookingItem {
  id: string;
  bookingCode: string;
  eventTitle: string;
  eventVenue: string;
  eventStartsAt?: string;
  ticketTypeName: string;
  quantity: number;
  totalPriceIdr: number;
  status: "pending_payment" | "confirmed" | "cancelled" | "expired";
  createdAt: string;
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error ?? `Request gagal (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export interface AttendeeItem {
  bookingId: string;
  bookingCode: string;
  attendeeName: string;
  attendeeEmail: string;
  ticketTypeName: string;
  quantity: number;
  totalPriceIdr: number;
  status: string;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const api = {
  baseUrl: API_BASE,
  listEvents: (params?: { search?: string; page?: number; limit?: number; sort?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.sort) qs.set("sort", params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ events: EventItem[]; pagination: PaginationMeta }>(`/api/events${suffix}`);
  },
  getEvent: (id: string) => request<{ event: EventDetail }>(`/api/events/${id}`),
  register: (body: { fullName: string; email: string; password: string }) =>
    request<{ user: User; accessToken: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ user: User; accessToken: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  me: (token: string) => request<{ user: User }>("/api/auth/me", {}, token),
  createBooking: (token: string, body: { ticketTypeId: string; quantity: number }) =>
    request<{ booking: BookingItem }>(
      "/api/bookings",
      { method: "POST", body: JSON.stringify(body) },
      token,
    ),
  myBookings: (token: string) => request<{ bookings: BookingItem[] }>("/api/bookings/me", {}, token),
  cancelBooking: (token: string, bookingId: string) =>
    request<{ booking: BookingItem }>(
      `/api/bookings/${bookingId}/cancel`,
      { method: "POST" },
      token,
    ),
  getTicketUrl: (token: string, bookingId: string) =>
    request<{ downloadUrl: string; expiresAt: string }>(
      `/api/bookings/${bookingId}/ticket-url`,
      {},
      token,
    ),
  checkoutPayment: (token: string, bookingId: string) =>
    request<{ payment: { token: string; redirectUrl: string; expiresAt: string } }>(
      `/api/payments/bookings/${bookingId}/checkout`,
      { method: "POST" },
      token,
    ),
  listManagedEvents: (token: string) =>
    request<{ events: ManagedEventItem[] }>("/api/events/manage/mine", {}, token),
  updateEventStatus: (token: string, eventId: string, status: "draft" | "published" | "cancelled") =>
    request<{ event: EventItem }>(
      `/api/events/${eventId}`,
      { method: "PATCH", body: JSON.stringify({ status }) },
      token,
    ),
  deleteEvent: async (token: string, eventId: string) => {
    const res = await fetch(`${API_BASE}/api/events/${eventId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error ?? `Gagal menghapus event (${res.status})`);
    }
  },
  createEvent: (
    token: string,
    body: {
      title: string;
      description: string;
      venue: string;
      startsAt: string;
      endsAt: string;
      status: "draft" | "published" | "cancelled";
    },
  ) =>
    request<{ event: EventItem }>(
      "/api/events",
      { method: "POST", body: JSON.stringify(body) },
      token,
    ),
  createTicketType: (
    token: string,
    eventId: string,
    body: { name: string; priceIdr: number; totalQuota: number },
  ) =>
    request<{ ticketType: TicketType }>(
      `/api/events/${eventId}/ticket-types`,
      { method: "POST", body: JSON.stringify(body) },
      token,
    ),
  listEventAttendees: (token: string, eventId: string) =>
    request<{ attendees: AttendeeItem[] }>(`/api/events/${eventId}/attendees`, {}, token),
};
