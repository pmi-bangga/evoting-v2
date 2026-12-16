-- ============================================================================
-- DATA DEMO TOKEN - HANYA UNTUK UJI COBA LOKAL (local-preview.mjs)
-- JANGAN dijalankan di database produksi: kode di bawah bisa dipakai untuk memilih.
-- ============================================================================

-- Contoh stok awal 10 token fisik siap pakai ('issued', channel 'physical')
-- dan 10 token cadangan digital ('available')
INSERT OR IGNORE INTO tokens (code, status, channel, issued_at) VALUES
  ('PMR-7K2M-9P', 'issued', 'physical', datetime('now')),
  ('PMR-4N8W-3X', 'issued', 'physical', datetime('now')),
  ('PMR-9Q5R-2H', 'issued', 'physical', datetime('now')),
  ('PMR-6T3V-8C', 'issued', 'physical', datetime('now')),
  ('PMR-2Y7Z-5F', 'issued', 'physical', datetime('now'));

INSERT OR IGNORE INTO tokens (code, status, channel) VALUES
  ('PMR-8A4B-6D', 'available', 'unassigned'),
  ('PMR-3C9E-7G', 'available', 'unassigned'),
  ('PMR-5H2J-4K', 'available', 'unassigned'),
  ('PMR-7M6N-8P', 'available', 'unassigned'),
  ('PMR-9R3S-5T', 'available', 'unassigned');

