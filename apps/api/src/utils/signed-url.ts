import crypto from "node:crypto";
import { env } from "../config/env.js";

export function createTicketSignature(bookingId: string, exp: number): string {
  const payload = `${bookingId}:${exp}`;
  return crypto
    .createHmac("sha256", env.PDF_SIGNING_SECRET)
    .update(payload)
    .digest("hex");
}

export function verifyTicketSignature(
  bookingId: string,
  exp: number,
  sig: string,
): { valid: boolean; reason?: "expired" | "invalid_signature" } {
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(exp) || exp < now) {
    return { valid: false, reason: "expired" };
  }

  const expected = createTicketSignature(bookingId, exp);
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(sig, "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return { valid: false, reason: "invalid_signature" };
  }

  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return { valid: false, reason: "invalid_signature" };
  }

  return { valid: true };
}
