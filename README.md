<div align="center">
  <img src="public/images/landing/organice-logo.png" alt="OrgaNice Logo" width="84" />
  <h1>OrgaNice</h1>
  <p>
    <strong>Platform Terpadu Manajemen Organisasi, Komunitas, dan Penyelenggaraan Acara Kampus</strong>
  </p>
  <p>
    Menghubungkan mahasiswa, pengurus organisasi, promotor, dan mitra kerja sama dalam satu ekosistem digital yang kolaboratif, terstruktur, dan terverifikasi.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-App_Router-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/TypeScript-5.0+-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-Styling-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Supabase-Backend_&_RLS-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  </p>
</div>

---

## 🌟 Mengapa OrgaNice?

Mengelola organisasi dan acara sering kali tersebar di berbagai alat yang terpisah—mulai dari pendataan anggota, perizinan kolaborasi, pendaftaran peserta, hingga notulensi rapat. **OrgaNice** menyatukan seluruh alur kerja tersebut ke dalam satu ruang kerja terpusat dengan sistem kontrol akses berbasis peran (*RBAC*) dan verifikasi identitas yang kredibel.

---

## ✨ Fitur Utama

| Modul | Rute Utama | Deskripsi Fitur |
| :--- | :--- | :--- |
| **Organisasi & Workspace** | `/org`, `/dashboard/org` | Profil publik organisasi, manajemen anggota (*roster*), pengaturan hak akses (*permissions*), pengajuan kolaborasi antar-organisasi, serta sistem verifikasi resmi. |
| **Acara & Tiket QR** | `/events`, `/journals` | Publikasi acara, kalender agenda, registrasi peserta, *check-in* kehadiran berbasis kode QR unik, ulasan peserta, hingga dokumentasi rekap jurnal acara. |
| **Komunitas & Jejaring** | `/feed`, `/connections`, `/topics` | Lini masa diskusi dengan sistem peringkat *Hype*, fitur *follow* dan koneksi berbasis persetujuan (*consent*), serta eksplorasi berbasis topik & minat. |
| **Kemitraan & Promotor** | `/partners` | Ruang kerja khusus promotor untuk mengelola undangan mitra (*partner invitations*), sponsor, dan kepanitiaan bersama. |
| **Notula & Arsip Digital** | `/notula`, `/archives` | Editor notulensi rapat organisasi lengkap dengan penyimpanan draf, serta repositori arsip dokumen terpusat dengan alur persetujuan dan pengunduhan. |
| **Verifikasi & Admin** | `/identity`, `/dashboard/admin` | Pengajuan verifikasi identitas personal untuk lencana terverifikasi, serta konsol admin untuk moderasi, manajemen peran, dan penggabungan topik (*tag merge*). |

---

## 🛠️ Tech Stack

* **Frontend & Fullstack Framework:** [Next.js](https://nextjs.org/) (App Router) & [React](https://react.dev/) dengan **TypeScript**
* **Styling & UI:** [Tailwind CSS](https://tailwindcss.com/) dengan komponen modular kustom
* **Database, Auth & Storage:** [Supabase](https://supabase.com/) (PostgreSQL, Authentication, Storage, dan kebijakan keamanan *Row Level Security* / RLS)
* **Package Manager:** [pnpm](https://pnpm.io/)
* **Quality Assurance & Testing:** [Playwright](https://playwright.dev/) (E2E Browser Testing) & Node.js Test Runner (Unit & RLS Security Testing)

---

## 📂 Struktur Proyek

```text
OrgaNice/
├── public/                 # Aset statis (ikon kategori, ilustrasi UI, & aset landing page)
├── scripts/                # Skrip utilitas (sinkronisasi skema, analisis dampak, pengujian auth)
├── src/
│   ├── app/                # Halaman & REST API Routes (Next.js App Router)
│   │   ├── api/            # Endpoint backend (events, organizations, notula, archives, dll.)
│   │   ├── dashboard/      # Dashboard khusus Admin Platform & Pengurus Organisasi
│   │   ├── events/         # Eksplorasi, pembuatan, pengelolaan, & jurnal acara
│   │   ├── feed/           # Lini masa komunitas & discovery
│   │   ├── notula/         # Workspace penyusunan notulensi rapat
│   │   ├── archives/       # Workspace penyimpanan & persetujuan arsip
│   │   └── ...             # Modul profil, koneksi, topik, kemitraan, & verifikasi
│   ├── components/         # Komponen antarmuka modular yang dikelompokkan per domain
│   ├── lib/                # Logika bisnis, helper server/client, validasi, & konfigurasi Supabase
│   └── supabase/           # Snapshot skema database utama (schema.sql)
├── supabase/
│   ├── migrations/         # Riwayat migrasi skema database bertahap (000001 – 000021)
│   ├── operations/         # Skrip optimasi indeks performa database
│   ├── seed/               # Data awal (seed.sql)
│   └── tests/              # Pengujian integritas skema SQL
└── tests/
    ├── auth-browser/       # Skenario pengujian End-to-End berbasis browser (Playwright)
    ├── fixtures/           # Mock service & konfigurasi environment pengujian
    └── unit/               # Pengujian unit & validasi kebijakan Row Level Security (RLS)
```

---

## 🚀 Panduan Menjalankan Proyek

### Prasyarat
Pastikan perangkat kamu sudah terinstal:
* **Node.js** versi `18.17` atau lebih baru
* **pnpm** (`npm install -g pnpm`)
* Proyek aktif di [**Supabase**](https://supabase.com/)

### Langkah Instalasi

1. **Clone repositori**
   ```bash
   git clone https://github.com/username-kamu/OrgaNice.git
   cd OrgaNice
   ```

2. **Instal seluruh dependensi**
   ```bash
   pnpm install
   ```

3. **Konfigurasi Environment Variables**
   Salin templat `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Buka `.env.local` dan sesuaikan kredensial proyek Supabase milikmu (Project URL, Anon Key, dan Service Role Key).

4. **Inisialisasi Database Supabase**
   Terapkan skema database melalui **SQL Editor** di dashboard Supabase atau Supabase CLI dengan menjalankan file migrasi di `supabase/migrations/` secara berurutan (atau langsung menggunakan `src/supabase/schema.sql`).

5. **Jalankan Server Pengembangan**
   ```bash
   pnpm dev
   ```
   Akses aplikasi melalui browser di **`http://localhost:3000`**.

---

## 🧪 Pengujian (Testing)

OrgaNice dilengkapi rangkaian pengujian komprehensif untuk memvalidasi logika aplikasi, keamanan *Row Level Security* (RLS), dan alur pengguna:

```bash
# Menjalankan seluruh unit test & pengujian kebijakan RLS
pnpm test

# Menjalankan pengujian End-to-End (E2E) berbasis browser
pnpm exec playwright test
```

---

## 📄 Lisensi

Hak Cipta © 2026 **OrgaNice**. Seluruh hak cipta dilindungi undang-undang.