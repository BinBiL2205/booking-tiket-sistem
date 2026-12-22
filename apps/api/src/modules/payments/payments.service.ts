import crypto from "node:crypto";
import { env } from "../../config/env.js";
import type { AuthPayload } from "../../middlewares/auth.js";
import { AppError } from "../../utils/app-error.js";
import { findBookingDetailById } from "../bookings/bookings.repository.js";
import { processPaymentWebhookAtomic, savePaymentCheckoutInfo } from "./payments.repository.js";
import type { MidtransWebhookPayload } from "./payments.schema.js";

function requireMidtransServerKey(): string {
  if (!env.MIDTRANS_SERVER_KEY) {
    throw new AppError(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di apps/api/.env",
      503,
    );
  }
  return env.MIDTRANS_SERVER_KEY;
}

export function computeMidtransSignature(input: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  serverKey: string;
}): string {
  const raw = `${input.orderId}${input.statusCode}${input.grossAmount}${input.serverKey}`;
  return crypto.createHash("sha512").update(raw).digest("hex");
}

function verifyMidtransSignature(payload: MidtransWebhookPayload, serverKey: string): boolean {
  const expected = computeMidtransSignature({
    orderId: payload.order_id,
    statusCode: payload.status_code,
    grossAmount: payload.gross_amount,
    serverKey,
  });

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(payload.signature_key, "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string,
): "confirmed" | "expired" | "cancelled" | "ignore" {
  if (transactionStatus === "capture") {
    return fraudStatus === "accept" ? "confirmed" : "ignore";
  }
  if (transactionStatus === "settlement") {
    return "confirmed";
  }
  if (transactionStatus === "expire") {
    return "expired";
  }
  if (transactionStatus === "cancel" || transactionStatus === "deny") {
    return "cancelled";
  }
  return "ignore";
}

export async function createPaymentCheckout(user: AuthPayload, bookingId: string) {
  const serverKey = requireMidtransServerKey();

  const booking = await findBookingDetailById(bookingId);
  if (!booking) {
    throw new AppError("Booking tidak ditemukan", 404);
  }
  if (user.role !== "admin" && booking.attendee_id !== user.sub) {
    throw new AppError("Forbidden: Anda tidak memiliki akses ke booking ini", 403);
  }
  if (booking.status === "cancelled") {
    throw new AppError("Booking sudah dibatalkan", 409);
  }

  // Tiket gratis (Rp 0) langsung dikonfirmasi tanpa memanggil Midtrans
  if (booking.total_price_idr <= 0) {
    await processPaymentWebhookAtomic({
      payload: {
        order_id: booking.booking_code,
        status_code: "200",
        gross_amount: "0",
        signature_key: "free-ticket",
        transaction_status: "settlement",
        fraud_status: "accept",
        transaction_id: `FREE-${booking.booking_code}`,
      },
      idempotencyKey: `free-${booking.booking_code}`,
      targetStatus: "confirmed",
    });
    return {
      bookingId: booking.id,
      bookingCode: booking.booking_code,
      status: "confirmed",
      redirectUrl: null,
    };
  }

  const snapBaseUrl = env.MIDTRANS_IS_PRODUCTION
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";

  const authHeader = `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`;
  const response = await fetch(`${snapBaseUrl}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: booking.booking_code,
        gross_amount: booking.total_price_idr,
      },
      customer_details: {
        email: booking.attendee_email,
      },
    }),
  });

  if (!response.ok) {
    throw new AppError(`Gagal membuat transaksi Midtrans (${response.status})`, 502);
  }

  const data = (await response.json()) as { token?: string; redirect_url?: string };
  if (!data.token || !data.redirect_url) {
    throw new AppError("Response Midtrans tidak lengkap", 502);
  }

  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await savePaymentCheckoutInfo({
    bookingId: booking.id,
    paymentRef: data.token,
    paymentUrl: data.redirect_url,
    expiresAt,
  });

  return {
    bookingId: booking.id,
    bookingCode: booking.booking_code,
    token: data.token,
    redirectUrl: data.redirect_url,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function handleMidtransWebhook(payload: MidtransWebhookPayload) {
  const serverKey = requireMidtransServerKey();

  if (!verifyMidtransSignature(payload, serverKey)) {
    console.log("DEBUG_MIDTRANS_WEBHOOK", {
      order_id: payload.order_id,
      status_code: payload.status_code,
      gross_amount: payload.gross_amount,
      gross_amount_type: typeof payload.gross_amount,
      received_sig: payload.signature_key,
      expected_sig: computeMidtransSignature(payload, serverKey), // opsional jika fungsinya tersedia di scope ini
      key_length: serverKey.length,
      key_prefix: serverKey.slice(0, 14),
      key_suffix: serverKey.slice(-4),
    });

    throw new AppError("Forbidden: signature webhook Midtrans tidak valid", 403);
  }

  const targetStatus = mapMidtransStatus(payload.transaction_status, payload.fraud_status);
  const idempotencyKey = `${payload.order_id}:${payload.transaction_id ?? payload.status_code}:${payload.transaction_status}`;

  return processPaymentWebhookAtomic({
    payload,
    idempotencyKey,
    targetStatus,
  });
}