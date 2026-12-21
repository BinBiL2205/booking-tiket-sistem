import fs from "node:fs";
import type { AuthPayload } from "../../middlewares/auth.js";
import { AppError } from "../../utils/app-error.js";
import { generateETicketPdf, resolvePrivatePdfPath } from "../../utils/pdf.js";
import { createTicketSignature, verifyTicketSignature } from "../../utils/signed-url.js";
import {
  cancelBookingWithLock,
  createBookingWithLock,
  findBookingDetailById,
  listBookingsByAttendee,
  updateBookingETicketPath,
  type BookingListRow,
  type BookingRow,
} from "./bookings.repository.js";
import type { CreateBookingInput } from "./bookings.schema.js";

const SIGNED_URL_TTL_SECONDS = 300;

function toBookingDto(row: BookingRow) {
  return {
    id: row.id,
    bookingCode: row.booking_code,
    eventId: row.event_id,
    ticketTypeId: row.ticket_type_id,
    attendeeId: row.attendee_id,
    quantity: row.quantity,
    unitPriceIdr: row.unit_price_idr,
    totalPriceIdr: row.total_price_idr,
    status: row.status,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toBookingListDto(row: BookingListRow) {
  return {
    ...toBookingDto(row),
    eventTitle: row.event_title,
    eventVenue: row.event_venue,
    eventStartsAt: row.event_starts_at,
    ticketTypeName: row.ticket_type_name,
  };
}

export async function checkoutBooking(user: AuthPayload, input: CreateBookingInput) {
  const booking = await createBookingWithLock({
    attendeeId: user.sub,
    ticketTypeId: input.ticketTypeId,
    quantity: input.quantity,
  });
  return toBookingDto(booking);
}

export async function getMyBookings(userId: string) {
  const rows = await listBookingsByAttendee(userId);
  return rows.map(toBookingListDto);
}

export async function cancelBooking(user: AuthPayload, bookingId: string) {
  const cancelled = await cancelBookingWithLock({
    bookingId,
    userId: user.sub,
    isAdmin: user.role === "admin",
  });
  return toBookingDto(cancelled);
}

export async function getSignedTicketUrl(user: AuthPayload, bookingId: string) {
  const booking = await findBookingDetailById(bookingId);
  if (!booking) {
    throw new AppError("Booking tidak ditemukan", 404);
  }

  if (user.role !== "admin" && booking.attendee_id !== user.sub) {
    throw new AppError("Forbidden: Anda tidak memiliki akses ke e-tiket ini", 403);
  }

  if (booking.status !== "confirmed") {
    throw new AppError(
      "Pembayaran belum selesai. Selesaikan pembayaran terlebih dahulu untuk mengunduh e-tiket.",
      409,
    );
  }

  let fileName = booking.e_ticket_path;
  const needsGeneration = !fileName || !fs.existsSync(resolvePrivatePdfPath(fileName));
  if (needsGeneration) {
    fileName = await generateETicketPdf({
      bookingId: booking.id,
      bookingCode: booking.booking_code,
      eventTitle: booking.event_title,
      eventVenue: booking.event_venue,
      ticketTypeName: booking.ticket_type_name,
      quantity: booking.quantity,
      attendeeEmail: booking.attendee_email,
      status: booking.status,
    });
    await updateBookingETicketPath(booking.id, fileName);
  }

  const exp = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SECONDS;
  const sig = createTicketSignature(booking.id, exp);

  return {
    downloadUrl: `/api/bookings/${booking.id}/ticket?exp=${exp}&sig=${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export async function getVerifiedTicketFile(bookingId: string, exp: number, sig: string) {
  const check = verifyTicketSignature(bookingId, exp, sig);
  if (!check.valid) {
    const message =
      check.reason === "expired"
        ? "Forbidden: signed URL sudah kedaluwarsa"
        : "Forbidden: signature tidak valid";
    throw new AppError(message, 403);
  }

  const booking = await findBookingDetailById(bookingId);
  if (!booking || !booking.e_ticket_path) {
    throw new AppError("File e-tiket tidak ditemukan", 404);
  }

  return {
    filePath: resolvePrivatePdfPath(booking.e_ticket_path),
    fileName: `e-ticket-${booking.booking_code}.pdf`,
  };
}
