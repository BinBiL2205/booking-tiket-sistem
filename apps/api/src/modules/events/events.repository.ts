import { pgPool } from "../../config/db.js";
import type { CreateEventInput, CreateTicketTypeInput, UpdateEventInput } from "./events.schema.js";
import { AppError } from "../../utils/app-error.js";

export type EventStatus = "draft" | "published" | "cancelled";

export interface EventRow {
  id: string;
  organizer_id: string;
  title: string;
  description: string;
  venue: string;
  starts_at: Date;
  ends_at: Date;
  status: EventStatus;
  created_at: Date;
  updated_at: Date;
}

export interface TicketTypeRow {
  id: string;
  event_id: string;
  name: string;
  price_idr: number;
  total_quota: number;
  available_quota: number;
  created_at: Date;
  updated_at: Date;
}

const SORT_CLAUSE_MAP = {
  starts_at_asc: "starts_at ASC",
  starts_at_desc: "starts_at DESC",
  created_at_desc: "created_at DESC",
} as const;

export async function listPublishedEvents(query: {
  search?: string | undefined;
  page: number;
  limit: number;
  sort: keyof typeof SORT_CLAUSE_MAP;
}): Promise<{ rows: EventRow[]; total: number }> {
  const params: unknown[] = [];
  const conditions: string[] = ["status = 'published'"];

  if (query.search && query.search.length > 0) {
    params.push(`%${query.search}%`);
    const idx = params.length;
    conditions.push(`(title ILIKE $${idx} OR venue ILIKE $${idx} OR description ILIKE $${idx})`);
  }

  const whereSql = conditions.join(" AND ");
  const orderBySql = SORT_CLAUSE_MAP[query.sort];

  const countRes = await pgPool.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM events WHERE ${whereSql}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const offset = (query.page - 1) * query.limit;
  params.push(query.limit, offset);
  const limitIdx = params.length - 1;
  const offsetIdx = params.length;

  const res = await pgPool.query<EventRow>(
    `SELECT id, organizer_id, title, description, venue, starts_at, ends_at, status, created_at, updated_at
     FROM events
     WHERE ${whereSql}
     ORDER BY ${orderBySql}
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params,
  );
  return { rows: res.rows, total };
}

export async function findEventById(id: string): Promise<EventRow | null> {
  const res = await pgPool.query<EventRow>(
    `SELECT id, organizer_id, title, description, venue, starts_at, ends_at, status, created_at, updated_at
     FROM events
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  return res.rows[0] ?? null;
}

export async function findTicketTypesByEventId(eventId: string): Promise<TicketTypeRow[]> {
  const res = await pgPool.query<TicketTypeRow>(
    `SELECT id, event_id, name, price_idr, total_quota, available_quota, created_at, updated_at
     FROM ticket_types
     WHERE event_id = $1
     ORDER BY price_idr ASC`,
    [eventId],
  );
  return res.rows;
}

export async function insertEvent(
  organizerId: string,
  input: CreateEventInput,
): Promise<EventRow> {
  const res = await pgPool.query<EventRow>(
    `INSERT INTO events (organizer_id, title, description, venue, starts_at, ends_at, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, organizer_id, title, description, venue, starts_at, ends_at, status, created_at, updated_at`,
    [
      organizerId,
      input.title,
      input.description,
      input.venue,
      input.startsAt,
      input.endsAt,
      input.status,
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error("Failed to insert event");
  }
  return row;
}

export async function updateEventById(
  id: string,
  input: UpdateEventInput,
): Promise<EventRow | null> {
  const res = await pgPool.query<EventRow>(
    `UPDATE events
     SET
       title = COALESCE($2, title),
       description = COALESCE($3, description),
       venue = COALESCE($4, venue),
       starts_at = COALESCE($5, starts_at),
       ends_at = COALESCE($6, ends_at),
       status = COALESCE($7, status),
       updated_at = NOW()
     WHERE id = $1
     RETURNING id, organizer_id, title, description, venue, starts_at, ends_at, status, created_at, updated_at`,
    [
      id,
      input.title ?? null,
      input.description ?? null,
      input.venue ?? null,
      input.startsAt ?? null,
      input.endsAt ?? null,
      input.status ?? null,
    ],
  );
  return res.rows[0] ?? null;
}

export async function deleteEventById(eventId: string) {
  try {
    const result = await pgPool.query(
      `DELETE FROM events WHERE id = $1 RETURNING id`,
      [eventId],
    );
    return result.rows[0] ?? null;
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23001" || pgErr?.code === "23503") {
      throw new AppError(
        "Event tidak dapat dihapus karena sudah memiliki riwayat booking. Ubah status event menjadi archived atau cancelled sebagai gantinya.",
        409,
      );
    }
    throw err;
  }
}

export interface ManagedEventRow extends EventRow {
  tickets_sold: number;
  revenue_idr: number;
}

export async function listEventsForManager(input: {
  userId: string;
  isAdmin: boolean;
}): Promise<ManagedEventRow[]> {
  const baseSelect = `
    SELECT e.id, e.organizer_id, e.title, e.description, e.venue,
           e.starts_at, e.ends_at, e.status, e.created_at, e.updated_at,
           COALESCE(SUM(CASE WHEN b.status = 'confirmed' THEN b.quantity ELSE 0 END), 0)::int AS tickets_sold,
           COALESCE(SUM(CASE WHEN b.status = 'confirmed' THEN b.total_price_idr ELSE 0 END), 0)::int AS revenue_idr
    FROM events e
    LEFT JOIN bookings b ON b.event_id = e.id`;

  const res = input.isAdmin
    ? await pgPool.query<ManagedEventRow>(
        `${baseSelect}
         GROUP BY e.id
         ORDER BY e.created_at DESC`,
      )
    : await pgPool.query<ManagedEventRow>(
        `${baseSelect}
         WHERE e.organizer_id = $1
         GROUP BY e.id
         ORDER BY e.created_at DESC`,
        [input.userId],
      );
  return res.rows;
}

export interface EventAttendeeRow {
  booking_id: string;
  booking_code: string;
  attendee_name: string;
  attendee_email: string;
  ticket_type_name: string;
  quantity: number;
  total_price_idr: number;
  status: string;
  created_at: Date;
}

export async function listEventAttendeesByEventId(eventId: string): Promise<EventAttendeeRow[]> {
  const res = await pgPool.query<EventAttendeeRow>(
    `SELECT b.id AS booking_id,
            b.booking_code,
            u.full_name AS attendee_name,
            u.email AS attendee_email,
            tt.name AS ticket_type_name,
            b.quantity,
            b.total_price_idr,
            b.status,
            b.created_at
     FROM bookings b
     JOIN users u ON u.id = b.attendee_id
     JOIN ticket_types tt ON tt.id = b.ticket_type_id
     WHERE b.event_id = $1
     ORDER BY b.created_at DESC`,
    [eventId],
  );
  return res.rows;
}

export async function insertTicketType(
  eventId: string,
  input: CreateTicketTypeInput,
): Promise<TicketTypeRow> {
  const res = await pgPool.query<TicketTypeRow>(
    `INSERT INTO ticket_types (event_id, name, price_idr, total_quota, available_quota)
     VALUES ($1, $2, $3, $4, $4)
     RETURNING id, event_id, name, price_idr, total_quota, available_quota, created_at, updated_at`,
    [eventId, input.name, input.priceIdr, input.totalQuota],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error("Failed to insert ticket type");
  }
  return row;
}
