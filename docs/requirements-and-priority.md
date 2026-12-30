# Analisis Kebutuhan & Daftar Fitur Prioritas (OrgaNice)

Dokumen ini merangkum analisis kebutuhan pengguna serta daftar fitur prioritas OrgaNice beserta implementasi dan status verifikasi aktual di repositori.

## 1. Tujuan Sistem & Pemangku Kepentingan

OrgaNice menghubungkan **General User (Peserta / Relawan / Anggota)**, **Organization Leader (`ORG_OWNER`, `ORG_ADMIN`, `EVENT_MANAGER`)**, **Promoter & Partner**, serta **Website Admin (`PLATFORM_ADMIN`)** dalam satu platform terpadu berbasis Next.js App Router + Supabase PostgreSQL dengan Row Level Security (RLS).

## 2. Daftar Fitur Prioritas

| Prioritas | Pekerjaan | Keterangan | Implementasi Utama | Status |
| :--- | :--- | :--- | :--- | :--- |
| P0 | **Analisis kebutuhan** | Daftar fitur prioritas | `docs/requirements-and-priority.md`, `docs/feature-map.md`, `docs/revamp-plan.md` | **Done** |
| P0 | **Sitemap dan wireframe** | Rancangan halaman awal | `src/app/sitemap.ts`, `src/app/page.tsx`, `docs/sitemap-and-wireframe.md`, `DESIGN.md` | **Done** |
| P0 | **Masuk dan Daftar** | Otentikasi dan peran pengguna | `/login`, `/register`, `/auth/callback`, `/account`, `/dashboard/admin`, `src/app/auth/actions.ts`, `src/proxy.ts` | **Done** |
| P1 | **Kalender Agenda** | Jadwal dan detail kegiatan | `/events` (`EventsViewToggle`, `EventAgendaCalendar` Month & Week view), `/events/[id]`, `/api/events/[id]/calendar` (`.ics`) | **Done** |
| P1 | **Presensi Daring** | Verifikasi kehadiran | `/events/[id]/manage` (`AttendanceList`: 6-char & QR code generator + reference lookup + manual confirmation), `/events/[id]` (`EventRegistration` QR pass + self check-in) | **Done** |
| P1 | **Pengumuman dan Arsip** | Informasi dan dokumen | `/archives` (`ArchivesWorkspace`), `/feed` (`ANNOUNCEMENT` posts), `/api/archives` (PDF/DOCX/TXT/MD/image upload, download, approval workflow) | **Done** |
| P2 | **Ringkasan Notula** | Draf notula dengan AI | `/notula` (`NotulaWorkspace`), `/api/notula/draft` (Gemini 2.5 Flash + structured fallback), `/api/notula`, `/events/[id]/journal` (`JournalEditor` AI recap) | **Done (menunggu `GEMINI_API_KEY` live)** |
| P0 | **Pengujian dan deployment** | Uji fungsi, rilis di Vercel | `npm run check`, `tests/unit/*.test.mjs`, `tests/auth-browser/*.spec.ts`, `vercel.json`, `docs/vercel-deployment.md` | **Ready for Vercel deploy** |

## 3. Kebutuhan Fungsional & Keamanan Inti

1. **Otentikasi & Kontrol Akses (RBAC + RLS)**:
   - Pendaftaran publik selalu membuat `GENERAL_USER`.
   - `PLATFORM_ADMIN` mengakses `/dashboard/admin` dan `/identity/review` untuk menyetujui verifikasi organisasi, dokumen arsip, bukti identitas pribadi, serta memberikan peran **Org Leader (`ORG_OWNER`)** dan **Promoter (`is_promoter`)** ke pengguna lain.
2. **Kalender & Penjadwalan**:
   - Mendukung tampilan daftar (default) dan kalender interaktif (grid bulanan dan agenda mingguan) dalam zona waktu WIB (`Asia/Jakarta`), lengkap dengan ekspor `.ics`.
3. **Presensi Daring**:
   - Penyelenggara dapat membuat/memutar kode presensi 6 karakter dan QR code di `/events/[id]/manage`, mencari peserta berdasarkan nama atau UUID registrasi, atau mengonfirmasi kehadiran secara manual setelah acara dimulai.
   - Peserta terdaftar melihat pas QR masing-masing dan dapat memasukkan kode presensi secara mandiri pada halaman detail acara.
4. **Pengumuman & Arsip Dokumen**:
   - Pengumuman (`ANNOUNCEMENT`) tampil di `/feed` dan `/archives`.
   - Dokumen arsip tervalidasi magic-byte (maksimal 3 MB) disimpan dengan status persetujuan (`PENDING`, `APPROVED`, `REJECTED`).
5. **Ringkasan Notula AI**:
   - Menggunakan endpoint server-only `/api/notula/draft` dan `/api/events/[id]/journal/recap` dengan `GEMINI_API_KEY` (Google Gemini 2.5 Flash). Ketika `GEMINI_API_KEY` masih placeholder, server menolak klaim AI (`503 AI_NOT_CONFIGURED`) dan UI menyediakan penyusun templat terstruktur secara eksplisit.
