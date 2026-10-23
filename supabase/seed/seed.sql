-- Organice Seed Data for Development and Testing
-- Inserts sample organizations, profiles, events, and fundraising campaigns

-- 1. Profiles
INSERT INTO public.profiles (id, email, full_name, handle, avatar_url, bio, role, institution_affiliation)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'admin@organice.org', 'Arya Pratama', '@arya_organice', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150', 'Platform Administrator & Tech Lead', 'PLATFORM_ADMIN', 'Universitas Indonesia'),
    ('22222222-2222-2222-2222-222222222222', 'dekanat@ui.ac.id', 'Prof. Dr. Ir. Budi Santoso', '@dekanat_kemahasiswaan', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150', 'Direktur Kemahasiswaan & Hubungan Alumni UI', 'INSTITUTION_ADMIN', 'Universitas Indonesia'),
    ('33333333-3333-3333-3333-333333333333', 'ketua@bem-ui.org', 'Fajar Ramadhan', '@fajar_bem', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150', 'Ketua BEM UI 2026/2027', 'ORG_OWNER', 'Universitas Indonesia'),
    ('44444444-4444-4444-4444-444444444444', 'bendahara@bem-ui.org', 'Siti Rahmawati', '@siti_bendahara', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150', 'Bendahara Umum BEM UI', 'TREASURER', 'Universitas Indonesia')
ON CONFLICT (id) DO NOTHING;

-- 2. Organizations
INSERT INTO public.organizations (id, name, slug, logo_url, cover_url, category, verified_status, verified_at, mission, vision, description, institution_affiliation, website_url)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Badan Eksekutif Mahasiswa UI', 'bem-ui', 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=150', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200', 'BEM / DPM', 'VERIFIED', NOW(), 'Mewadahi aspirasi mahasiswa secara progresif dan transparan', 'Pionir pergerakan kemahasiswaan digital dan akuntabel', 'Lembaga eksekutif mahasiswa tertinggi di tingkat Universitas Indonesia', 'Universitas Indonesia', 'https://bem.ui.ac.id'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Google Developer Student Club UI', 'gdsc-ui', 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=150', 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200', 'Teknologi & Sains', 'VERIFIED', NOW(), 'Membangun ekosistem developer kampus yang berdampak nyata', 'Inovasi teknologi untuk pemecahan masalah komunitas lokal', 'Komunitas teknologi mahasiswa yang didukung oleh Google Developers', 'Universitas Indonesia', 'https://gdsc.community.dev/ui')
ON CONFLICT (id) DO NOTHING;

-- 3. Org Memberships
INSERT INTO public.org_memberships (organization_id, user_id, role)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'ORG_OWNER'),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444', 'TREASURER')
ON CONFLICT (organization_id, user_id) DO NOTHING;
