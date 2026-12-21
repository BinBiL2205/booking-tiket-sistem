import type { AuthPayload } from "../../middlewares/auth.js";
import {
  cancelBookingWithLock,
  createBookingWithLock,
  listBookingsByAttendee,
  type BookingListRow,
  type BookingRow,
} from "./bookings.repository.js";
import type { CreateBookingInput } from "./bookings.schema.js";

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
