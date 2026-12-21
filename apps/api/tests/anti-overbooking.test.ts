import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeDatabasePool, pgPool } from "../src/config/db.js";
import { createBookingWithLock } from "../src/modules/bookings/bookings.repository.js";
import { AppError } from "../src/utils/app-error.js";

after(async () => {
  await closeDatabasePool();
});

test("anti-overbooking: 20 concurrent bookings for 5 tickets only succeed 5 times", async () => {
  const uniqueSuffix = Date.now().toString(36);
  const totalQuota = 5;
  const concurrentAttempts = 20;

  let organizerId = "";
  let attendeeId = "";
  let eventId = "";
  let ticketTypeId = "";

  try {
    const orgRes = await pgPool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Test Organizer', $1, 'dummy-hash', 'organizer')
       RETURNING id`,
      [`test-org-${uniqueSuffix}@example.local`],
    );
    organizerId = orgRes.rows[0]?.id ?? "";

    const attRes = await pgPool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ('Test Attendee', $1, 'dummy-hash', 'attendee')
       RETURNING id`,
      [`test-att-${uniqueSuffix}@example.local`],
    );
    attendeeId = attRes.rows[0]?.id ?? "";

    const eventRes = await pgPool.query<{ id: string }>(
      `INSERT INTO events (organizer_id, title, description, venue, starts_at, ends_at, status)
       VALUES ($1, $2, 'Concurrency test event description', 'Test Venue', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 'published')
       RETURNING id`,
      [organizerId, `Concurrency Test ${uniqueSuffix}`],
    );
    eventId = eventRes.rows[0]?.id ?? "";

    const ttRes = await pgPool.query<{ id: string }>(
      `INSERT INTO ticket_types (event_id, name, price_idr, total_quota, available_quota)
       VALUES ($1, 'Flash Sale', 100000, $2, $2)
       RETURNING id`,
      [eventId, totalQuota],
    );
    ticketTypeId = ttRes.rows[0]?.id ?? "";

    // Fire 20 booking requests simultaneously
    const results = await Promise.allSettled(
      Array.from({ length: concurrentAttempts }, () =>
        createBookingWithLock({
          attendeeId,
          ticketTypeId,
          quantity: 1,
        }),
      ),
    );

    const succeeded = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter((r) => r.status === "rejected");

    assert.equal(
      succeeded.length,
      totalQuota,
      `Expected exactly ${totalQuota} successful bookings, got ${succeeded.length}`,
    );
    assert.equal(
      failed.length,
      concurrentAttempts - totalQuota,
      `Expected ${concurrentAttempts - totalQuota} rejected bookings, got ${failed.length}`,
    );

    for (const rejection of failed) {
      assert.ok(rejection.reason instanceof AppError, "Rejection should be an AppError");
      assert.equal(rejection.reason.statusCode, 409, "Rejection status code should be 409");
    }

    const quotaRes = await pgPool.query<{ available_quota: number }>(
      `SELECT available_quota FROM ticket_types WHERE id = $1`,
      [ticketTypeId],
    );
    assert.equal(quotaRes.rows[0]?.available_quota, 0, "Remaining quota must be exactly 0");
  } finally {
    if (eventId) {
      await pgPool.query(`DELETE FROM bookings WHERE event_id = $1`, [eventId]);
      await pgPool.query(`DELETE FROM ticket_types WHERE event_id = $1`, [eventId]);
      await pgPool.query(`DELETE FROM events WHERE id = $1`, [eventId]);
    }
    if (organizerId || attendeeId) {
      await pgPool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [
        [organizerId, attendeeId].filter(Boolean),
      ]);
    }
  }
});
