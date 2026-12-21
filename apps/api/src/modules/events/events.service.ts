import type { AuthPayload } from "../../middlewares/auth.js";
import { AppError } from "../../utils/app-error.js";
import {
  deleteEventById,
  findEventById,
  findTicketTypesByEventId,
  insertEvent,
  insertTicketType,
  listEventAttendeesByEventId,
  listEventsForManager,
  listPublishedEvents,
  updateEventById,
  type EventRow,
  type TicketTypeRow,
} from "./events.repository.js";
import type {
  CreateEventInput,
  CreateTicketTypeInput,
  ListEventsQuery,
  UpdateEventInput,
} from "./events.schema.js";

function toEventDto(row: EventRow) {
  return {
    id: row.id,
    organizerId: row.organizer_id,
    title: row.title,
    description: row.description,
    venue: row.venue,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toTicketTypeDto(row: TicketTypeRow) {
  return {
    id: row.id,
    eventId: row.event_id,
    name: row.name,
    priceIdr: row.price_idr,
    totalQuota: row.total_quota,
    availableQuota: row.available_quota,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertEventOwnership(event: EventRow, user: AuthPayload): void {
  if (user.role === "admin") {
    return;
  }
  if (user.role === "organizer" && event.organizer_id === user.sub) {
    return;
  }
  throw new AppError("Forbidden: Anda tidak memiliki akses ke event ini", 403);
}

export async function getPublishedEvents(query: ListEventsQuery) {
  const { rows, total } = await listPublishedEvents(query);
  return {
    events: rows.map(toEventDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getEventDetail(eventId: string) {
  const event = await findEventById(eventId);
  if (!event) {
    throw new AppError("Event tidak ditemukan", 404);
  }
  const ticketTypes = await findTicketTypesByEventId(eventId);
  return {
    ...toEventDto(event),
    ticketTypes: ticketTypes.map(toTicketTypeDto),
  };
}

export async function createEvent(user: AuthPayload, input: CreateEventInput) {
  const created = await insertEvent(user.sub, input);
  return toEventDto(created);
}

export async function updateEvent(user: AuthPayload, eventId: string, input: UpdateEventInput) {
  const existing = await findEventById(eventId);
  if (!existing) {
    throw new AppError("Event tidak ditemukan", 404);
  }
  assertEventOwnership(existing, user);

  const nextStartsAt = input.startsAt ? new Date(input.startsAt) : existing.starts_at;
  const nextEndsAt = input.endsAt ? new Date(input.endsAt) : existing.ends_at;
  if (nextEndsAt <= nextStartsAt) {
    throw new AppError("endsAt harus lebih besar dari startsAt", 400);
  }

  const updated = await updateEventById(eventId, input);
  if (!updated) {
    throw new AppError("Event tidak ditemukan", 404);
  }
  return toEventDto(updated);
}

export async function deleteEvent(user: AuthPayload, eventId: string) {
  const existing = await findEventById(eventId);
  if (!existing) {
    throw new AppError("Event tidak ditemukan", 404);
  }
  assertEventOwnership(existing, user);

  const deleted = await deleteEventById(eventId);
  if (!deleted) {
    throw new AppError("Event tidak ditemukan", 404);
  }
}

export async function createTicketType(
  user: AuthPayload,
  eventId: string,
  input: CreateTicketTypeInput,
) {
  const existing = await findEventById(eventId);
  if (!existing) {
    throw new AppError("Event tidak ditemukan", 404);
  }
  assertEventOwnership(existing, user);

  const created = await insertTicketType(eventId, input);
  return toTicketTypeDto(created);
}

export async function getManagedEvents(user: AuthPayload) {
  const rows = await listEventsForManager({
    userId: user.sub,
    isAdmin: user.role === "admin",
  });
  return rows.map((row) => ({
    ...toEventDto(row),
    ticketsSold: row.tickets_sold,
    revenueIdr: row.revenue_idr,
  }));
}

export async function getEventAttendees(user: AuthPayload, eventId: string) {
  const existing = await findEventById(eventId);
  if (!existing) {
    throw new AppError("Event tidak ditemukan", 404);
  }
  assertEventOwnership(existing, user);

  const rows = await listEventAttendeesByEventId(eventId);
  return rows.map((row) => ({
    bookingId: row.booking_id,
    bookingCode: row.booking_code,
    attendeeName: row.attendee_name,
    attendeeEmail: row.attendee_email,
    ticketTypeName: row.ticket_type_name,
    quantity: row.quantity,
    totalPriceIdr: row.total_price_idr,
    status: row.status,
    createdAt: row.created_at,
  }));
}
