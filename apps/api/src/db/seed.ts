import bcrypt from "bcryptjs";
import { closeDatabasePool, pgPool } from "../config/db.js";
import { logger } from "../config/logger.js";

const DEFAULT_PASSWORD = "password123";

async function seed(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  const users = [
    { fullName: "Platform Admin", email: "admin@ticketing.local", role: "admin" },
    { fullName: "Organizer Alpha", email: "organizer.a@ticketing.local", role: "organizer" },
    { fullName: "Organizer Beta", email: "organizer.b@ticketing.local", role: "organizer" },
    { fullName: "Attendee Satu", email: "attendee@ticketing.local", role: "attendee" },
  ] as const;

  const userIds: Record<string, string> = {};

  for (const user of users) {
    const res = await pgPool.query<{ id: string }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [user.fullName, user.email, passwordHash, user.role],
    );
    const id = res.rows[0]?.id;
    if (id) {
      userIds[user.email] = id;
    }
  }

  const organizerAId = userIds["organizer.a@ticketing.local"];
  if (organizerAId) {
    const existingEvent = await pgPool.query<{ id: string }>(
      `SELECT id FROM events WHERE organizer_id = $1 AND title = $2 LIMIT 1`,
      [organizerAId, "Workshop Backend Node.js & PostgreSQL"],
    );

    let eventId = existingEvent.rows[0]?.id;
    if (!eventId) {
      const inserted = await pgPool.query<{ id: string }>(
        `INSERT INTO events (organizer_id, title, description, venue, starts_at, ends_at, status)
         VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days', NOW() + INTERVAL '7 days 3 hours', 'published')
         RETURNING id`,
        [
          organizerAId,
          "Workshop Backend Node.js & PostgreSQL",
          "Belajar transaksi database, row locking, dan RBAC dari nol.",
          "Jakarta Convention Hall",
        ],
      );
      eventId = inserted.rows[0]?.id;
    }

    if (eventId) {
      await pgPool.query(
        `INSERT INTO ticket_types (event_id, name, price_idr, total_quota, available_quota)
         VALUES ($1, 'Regular', 150000, 50, 50)
         ON CONFLICT (event_id, name) DO NOTHING`,
        [eventId],
      );
    }
  }

  logger.info(
    { seededUsers: users.map((u) => ({ email: u.email, role: u.role })) },
    "Database seed completed successfully (default password: password123)",
  );
}

seed()
  .catch((err) => {
    logger.error({ err }, "Database seed failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabasePool();
  });
