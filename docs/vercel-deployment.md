# Panduan Uji Fungsi & Deployment ke Vercel (OrgaNice)

Dokumen ini merangkum konfigurasi siap-produksi untuk merilis OrgaNice di **Vercel** dan menyinkronkan database **Supabase**.

## 1. Prasyarat Database Supabase

1. Pastikan seluruh 21 file migrasi di `supabase/migrations/` (`20261023_000001` hingga `20261229_000021_agenda_checkin_archives_notula_admin.sql`) telah dijalankan berurutan pada Supabase SQL Editor atau melalui `supabase db push`.
2. Jalankan skrip [supabase/setup_untukgame191702_admin.sql](file:///c:/Users/LENOVO/Downloads/Organice/supabase/setup_untukgame191702_admin.sql) di **Supabase Dashboard -> SQL Editor** untuk memastikan akun `untukgame191702@gmail.com` berstatus `PLATFORM_ADMIN`, `is_promoter = true`, serta memiliki peran `ORG_OWNER` (Org Leader) aktif.
3. Di **Supabase Dashboard -> Authentication -> URL Configuration**:
   - **Site URL**: `https://<domain-vercel-anda>.vercel.app` (atau domain kustom Anda).
   - **Redirect URLs**: tambahkan `https://<domain-vercel-anda>.vercel.app/auth/callback`.

## 2. Environment Variables di Vercel

Atur variabel berikut pada **Vercel Project Settings -> Environment Variables** (semua server-side tanpa prefix `NEXT_PUBLIC_`):

| Variabel | Wajib | Nilai Produksi |
| :--- | :---: | :--- |
| `APP_URL` | Ya | `https://<domain-vercel-anda>.vercel.app` |
| `SITE_URL` | Ya | `https://<domain-vercel-anda>.vercel.app` |
| `SUPABASE_URL` | Ya | URL project Supabase (`https://...supabase.co`) |
| `SUPABASE_ANON_KEY` | Ya | Publishable / Anon key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Disarankan | Secret / Service role key Supabase |
| `GOOGLE_AUTH_ENABLED` | Opsional | `"true"` jika Google OAuth sudah diaktifkan di Supabase |
| `GEMINI_API_KEY` | Opsional | Google AI Studio API Key untuk fitur Ringkasan Notula AI (`/notula` dan `/events/[id]/journal`) |

## 3. Konfigurasi Build Vercel (`vercel.json`)

File `vercel.json` sudah dikonfigurasi di root proyek:
- `framework`: `nextjs`
- `installCommand`: `corepack enable && pnpm install --frozen-lockfile`
- `buildCommand`: `pnpm run build`
- `regions`: `["sin1"]` (Singapore, terdekat dengan zona WIB / Supabase `ap-southeast-1`)

## 4. Langkah Rilis ke Vercel

1. Commit dan push seluruh perubahan branch ke repository GitHub (`Arv190710/OrgaNice-`).
2. Impor repository di Vercel Dashboard (atau jalankan `npx vercel --prod` setelah login Vercel CLI).
3. Verifikasi build log serta jalankan smoke test halaman berikut setelah rilis:
   - `/` (Landing page) & `/sitemap.xml`
   - `/login` & `/register`
   - `/events` (uji switch List View <-> Calendar View & `.ics` download)
   - `/events/[id]/manage` (uji QR / 6-char check-in code & pencarian peserta)
   - `/archives` (uji upload dokumen & alur approval)
   - `/notula` (uji Ringkasan Notula AI dengan `GEMINI_API_KEY`)
   - `/dashboard/admin` (login sebagai `untukgame191702@gmail.com` untuk approval dokumen & pemberian peran Org Leader / Promoter)
