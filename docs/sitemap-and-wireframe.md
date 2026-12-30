# Sitemap dan Wireframe Halaman Awal OrgaNice

Dokumen ini mendefinisikan struktur rute (sitemap) serta rancangan kerangka halaman awal (wireframe) OrgaNice sesuai `src/app/sitemap.ts`, `src/app/page.tsx`, dan `src/components/layout/LiveShell.tsx`.

## 1. Sitemap Aplikasi

```mermaid
flowchart TD
    Root["/ (Landing & Hook Page)"] --> Login["/login"]
    Root --> Register["/register"]
    Root --> Events["/events (List + Kalender Agenda)"]
    Root --> Topics["/topics & /topics/[slug]"]
    Root --> Orgs["/organizations & /org/[slug]"]
    Root --> Archives["/archives (Pengumuman & Arsip Dokumen)"]

    Login --> Feed["/feed (Dashboard Utama & Discovery)"]
    Feed --> EventDetail["/events/[id] (Detail & Presensi Daring)"]
    EventDetail --> EventManage["/events/[id]/manage (Kelola, QR Check-In, Partner)"]
    EventManage --> EventJournal["/events/[id]/journal (Jurnal & AI Recap)"]
    Feed --> Account["/account & /settings"]
    Feed --> Profile["/profile & /profile/[id]"]
    Feed --> Connections["/connections"]
    Feed --> Partners["/partners (Promoter Workspace)"]
    Feed --> OrgWorkspace["/dashboard/org & /org/[slug]/manage"]
    Feed --> Notula["/notula (Ringkasan Notula AI)"]
    Feed --> IdentityVerif["/identity/verification"]

    IdentityVerif --> AdminConsole["/dashboard/admin (Website Admin Console)"]
    AdminConsole --> IdentityReview["/identity/review"]
```

## 2. Wireframe Halaman Awal (`/`)

Target: mengarahkan pengunjung publik memahami nilai platform dalam satu layar tanpa teks berlebihan atau statistik palsu, dengan fokus pada aksi masuk/daftar dan alur kolaborasi kampus.

```text
+-----------------------------------------------------------------------+
| [OrgaNice Logo]                  [Topics] [How it works]  [Sign in] [Join] |
+-----------------------------------------------------------------------+
|                                                                       |
|  LEFT (5 cols)                       RIGHT (7 cols)                   |
|  Find your people and make           +-----------------------------+  |
|  community projects happen.          |                             |  |
|                                      |   8-Bit Campus Plaza Scene  |  |
|  Discover student clubs, open        |   (/images/landing/         |  |
|  competitions, and local teams.      |    hero-campus.jpg)         |  |
|                                      +-----------------------------+  |
|  [Sign in to OrgaNice] [Create an account]                            |
+-----------------------------------------------------------------------+
| SECTION 2: Community Topic Showcase (6 domain tiles)                  |
|  [Academic] [Arts & Creativity] [Technology] [Sports] [Social] [Campus] |
+-----------------------------------------------------------------------+
| SECTION 3: Connected 3-Part Mindmap (Emerald #043927 surface)         |
|  (Students/Volunteers) ---> (Organizers) ---> (Promoters/Partners)    |
+-----------------------------------------------------------------------+
| CLOSING CTA + Panorama Footer: [Create a free account]                |
+-----------------------------------------------------------------------+
```

## 3. Wireframe Dashboard & Fitur Inti (Terautentikasi)

### A. Shell Navigasi (`LiveShell`)

```text
+------------------+----------------------------------------------------+
| SIDEBAR (w-64)   | STICKY HEADER: [Search events / #topics] [Publish] |
| [OrgaNice]       +----------------------------------------------------+
| [User Card]      |                                                    |
| - Home (/feed)   |   MAIN CONTENT AREA (#F9FAF8 canvas, max-w-6xl)    |
| - Explore        |                                                    |
| - Events         |   - /events: List View <-> Kalender Agenda (Month/ |
| - Organizations  |     Week Grid + Selected Day Panel + .ics Export)  |
| - Archives       |   - /events/[id]: Info + QR Pass + Self Check-In   |
| - Saved          |   - /archives: Pengumuman <-> Arsip Dokumen        |
| - My Activity    |   - /notula: Raw Notes -> Gemini AI Summary/Tasks  |
| - Profile        |   - /dashboard/admin: Role Console + Doc Approvals |
| - Connections    |                                                    |
| ---------------- |                                                    |
| - Promoters      |                                                    |
| - Org Workspace  |                                                    |
| - Notula AI      |                                                    |
| - Verification   |                                                    |
| - Admin Console* | (* hanya terlihat untuk PLATFORM_ADMIN)            |
+------------------+----------------------------------------------------+
```

### B. Wireframe Kalender Agenda (`/events`)

```text
+-----------------------------------------------------------------------+
| Greeting + Trending Events Cards (InformationFirstEventCard)          |
+-----------------------------------------------------------------------+
| Filter Bar: [Search] [Category] [Online/In-Person] [Fee] [Dates]      |
+-----------------------------------------------------------------------+
| [ List view ] [ Calendar view ]                                       |
+---------------------------------------------+-------------------------+
| MONTH / WEEK GRID (8 cols)                  | SELECTED AGENDA (4 cols)|
| <  [Today]  >   December 2026               | Date: Tue, Dec 29 2026  |
| Mon Tue Wed Thu Fri Sat Sun                 | - Event Card            |
|  ...  ...  [29: 2 events]                   |   Time · Location       |
|                                             |   [View details] [.ics] |
+---------------------------------------------+-------------------------+
```
