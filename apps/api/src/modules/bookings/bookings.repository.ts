import crypto from "node:crypto";
import { pgPool } from "../../config/db.js";
import { AppError } from "../../utils/app-error.js";

export type BookingStatus = "pending_payment" | "confirmed" | "cancelled" | "expired";

export interface BookingRow {
  id: string;
  booking_code: string;
  event_id: string;
  ticket_type_id: string;
  attendee_id: string;
  quantity: number;
  unit_price_idr: number;
  total_price_idr: number;
  status: BookingStatus;
  e_ticket_path: string | null;
  cancelled_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface BookingListRow extends BookingRow {
  event_title: string;
  event_venue: string;
  event_starts_at: Date;
  ticket_type_name: string;
}

interface LockedTicketTypeRow {
  id: string;
  event_id: string;
  price_idr: number;
  available_quota: number;
  event_status: string;
}

function generateBookingCode(): string {
  return `TKT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createBookingWithLock(input: {
  attendeeId: string;
  ticketTypeId: string;
  quantity: number;
}): Promise<BookingRow> {
  const client = await pgPool.connect();
  try {
    await client.query("BEGIN");

    const lockedResult = await client.query<LockedTicketTypeRow>(
      `SELECT tt.id, tt.event_id, tt.price_idr, tt.available_quota, e.status AS event_status
       FROM ticket_types tt
       JOIN events e ON e.id = tt.event_id
       WHERE tt.id = $1
       FOR UPDATE OF tt`,
      [input.ticketTypeId],
    );

    const ticketType = lockedResult.rows[0];
    if (!ticketType) {
      throw new AppError("Jenis tiket tidak ditemukan", 404);
    }

    if (ticketType.event_status !== "published") {
      throw new AppError("Event belum dipublikasikan atau sudah dibatalkan", 409);
    }

    if (ticketType.available_quota < input.quantity) {
      throw new AppError("Kuota tiket tidak mencukupi", 409);
    }

    await client.query(
      `UPDATE ticket_types
       SET available_quota = available_quota - $2, updated_at = NOW()
       WHERE id = $1`,
      [ticketType.id, input.quantity],
    );

    const bookingCode = generateBookingCode();
    const totalPriceIdr = ticketType.price_idr * input.quantity;

    const insertedResult = await client.query<BookingRow>(
      `INSERT INTO bookings (
         booking_code, event_id, ticket_type_id, attendee_id,
         quantity, unit_price_idr, total_price_idr, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_payment')
       RETURNING id, booking_code, event_id, ticket_type_id, attendee_id,
                 quantity, unit_price_idr, total_price_idr, status,
                 e_ticket_path, cancelled_at, created_at, updated_at`,
      [
        bookingCode,
        ticketType.event_id,
        ticketType.id,
        input.attendeeId,
        input.quantity,
        ticketType.price_idr,
        totalPriceIdr,
      ],
    );

    const booking = insertedResult.rows[0];
    if (!booking) {
      throw new Error("Failed to insert booking");
    }

    await client.query("COMMIT");
    return booking;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function cancelBookingWithLock(input: {
  bookingId: string;
  userId: string;
  isAdmin: boolean;
}): Promise<BookingRow> {
  const client = await pgPool.connect();
  try {
    await client.query("BEGIN");

    const bookingResult = await client.query<BookingRow>(
      `SELECT id, booking_code, event_id, ticket_type_id, attendee_id,
              quantity, unit_price_idr, total_price_idr, status,
              e_ticket_path, cancelled_at, created_at, updated_at
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [input.bookingId],
    );

    const booking = bookingResult.rows[0];
    if (!booking) {
      throw new AppError("Booking tidak ditemukan", 404);
    }

    if (!input.isAdmin && booking.attendee_id !== input.userId) {
      throw new AppError("Forbidden: Anda tidak memiliki akses ke booking ini", 403);
    }

    if (booking.status === "cancelled") {
      throw new AppError("Booking sudah dibatalkan sebelumnya", 409);
    }

    const updatedResult = await client.query<BookingRow>(
      `UPDATE bookings
       SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
       WHERE id = $1
       RETURNING id, booking_code, event_id, ticket_type_id, attendee_id,
                 quantity, unit_price_idr, total_price_idr, status,
                 e_ticket_path, cancelled_at, created_at, updated_at`,
      [booking.id],
    );

    await client.query(
      `UPDATE ticket_types
       SET available_quota = available_quota + $2, updated_at = NOW()
       WHERE id = $1`,
      [booking.ticket_type_id, booking.quantity],
    );

    const updated = updatedResult.rows[0];
    if (!updated) {
      throw new Error("Failed to cancel booking");
    }

    await client.query("COMMIT");
    return updated;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function listBookingsByAttendee(attendeeId: string): Promise<BookingListRow[]> {
  const res = await pgPool.query<BookingListRow>(
    `SELECT b.id, b.booking_code, b.event_id, b.ticket_type_id, b.attendee_id,
            b.quantity, b.unit_price_idr, b.total_price_idr, b.status,
            b.e_ticket_path, b.cancelled_at, b.created_at, b.updated_at,
            e.title AS event_title, e.venue AS event_venue, e.starts_at AS event_starts_at,
            tt.name AS ticket_type_name
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     JOIN ticket_types tt ON tt.id = b.ticket_type_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC`,
    [attendeeId],
  );
  return res.rows;
}

export interface BookingDetailRow extends BookingListRow {
  attendee_email: string;
}

export async function findBookingDetailById(bookingId: string): Promise<BookingDetailRow | null> {
  const res = await pgPool.query<BookingDetailRow>(
    `SELECT b.id, b.booking_code, b.event_id, b.ticket_type_id, b.attendee_id,
            b.quantity, b.unit_price_idr, b.total_price_idr, b.status,
            b.e_ticket_path, b.cancelled_at, b.created_at, b.updated_at,
            e.title AS event_title, e.venue AS event_venue, e.starts_at AS event_starts_at,
            tt.name AS ticket_type_name, u.email AS attendee_email
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     JOIN ticket_types tt ON tt.id = b.ticket_type_id
     JOIN users u ON u.id = b.attendee_id
     WHERE b.id = $1
     LIMIT 1`,
    [bookingId],
  );
  return res.rows[0] ?? null;
}

export async function updateBookingETicketPath(
  bookingId: string,
  filePath: string,
): Promise<void> {
  await pgPool.query(
    `UPDATE bookings
     SET e_ticket_path = $2, updated_at = NOW()
     WHERE id = $1`,
    [bookingId, filePath],
  );
}
