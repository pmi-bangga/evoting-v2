-- ============================================================================
-- Data Awal / Simulasi Sistem E-Voting Youth Conference PMR v2.0
-- Jalankan setelah schema.sql di Cloudflare D1 Console (Tab Console)
-- ============================================================================

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('event_title', 'Youth Conference PMR 2026'),
  ('organization', 'Palang Merah Indonesia (PMI) Kabupaten Purbalingga'),
  ('voting_open', '1'),
  ('results_published', '0'),
  ('hybrid_digital_enabled', '1');

-- Contoh 3 Kandidat (Silakan ubah atau lengkapi melalui Panel Admin)
INSERT OR IGNORE INTO candidates (id, ballot_number, name, party_name, school, tagline, vision, mission, accent_color) VALUES
  (
    1,
    1,
    'Intan Dwi Aulia',
    'Partai Topi',
    'SMKN 1 Kejobong',
    'Sigap, Peduli, Beraksi Nyata',
    'Mewujudkan Forum PMR Kabupaten Purbalingga yang responsif, inklusif, dan berdaya saing dalam aksi kemanusiaan.',
    '1. Menguatkan jejaring komunikasi antar unit PMR sekolah.\n2. Mengadakan pelatihan pertolongan pertama terpadu.\n3. Mengoptimalkan program donor darah pelajar.',
    '#2563EB'
  ),
  (
    2,
    2,
    'Syifa Ayu Wulandari',
    'Partai Rompi',
    'SMKN 1 Purbalingga',
    'Bersama Mengabdi Tanpa Batas',
    'Membangun generasi relawan muda PMR yang berkarakter tangguh, kreatif, dan siap siaga bencana.',
    '1. Digitalisasi publikasi kegiatan kepalangmerahan sekolah.\n2. Kolaborasi rutin bakti sosial lintas kecamatan.\n3. Pendampingan kaderisasi anggota PMR baru.',
    '#D97706'
  ),
  (
    3,
    3,
    'Diandra Kafka Dwi Prapdipta',
    'Partai Slayer',
    'SMKN 2 Purbalingga',
    'Satu Hati Untuk Kemanusiaan',
    'Menjadikan PMR Purbalingga pelopor solidaritas pelajar yang modern, transparan, dan berdampak luas.',
    '1. Membentuk pusat koordinasi informasi relawan pelajar.\n2. Menggelar lomba kreativitas & ketangkasan PMR tahunan.\n3. Memperkuat aksi peduli lingkungan dan kesehatan remaja.',
    '#DC2626'
  );

-- Contoh Daftar Pemilih Tetap (DPT) untuk uji coba
-- Verifikasi presensi memakai 4 digit terakhir nomor HP
INSERT OR IGNORE INTO voters (id, name, school, phone_last4) VALUES
  (1, 'Raka Pratama', 'SMAN 1 Purbalingga', '1234'),
  (2, 'Nadia Putri Lestari', 'SMAN 1 Purbalingga', '5678'),
  (3, 'Bagas Adi Nugroho', 'SMKN 1 Purbalingga', '4321'),
  (4, 'Siti Nurhaliza', 'SMKN 1 Purbalingga', '8765'),
  (5, 'Dimas Wahyu Saputra', 'SMKN 2 Purbalingga', '2026'),
  (6, 'Aulia Rahmawati', 'SMKN 2 Purbalingga', '9988'),
  (7, 'Fajar Ramadhan', 'SMKN 1 Kejobong', '1122'),
  (8, 'Zahra Khairunnisa', 'SMAN 1 Bobotsari', '3344'),
  (9, 'Ilham Maulana', 'MAN Purbalingga', '5566'),
  (10, 'Kezia Anastasya', 'SMAN 2 Purbalingga', '7788');

-- Token TIDAK dibuat otomatis di produksi. Buat token lewat Panel Admin (menu Token),
-- supaya kode yang dipakai tidak tersimpan di repo publik. Token demo untuk uji lokal
-- ada di seed-demo-tokens.sql (JANGAN dijalankan di database produksi).

INSERT OR IGNORE INTO audit_logs (action, detail) VALUES
  ('INISIALISASI', 'Database awal sistem e-voting v2.0 siap digunakan');
