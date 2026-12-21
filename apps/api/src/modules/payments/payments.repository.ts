import { pgPool } from "../../config/db.js";
import { AppError } from "../../utils/app-error.js";
import type { MidtransWebhookPayload } from "./payments.schema.js";

export interface PaymentBookingRow {
  id: string;
  booking_code: string;
  ticket_type_id: string;
  attendee_id: string;
  quantity: number;
  total_price_idr: number;
  status: "pending_payment" | "confirmed" | "cancelled" | "expired";
  payment_ref: string | null;
  payment_url: string | null;
}

export async function savePaymentCheckoutInfo(input: {
  bookingId: string;
  paymentRef: string;
  paymentUrl: string;
  expiresAt: Date;
}): Promise<void> {
  await pgPool.query(
    `UPDATE bookings
     SET payment_ref = $2,
         payment_url = $3,
         expires_at = $4,
         updated_at = NOW()
     WHERE id = $1`,
    [input.bookingId, input.paymentRef, input.paymentUrl, input.expiresAt],
  );
}

export async function processPaymentWebhookAtomic(input: {
  payload: MidtransWebhookPayload;
  idempotencyKey: string;
  targetStatus: "confirmed" | "expired" | "cancelled" | "ignore";
}): Promise<{ duplicate: boolean; bookingStatus?: string }> {
  const client = await pgPool.connect();
  try {
    await client.query("BEGIN");

    // Idempotency guard: insert event key first
    const eventInsert = await client.query<{ id: string }>(
      `INSERT INTO payment_events (idempotency_key, booking_code, transaction_status, raw_payload)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [
        input.idempotencyKey,
        input.payload.order_id,
        input.payload.transaction_status,
        JSON.stringify(input.payload),
      ],
    );

    if (!eventInsert.rows[0]) {
      await client.query("COMMIT");
      return { duplicate: true };
    }

    const bookingRes = await client.query<PaymentBookingRow>(
      `SELECT id, booking_code, ticket_type_id, attendee_id, quantity, total_price_idr, status, payment_ref, payment_url
       FROM bookings
       WHERE booking_code = $1
       FOR UPDATE`,
      [input.payload.order_id],
    );

    const booking = bookingRes.rows[0];
    if (!booking) {
      throw new AppError("Booking tidak ditemukan untuk order_id tersebut", 404);
    }

    if (input.targetStatus === "ignore") {
      await client.query("COMMIT");
      return { duplicate: false, bookingStatus: booking.status };
    }

    if (input.targetStatus === "confirmed") {
      if (booking.status !== "confirmed") {
        await client.query(
          `UPDATE bookings
           SET status = 'confirmed', paid_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [booking.id],
        );
      }
      await client.query("COMMIT");
      return { duplicate: false, bookingStatus: "confirmed" };
    }

    // expired / cancelled: restore quota only if previously active
    if (booking.status === "pending_payment" || booking.status === "confirmed") {
      await client.query(
        `UPDATE bookings
         SET status = $2, cancelled_at = NOW(), updated_at = NOW()
         WHERE id = $1`,
        [booking.id, input.targetStatus],
      );
      await client.query(
        `UPDATE ticket_types
         SET available_quota = available_quota + $2, updated_at = NOW()
         WHERE id = $1`,
        [booking.ticket_type_id, booking.quantity],
      );
    }

    await client.query("COMMIT");
    return { duplicate: false, bookingStatus: input.targetStatus };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
