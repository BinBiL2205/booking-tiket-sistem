# Panduan Production & Deployment — EventTiket

Dokumen ini merangkum seluruh perjalanan **Pre-Production → Production** proyek **EventTiket** per lapisan arsitektur, lengkap dengan alasan teknis, variabel environment, alur update, dan checklist keamanan untuk live demo.

---

## 1. Gambaran Arsitektur Production

Aplikasi dipisahkan menjadi 3 layanan agar setiap lapisan fokus pada tugas terbaiknya (*separation of concerns*):

| Lapisan | Layanan | Fungsi |
|---|---|---|
| **Frontend (`apps/web`)** | **Vercel** | Menyajikan React + Vite + Tailwind CSS lewat CDN global |
| **Backend (`apps/api`)** | **Railway** | Menjalankan Node.js/Express 24/7 (Auth, RBAC, Transaksi, PDF, Payment Webhook) |
| **Database** | **Neon** | PostgreSQL 16 managed yang persisten dengan backup otomatis |

**Alur Request:**
`Browser (Vercel)` → `HTTPS + CORS` → `API (Railway)` → `SQL Pool` → `PostgreSQL (Neon)`

---

## 2. Tahap Pre-Production (Lokal)

Sebelum masuk ke cloud, pastikan hal-hal ini beres di laptop lokal:
1. **Typecheck & Build:**
   ```bash
   npm run typecheck
   npm run build
   ```
2. **Database Lokal (`docker-compose.yml`):**
   - `npm run db:up` menjalankan PostgreSQL 16 (port host `5433` → container `5432`).
   - Migration bernomor urut (`001_init_schema.sql`, `002_payment_fields.sql`) dijalankan.
   - Akun dummy & event contoh diisi via `npm run seed --workspace=apps/api` (**hanya untuk lokal**, bukan production).
3. **Pengujian Kritis:**
   - Concurrency test anti-overbooking: `npm run test:api` (`20` request bersamaan untuk `5` tiket → `5` berhasil, `15` ditolak `409`, sisa kuota `0`).
   - Verifikasi manual di Postman: Auth (`register`, `login`, `me`), RBAC (`403`), Signed URL PDF (`403` jika `sig` diubah), dan Midtrans Sandbox.
4. **Git & CI Hygiene:**
   - `.env` dan `storage/` masuk `.gitignore`.
   - GitHub Actions CI (`.github/workflows/ci.yml`) berstatus hijau pada branch `main`.

---

## 3. Tahap Deployment Production (Per Lapisan)

### A. Database — Neon (Paling Sederhana)
1. Buat project baru di https://neon.tech → salin **Connection String** (`postgresql://...`).
2. Jalankan file SQL migration di **Neon SQL Editor** secara berurutan:
   - `apps/api/src/db/migrations/001_init_schema.sql`
   - `apps/api/src/db/migrations/002_payment_fields.sql`
3. **Bootstrap akun Admin asli:**
   - Daftar lewat form `/register` di web (otomatis menjadi `attendee`).
   - Naikkan role menjadi `admin` lewat SQL Editor:
     ```sql
     UPDATE users SET role = 'admin' WHERE email = 'emailkamu@domain.com';
     ```
   - **Keluar** lalu **Masuk** lagi di web agar browser menerima token JWT baru dengan role `admin`.

### B. Backend API — Railway (Paling Banyak Konfigurasi)
1. Persiapan kode:
   - `apps/api/Dockerfile` (multi-stage build TypeScript → Node 20 Alpine).
   - `railway.json` di root repo (konfigurasi build & healthcheck `/health`).
   - `"start": "npm run start --workspace=apps/api"` di root `package.json`.
   - Middleware CORS di `apps/api/src/app.ts` mendukung banyak origin (dipisah koma).
2. Deploy manual via CLI:
   ```bash
   npm install -g @railway/cli
   railway login
   railway init
   railway up
   ```
   *(Saat kamu update kode backend, cukup jalankan `git push` + `railway up` — server Railway yang mem-build ulang, tidak perlu build Docker lokal setiap kali.)*
3. **Environment Variables di Railway (`Variables`):**

| Key | Contoh / Keterangan |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `4000` |
| `LOG_LEVEL` | `info` |
| `DATABASE_URL` | Connection string dari Neon |
| `JWT_SECRET` | String acak minimal 32 karakter (beda dari lokal) |
| `JWT_EXPIRES_IN` | `1d` |
| `PDF_SIGNING_SECRET` | String acak minimal 32 karakter (beda dari lokal) |
| `PDF_STORAGE_DIR` | `./storage/private-pdfs` |
| `CORS_ORIGIN` | `https://booking-tiket-sistem.vercel.app,https://booking-tiket-sistem-git-main-fn-b3.vercel.app` |
| `MIDTRANS_SERVER_KEY` | Server Key dari Midtrans Sandbox |
| `MIDTRANS_IS_PRODUCTION` | `false` |

4. Generate domain publik di Railway → cek `https://<url-railway>/health` harus mengembalikan `{"status":"ok","database":"connected"}`.

### C. Frontend Web — Vercel (Cepat & Praktis)
1. Hubungkan repo GitHub di https://vercel.com → **Add New Project**.
2. Atur **Framework Preset:** `Vite` dan **Root Directory:** `apps/web`.
3. Tambahkan Environment Variable:
   - `VITE_API_URL` = `https://<url-railway>` *(tanpa `/` di akhir)*
4. Klik **Deploy**, lalu pastikan URL Vercel (termasuk preview URL jika dipakai) terdaftar di `CORS_ORIGIN` Railway.

---

## 4. Checklist Keamanan & Live Demo
- [ ] `apps/api/.env` tidak ada di GitHub.
- [ ] `JWT_SECRET` & `PDF_SIGNING_SECRET` di Railway panjang, acak, dan berbeda dari `.env.example`.
- [ ] `password_hash`, token, dan `MIDTRANS_SERVER_KEY` ter-redaksi di Pino logger.
- [ ] Endpoint tanpa token mengembalikan `401 Unauthorized`.
- [ ] Organizer A tidak dapat mengakses/mengubah event Organizer B (`403 Forbidden`).
- [ ] Signed URL PDF yang dimodifikasi `sig`-nya mengembalikan `403 Forbidden`.
- [ ] `CORS_ORIGIN` hanya mengizinkan domain Vercel kamu (bukan `*`).
- [ ] `MIDTRANS_IS_PRODUCTION=false` selama masa demo/portofolio.
- [ ] GitHub Actions CI berstatus hijau di `main`.

---

## 5. Catatan Troubleshooting Umum
- **CORS blocked:** Pastikan domain tepat (tanpa `/` di akhir) sudah masuk di `CORS_ORIGIN` Railway, lalu redeploy.
- **Role tidak berubah setelah `UPDATE users SET role = 'admin'`:** Logout lalu login ulang agar token JWT diperbarui.
- **Password tidak cocok di production:** Pastikan `DATABASE_URL` Railway sama dengan database Neon tempat user didaftarkan.
- **Docker lokal vs Railway:** Docker lokal hanya untuk testing di laptop; `railway up` langsung mengirim kode ke server Railway untuk di-build di cloud.
