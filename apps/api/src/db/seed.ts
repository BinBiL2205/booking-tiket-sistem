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
  const organizerBId = userIds["organizer.b@ticketing.local"];

  const dummyEvents = [
    {
      organizerId: organizerAId,
      title: "Workshop Backend Node.js & PostgreSQL",
      description: "Belajar transaksi database, row locking, dan RBAC dari nol.",
      venue: "Jakarta Convention Hall",
      daysOffset: 7,
      tickets: [
        { name: "Regular", priceIdr: 150000, quota: 50 },
        { name: "VIP", priceIdr: 350000, quota: 20 },
      ],
    },
    {
      organizerId: organizerAId,
      title: "Tech Meetup: Cloud & AI Architecture",
      description: "Sesi berbagi pengalaman arsitektur cloud dan AI bersama praktisi industri.",
      venue: "GoWork Pacific Place, Jakarta",
      daysOffset: 10,
      tickets: [
        { name: "Gratis (Umum)", priceIdr: 0, quota: 100 },
        { name: "Networking Pass", priceIdr: 75000, quota: 30 },
      ],
    },
    {
      organizerId: organizerBId ?? organizerAId,
      title: "Konser Musik Indie Senja",
      description: "Nikmati malam penuh musik indie terbaik di panggung terbuka.",
      venue: "Lapangan D Senayan, Jakarta",
      daysOffset: 14,
      tickets: [
        { name: "Festival", priceIdr: 200000, quota: 200 },
        { name: "VIP Stage", priceIdr: 450000, quota: 50 },
      ],
    },
    {
      organizerId: organizerBId ?? organizerAId,
      title: "Workshop UI/UX Design System",
      description: "Membangun design system yang skalabel dengan Figma dan Tailwind CSS.",
      venue: "Bandung Creative Hub",
      daysOffset: 21,
      tickets: [
        { name: "Early Bird", priceIdr: 100000, quota: 40 },
        { name: "Regular", priceIdr: 180000, quota: 60 },
      ],
    },
  ];

  for (const ev of dummyEvents) {
    if (!ev.organizerId) continue;

    const existingEvent = await pgPool.query<{ id: string }>(
      `SELECT id FROM events WHERE organizer_id = $1 AND title = $2 LIMIT 1`,
      [ev.organizerId, ev.title],
    );

    let eventId = existingEvent.rows[0]?.id;
    if (!eventId) {
      const inserted = await pgPool.query<{ id: string }>(
        `INSERT INTO events (organizer_id, title, description, venue, starts_at, ends_at, status)
         VALUES ($1, $2, $3, $4, NOW() + ($5 || ' days')::INTERVAL, NOW() + ($5 || ' days 3 hours')::INTERVAL, 'published')
         RETURNING id`,
        [ev.organizerId, ev.title, ev.description, ev.venue, ev.daysOffset],
      );
      eventId = inserted.rows[0]?.id;
    }

    if (eventId) {
      for (const tt of ev.tickets) {
        await pgPool.query(
          `INSERT INTO ticket_types (event_id, name, price_idr, total_quota, available_quota)
           VALUES ($1, $2, $3, $4, $4)
           ON CONFLICT (event_id, name) DO NOTHING`,
          [eventId, tt.name, tt.priceIdr, tt.quota],
        );
      }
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
