# Panduan Pengaturan & Ketentuan Go-Public OrgaNice

Dokumen ini berisi seluruh pengaturan, ketentuan keamanan, dan langkah konfigurasi yang perlu Anda atur sebelum membuka **OrgaNice** ke publik.

Seluruh mode demo, data sampel lokal (`localStorage`), switcher persona simulasi, dan halaman yang belum terhubung ke backend produksi telah **dihilangkan**. Aplikasi kini berjalan murni dalam **mode Live** berbasis server dan Supabase PostgreSQL + Row Level Security (RLS).

---

## 1. Fitur Publik yang Aktif & Stabil

Hanya fitur yang sudah terhubung penuh ke Supabase dan terlindungi RLS yang dipertahankan:

- **Beranda & Direktori Publik**: `/`, `/events` (List & Kalender Agenda interaktif + ekspor `.ics`), `/events/[id]` (registrasi, pas QR, & presensi daring), `/topics`, `/topics/[slug]`, `/archives` (Pengumuman & Arsip Dokumen terverifikasi), `/partners`, `/organizations`, `/org/[slug]`, `/journals/[id]`, `/feed`, `/posts/[id]`.
- **Autentikasi & Akun**: `/login`, `/register`, `/auth/callback`, `/account` (termasuk pembuatan organisasi baru dan pengaturan visibilitas publik/privat organisasi).
- **Profil & Koneksi**: `/profile`, `/profile/[id]`, `/settings` (kontrol privasi per field: `PUBLIC`, `CONNECTIONS_ONLY`, `PRIVATE`), `/connections` (permintaan koneksi dua arah & follow searah).
- **Manajemen Organisasi, Event & Notula**: `/dashboard/org`, `/org/[slug]/manage` (anggota, riwayat keanggotaan, persetujuan undangan partner, pengajuan verifikasi organisasi), `/events/new`, `/events/[id]/manage` (edit/batal event, undang partner/sponsor, pencatatan kehadiran manual + kode/QR presensi daring), `/events/[id]/journal` (jurnal retrospektif event + draf AI), `/notula` (Ringkasan Notula AI dengan Gemini + arsip), `/posts/[id]/edit`.
- **Admin Platform**: `/dashboard/admin` & `/identity/review` (persetujuan dokumen arsip, verifikasi organisasi, bukti identitas pribadi, serta pemberian peran Org Leader & Promoter ke pengguna lain).

### Fitur/Rute Demo yang Dihilangkan

Rute berikut masih berbasis state demo browser / stub dan telah dihapus sehingga mengembalikan `404`:
- `/admin`, `/verification`, `/dashboard/finance`, `/fundraising`, `/fundraising/[id]`, `/messages`, `/notifications`, `/search`, `/tags/[slug]`
- `/api/donate`, `/api/ai`
- Pencarian hashtag & topik di mode live diarahkan langsung ke `/feed?tag=...` dan pencarian event ke `/events?q=...`.

---

## 2. Pengaturan Variabel Server di `.env`

Seluruh API key dan konfigurasi inti disimpan di file **`.env`** pada root proyek (file ini sudah terdaftar di `.gitignore` agar **tidak pernah** ter-commit ke Git). Semua variabel diproses di sisi **server** (tanpa prefix `NEXT_PUBLIC_`), sehingga URL backend maupun kunci rahasia tidak ikut terbawa ke bundle JavaScript browser.

Buka file `.env` dan isi sesuai environment Anda:

| Variabel | Wajib | Contoh Nilai | Keterangan |
| --- | :---: | --- | --- |
| `APP_URL` | **Ya** | `https://organice.domainanda.com` | Origin publik aplikasi (tanpa trailing slash `/`). **Wajib HTTPS** di produksi. Digunakan untuk validasi origin CSRF pada seluruh API mutasi, OAuth, dan link konfirmasi email. |
| `SITE_URL` | **Ya** | `https://organice.domainanda.com` | Origin kanonik untuk `sitemap.xml`, `robots.txt`, dan metadata OpenGraph/JSON-LD. |
| `SUPABASE_URL` | **Ya** | `https://xxxx.supabase.co` | URL proyek Supabase Anda. Di produksi **wajib `https://`** (HTTP hanya diizinkan untuk `localhost` / `127.0.0.1`). |
| `SUPABASE_ANON_KEY` | **Ya** | `eyJ...` atau `sb_publishable_...` | Public/Anon key dari Supabase Project Settings → API. Sistem otomatis menolak jika Anda tidak sengaja memasukkan `service_role` atau `sb_secret_` ke variabel ini. |
| `SUPABASE_SERVICE_ROLE_KEY` | Opsional | `eyJ...` atau `sb_secret_...` | Kunci admin server-only. **JANGAN PERNAH** dipakai di client atau ditaruh di `SUPABASE_ANON_KEY`. Saat ini disiapkan di server (`src/lib/server/env.ts`) jika nanti dibutuhkan untuk job/admin server-side. |
| `GOOGLE_AUTH_ENABLED` | Opsional | `false` / `true` | Set `"true"` **hanya setelah** provider Google OAuth dan redirect callback dikonfigurasi di Supabase Dashboard. |
| `GEMINI_API_KEY` | Opsional | *(API key Google AI Studio)* | Disimpan khusus server-side di `.env` / Vercel untuk fitur Ringkasan Notula AI (`/api/notula/draft` & `/api/events/[id]/journal/recap`). |
| `PAYMENT_GATEWAY_SERVER_KEY` | Opsional | *(kosongkan jika tidak dipakai)* | Disimpan khusus server-side di `.env` untuk integrasi payment gateway masa depan. |
| `WEBHOOK_SECRET_KEY` | Opsional | *(kosongkan jika tidak dipakai)* | Disimpan khusus server-side di `.env` untuk verifikasi signature webhook di masa depan. |

> **Catatan `.env.local`**: Jangan mengisi nilai kosong (`SUPABASE_URL=""`) di `.env.local` jika Anda menggunakan `.env`, karena Next.js memprioritaskan `.env.local` di atas `.env`. Biarkan `.env.local` bersih atau gunakan hanya salah satunya.

---

## 3. Pengaturan Supabase (Wajib Sebelum Publik)

### A. Jalankan Seluruh Migrasi SQL
Pastikan database Supabase PostgreSQL Anda sudah menjalankan seluruh 21 file migrasi di `supabase/migrations/` secara berurutan (dari `20261023_000001_initial_schema.sql` hingga `20261229_000021_agenda_checkin_archives_notula_admin.sql`), lalu jalankan `supabase/setup_untukgame191702_admin.sql` di SQL Editor Supabase untuk menetapkan akun `untukgame191702@gmail.com` sebagai Website Admin (`PLATFORM_ADMIN`), Org Leader (`ORG_OWNER`), dan Promoter.
- Anda dapat menjalankannya melalui Supabase CLI (`supabase db push`) atau menyalinnya secara berurutan di SQL Editor Supabase.
- Jangan jalankan data dummy (`supabase/seed/seed.sql`) di database produksi publik.

### B. Konfigurasi Authentication & Redirect URLs
Di **Supabase Dashboard → Authentication → URL Configuration**:
1. **Site URL**: isi sesuai `APP_URL`, misalnya `https://organice.domainanda.com`.
2. **Redirect URLs**: tambahkan:
   - `https://organice.domainanda.com/auth/callback`
   - (Untuk lokal development jika perlu: `http://localhost:3000/auth/callback`)

### C. Email Confirmation & Custom SMTP
Di **Supabase Dashboard → Authentication → Providers → Email**:
- Aktifkan **Confirm email** agar akun baru wajib verifikasi email sebelum aktif.
- Di produksi publik, sambungkan **Custom SMTP** (misalnya Resend, Postmark, SES) di **Project Settings → Authentication → SMTP Settings**, karena email bawaan Supabase memiliki limit rate sangat ketat (~2–4 email/jam).

### D. Google OAuth (Jika Diaktifkan)
1. Buat OAuth Client ID di Google Cloud Console dengan Authorized Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Masukkan Client ID & Client Secret di **Supabase Dashboard → Authentication → Providers → Google**.
3. Ubah `GOOGLE_AUTH_ENABLED="true"` di `.env`.

### E. Penetapan Role `PLATFORM_ADMIN` (Jika Diperlukan)
Pendaftaran publik selalu membuat user dengan role `GENERAL_USER` dan tidak menerima role dari input client. Untuk menetapkan admin platform secara aman, jalankan query langsung dari SQL Editor Supabase (sebagai `postgres`):
```sql
UPDATE public.profiles
SET role = 'PLATFORM_ADMIN'
WHERE email = 'admin@domainanda.com';
```

---

## 4. Ketentuan & Pengetatan Keamanan Produksi

Langkah keamanan berikut sudah diterapkan di kode dan perlu Anda perhatikan saat deployment:

1. **Wajib HTTPS di Domain Publik**:
   - `getPublicSupabaseConfig()` dan `getAppOrigin()` di `src/lib/auth/config.ts` **menolak** URL `http://` selain `localhost`/`127.0.0.1`/`[::1]`, dan menolak URL yang mengandung kredensial (`user:pass@`), query string, atau path tambahan.
   - `next.config.js` mengirim header `Strict-Transport-Security` (`HSTS`) saat `NODE_ENV=production`. Pastikan reverse proxy / hosting Anda melayani SSL/TLS valid.
2. **Proteksi CSRF & Validasi Origin**:
   - Semua route handler mutasi (`/api/*` via `authorizedMutation` di `src/lib/server/mutations.ts`) memeriksa header `Origin` harus sama persis dengan `APP_URL` dan menolak permintaan dengan `Sec-Fetch-Site: cross-site`.
   - Jika domain berubah (misal dari `www.` ke non-`www`), pastikan `APP_URL` di `.env` dan redirect domain di hosting Anda konsisten agar user tidak terkena `403 ORIGIN_DENIED`.
   - Callback autentikasi (`/auth/callback`) memprioritaskan `APP_URL` sebagai basis redirect dan memvalidasi parameter `next` melalui `safeReturnPath()` untuk mencegah Open Redirect.
3. **Security Headers & Content Security Policy (CSP)**:
   - `next.config.js` dan `src/proxy.ts` menerapkan:
     - `Content-Security-Policy` (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, serta menonaktifkan `'unsafe-eval'` di produksi)
     - `X-Frame-Options: DENY`
     - `X-Content-Type-Options: nosniff`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - `Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()`
     - `Cache-Control: private, no-store` pada rute terproteksi dan respons autentikasi
     - `poweredByHeader: false`
   - **Catatan Gambar Eksternal**: Komponen `MediaImage.tsx` menyaring URL agar hanya menerima path lokal `/images/...` atau URL `http:`/`https:` yang valid tanpa kredensial, serta menambahkan `referrerPolicy="no-referrer"`.
4. **Rate Limiting (Aplikasi + Infrastruktur)**:
   - Rate limiter aplikasi (`src/lib/server/rate-limit.ts`) sudah aktif untuk membatasi percobaan login/registrasi (`auth/actions.ts`) dan endpoint mutasi API (`authorizedMutation`).
   - **Penting untuk Skala Publik / Serverless**: Karena limiter di memori Node.js bersifat per-instance, di lingkungan produksi publik (Vercel, Cloud Run, multi-container, atau di balik Cloudflare/Nginx) Anda **wajib** mengaktifkan rate limiting & WAF di edge/reverse proxy (misalnya Cloudflare WAF / Vercel Firewall / Nginx `limit_req`) dan memastikan header `x-forwarded-for` berasal hanya dari proxy tepercaya.
5. **Integritas Database (RLS & Projection)**:
   - Seluruh akses tabel sensitif (`profiles`, `organizations`, `org_memberships`, `events`, `event_registrations`, `promoter_invitations`, `posts`, `event_journals`, `user_connections`) dikunci oleh Supabase RLS dan fungsi `SECURITY DEFINER` yang memvalidasi `auth.uid()`.
   - Perubahan profil, organisasi, event, dan keanggotaan menggunakan optimistic concurrency (`revision`) untuk mencegah race condition.

---

## 5. Verifikasi & Menjalankan di Produksi

Sebelum menjalankan server publik, jalankan pemeriksaan lengkap:

```bash
npm run check
```

Perintah tersebut menjalankan `typecheck`, `lint`, unit/RLS tests (`node --test tests/unit/*.test.mjs`), dan production `next build`.

Untuk menjalankan server produksi:

```bash
npm run build
npm run start
```

Pastikan variabel di `.env` sudah diisi dengan benar sebelum menjalankan `npm run build` dan `npm run start`.
