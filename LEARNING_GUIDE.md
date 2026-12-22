# Panduan Konsep Utama — EventTiket

Dokumen ini merangkum konsep-konsep arsitektur dan engineering terpenting yang diterapkan di **EventTiket** agar mudah dipelajari di luar environment production.

---

## 1. Anti-Overbooking (Concurrency Control di PostgreSQL)

**Masalah:** Jika 20 orang menekan tombol "Beli" secara bersamaan untuk 5 tiket tersisa, pengecekan kuota biasa (`SELECT` lalu `UPDATE` di aplikasi) akan terkena *race condition* sehingga tiket terjual lebih dari kuota.

**Solusi di EventTiket (`apps/api/src/modules/bookings/`):**
1. **Explicit Transaction (`BEGIN / COMMIT / ROLLBACK`)**: Membungkus proses pengurangan kuota dan pembuatan booking dalam satu transaksi atomik.
2. **Pessimistic Row Locking (`SELECT ... FOR UPDATE OF tt`)**: Mengunci baris `ticket_types` yang sedang dibeli. Transaksi lain yang mengincar baris yang sama harus menunggu hingga transaksi pertama selesai (`COMMIT` atau `ROLLBACK`).
3. **Database Constraint (`CHECK`)**:
   ```sql
   CHECK (available_quota >= 0 AND available_quota <= total_quota)
   ```
   Sebagai pengaman terakhir di level database agar kuota tidak pernah minus.

---

## 2. RBAC & Ownership Check (Otorisasi Berlapis)

**Masalah:** Memastikan pengguna tidak hanya terautentikasi (punya JWT valid), tetapi juga berhak mengakses resource tertentu.

**Solusi di EventTiket (`apps/api/src/middlewares/rbac.ts`):**
- **Authentication (`auth.ts`)**: Memverifikasi JWT `Bearer <token>` dan menempelkan `req.user` (`sub`, `email`, `role`).
- **Role-Based Access Control (`requireRole`)**: Membatasi endpoint berdasarkan peran (`admin`, `organizer`, `attendee`).
- **Ownership Check**: Di layer service, `organizer` hanya boleh mengubah event atau melihat peserta jika `event.organizer_id === req.user.sub`. Jika berbeda, server mengembalikan `403 Forbidden`. `admin` memiliki akses lintas akun.

---

## 3. Proteksi File PDF (Private Storage + Signed URL)

**Masalah:** Jika e-tiket PDF disimpan di folder `public/`, siapa saja yang menebak URL-nya bisa mengunduh tiket orang lain.

**Solusi di EventTiket:**
1. **Private Directory**: File PDF disimpan di `./storage/private-pdfs` yang tidak disajikan langsung oleh static file server.
2. **Signed URL (HMAC-SHA256 + `exp`)**:
   - Saat user meminta unduh tiket, backend membuat URL sementara berisi `bookingId`, `exp` (waktu kedaluwarsa), dan `sig = HMAC_SHA256(data, PDF_SIGNING_SECRET)`.
   - Saat endpoint download dipanggil, signature diverifikasi dengan `crypto.timingSafeEqual` (mencegah *timing attack*) dan `exp` dicek agar link yang kedaluwarsa otomatis ditolak (`403`).
3. **Auto-Regenerate**: Jika file fisik PDF hilang (misalnya karena container restart di PaaS), sistem otomatis men-generate ulang PDF dari data booking di database.

---

## 4. Payment Gateway & Webhook Idempotency (Midtrans Snap)

**Masalah:**
1. Server-to-server webhook tidak membawa JWT user.
2. Midtrans bisa mengirim webhook yang sama lebih dari sekali (*retry*).
3. Midtrans menolak transaksi bernominal `Rp 0`.

**Solusi di EventTiket (`apps/api/src/modules/payments/`):**
1. **Signature Verification (SHA-512)**:
   ```text
   SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)
   ```
   *Penting:* `gross_amount` harus memakai string asli dari Midtrans (mis. `"150000.00"`), bukan `Number`, agar hash cocok.
2. **Idempotency (`payment_events`)**: Setiap webhook yang masuk dicatat dengan `idempotency_key` unik sehingga notifikasi duplikat tidak memproses ulang status booking.
3. **Bypass Tiket Gratis (`Rp 0`)**: Jika `total_price_idr <= 0`, backend langsung mengonfirmasi booking tanpa memanggil Midtrans Snap.

---

## 5. Arsitektur Frontend Modular (`apps/web/src/`)

**Tujuan:** Menghindari *monolith component* (`App.tsx` ribuan baris) dan *prop drilling* agar mudah di-debug dan dikembangkan.

- **`context/AppContext.tsx`**: Menyimpan state global (`token`, `user`, `view`, `toast`, `error`, `logout`) dan route guard.
- **`pages/`**: Masing-masing halaman berdiri sendiri (`EventsPage`, `EventCheckoutPage`, `MyTicketsPage`, `DashboardPage`, `AuthPage`).
- **`components/ui/`**: Komponen UI reusable (`Button`, `Card`) untuk konsistensi design system.
- **`utils/formatters.ts`**: Fungsi murni untuk format Rupiah, tanggal, dan badge status.
