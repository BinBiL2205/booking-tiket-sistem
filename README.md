# EventTiket — Event & Workshop Ticketing Platform

Platform booking & tiket event/workshop end-to-end bergaya *Simplified Enterprise* (mini-clone Loket/Eventbrite) yang dirancang untuk mendemonstrasikan praktik backend engineering produksi: **anti-overbooking**, **RBAC & ownership check**, **signed URL PDF**, serta **integrasi payment gateway sandbox**.

## Live Demo
- **Frontend (Vercel):** https://booking-tiket-sistem.vercel.app
- **Backend API (Railway):** https://ticketing-api-production-c1074597.up.railway.app
- **Health Check:** https://ticketing-api-production-c1074597.up.railway.app/health

---

## Tiga Pilar Teknis Utama
1. **Anti-Overbooking (Concurrency Safe)**
   - Menggunakan raw SQL (`pgPool`) dengan transaksi eksplisit `BEGIN / COMMIT / ROLLBACK` dan row locking `SELECT ... FOR UPDATE OF tt` di PostgreSQL.
   - Dijaga di level database dengan constraint `CHECK (available_quota >= 0 AND available_quota <= total_quota)`.
   - Terverifikasi lewat integration concurrency test (`20` request bersamaan untuk `5` tiket → tepat `5` berhasil, `15` ditolak `409 Conflict`, sisa kuota `0`).
2. **RBAC & Ownership Check**
   - Tiga peran: `admin`, `organizer`, dan `attendee`.
   - `organizer` hanya dapat mengubah event dan melihat peserta miliknya sendiri (`403 Forbidden` lintas organizer); `admin` dapat mengelola seluruh event.
3. **Proteksi File PDF (Signed URL)**
   - File e-tiket PDF disimpan di direktori privat (`./storage/private-pdfs`) dan tidak pernah di-expose secara publik.
   - Akses unduh menggunakan **Signed URL HMAC-SHA256** (`crypto.timingSafeEqual`) dengan batas waktu kedaluwarsa (`exp`).

---

## Tech Stack & Arsitektur
- **Monorepo (npm workspaces):**
  - `apps/api`: Node.js 20, TypeScript (`strict: true`), Express 5, PostgreSQL 16 (`pg` raw SQL), Zod, Pino JSON logger, bcryptjs, JWT.
  - `apps/web`: React 19, Vite 6, TypeScript, Tailwind CSS v4.
- **Layered Architecture (`apps/api/src/`):**
  `routes` → `middlewares` (auth, rbac, error-handler) → `controllers` → `services` → `repositories` (raw SQL)
- **Modular Frontend (`apps/web/src/`):**
  `context/AppContext.tsx` (global state & auth routing guard) → `pages/` (`EventsPage`, `EventCheckoutPage`, `MyTicketsPage`, `DashboardPage`, `AuthPage`) → `components/ui/` (`Button`, `Card`) → `utils/formatters.ts`.
- **Payment Gateway:** Midtrans Snap Sandbox + webhook SHA-512 signature verification & idempotency (`payment_events`) + auto-confirm tiket gratis (`Rp 0`).
- **Fitur Utama Terbaru:**
  - Alur checkout 4 langkah (Detail Event → Data Pemesan → Pembayaran 15 menit + promo + auto-polling → E-Ticket QR & PDF).
  - Halaman **Tiket Saya** dengan filter status (`Semua`, `Belum Bayar`, `Berhasil`, `Gagal / Batal`), modal detail pemesanan, dan aturan hilang otomatis setelah 24 jam untuk pesanan belum dibayar.
  - Dashboard Organizer/Admin dengan KPI, manajemen event (status `draft`/`published`/`cancelled`/`archived`, banner URL), kuota tiket, dan daftar peserta.
  - **Pengaturan Akun & Pengajuan Role Organizer:** `attendee` dapat mengajukan perubahan role menjadi `organizer` langsung dari menu Pengaturan Akun; `admin` dapat meninjau, menyetujui, atau menolak pengajuan di Dashboard Admin (transaksi atomik PostgreSQL).
  - **Peningkatan UX:** navigasi cepat **Kembali / Maju** di sub-bar header, pesan error ramah pengguna berbahasa Indonesia, dan notifikasi sukses/error di tengah layar.
- **Panduan Belajar Konsep Utama:** Lihat [LEARNING_GUIDE.md](./LEARNING_GUIDE.md) untuk penjelasan mendalam arsitektur dan konsep penting proyek ini.
- **Infra & CI:** Docker multi-stage (`apps/api/Dockerfile`), `docker-compose.yml` (profile `full`), GitHub Actions CI (`typecheck` & `build`), Neon PostgreSQL, Railway, Vercel.

---

## Endpoint Utama
| Method | Endpoint | Akses | Deskripsi |
|---|---|---|---|
| `GET` | `/health` | Publik | Cek status server & koneksi PostgreSQL |
| `POST` | `/api/auth/register` | Publik | Registrasi user baru (default `attendee`) |
| `POST` | `/api/auth/login` | Publik | Login & mendapatkan JWT `accessToken` |
| `GET` | `/api/auth/me` | Auth | Profil user yang sedang login |
| `GET` | `/api/events` | Publik | Katalog event (`search`, `page`, `limit`, `sort`) |
| `GET` | `/api/events/:id` | Publik | Detail event & pilihan tiket |
| `GET` | `/api/events/manage/mine` | Organizer/Admin | Daftar event yang dikelola |
| `GET` | `/api/events/:id/attendees` | Owner/Admin | Daftar peserta event |
| `POST` | `/api/events` | Organizer/Admin | Buat event baru |
| `PATCH` / `DELETE` | `/api/events/:id` | Owner/Admin | Edit / hapus event |
| `POST` | `/api/events/:id/ticket-types` | Owner/Admin | Tambah jenis tiket & kuota |
| `POST` | `/api/bookings` | Auth | Checkout tiket (anti-overbooking) |
| `GET` | `/api/bookings/me` | Auth | Daftar booking milik sendiri |
| `POST` | `/api/bookings/:id/cancel` | Owner/Admin | Batalkan booking & kembalikan kuota |
| `GET` | `/api/bookings/:id/ticket-url` | Owner/Admin | Generate signed URL e-tiket PDF |
| `GET` | `/api/bookings/:id/ticket` | Signed URL | Unduh e-tiket PDF terverifikasi |
| `POST` | `/api/payments/bookings/:id/checkout` | Owner/Admin | Buat transaksi Midtrans Snap Sandbox |
| `POST` | `/api/payments/webhook` | Midtrans (SHA-512) | Webhook pembayaran idempotent |
| `POST` | `/api/role-requests` | Auth (`attendee`) | Ajukan peningkatan role menjadi `organizer` |
| `GET` | `/api/role-requests/me` | Auth | Cek status pengajuan role terakhir milik sendiri |
| `GET` | `/api/role-requests` | Admin | Daftar seluruh pengajuan role organizer |
| `PATCH` | `/api/role-requests/:id/review` | Admin | Setujui / tolak pengajuan role (transaksi DB) |

---

## Menjalankan Secara Lokal
```bash
# 1. Install dependensi
npm install

# 2. Siapkan environment variable
cp apps/api/.env.example apps/api/.env

# 3. Jalankan PostgreSQL 16 (otomatis menjalankan seluruh migrasi di volume baru)
npm run db:up

# (Jika volume database sudah ada sebelumnya, jalankan migrasi terbaru secara manual)
# docker compose exec -T postgres psql -U postgres -d ticketing_db < apps/api/src/db/migrations/003_role_upgrade_requests.sql

# 4. Seed akun dummy & event contoh (password: password123)
npm run seed --workspace=apps/api

# 5. Jalankan API & Web
npm run dev:api
npm run dev:web
```

### Menjalankan dengan Docker Compose (Full Stack)
```bash
docker compose --profile full up -d --build
```

### Menjalankan Tes Concurrency Anti-Overbooking
```bash
npm run test:api
```
