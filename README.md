# 🗳️ Sistem E-Voting Youth Conference PMR v2.0

Aplikasi pemungutan suara elektronik (*e-voting*) berbasis web yang ringan, cepat, rahasia, dan siap pakai di **GitHub + Cloudflare Pages + Cloudflare D1** — tanpa langkah *build* (`zero-build`) sehingga seluruh file dapat diunggah langsung melalui browser.

---

## ✨ Fitur & Peningkatan v2.0

1. **Asas Rahasia Arsitektural (*Secret Ballot*)**
   * Tabel `voters` (DPT), `tokens` (hak suara), dan `votes` (kotak suara) terpisah sepenuhnya tanpa relasi kunci asing atau ID pemilih.
   * Pengiriman suara memakai transaksi atomik `DB.batch` agar satu token hanya bisa menghasilkan tepat satu suara.
2. **Registrasi Hybrid (`/presensi`)**
   * Filter asal sekolah & pencarian nama peserta dengan verifikasi 4 digit terakhir nomor HP.
   * **Jalur Utama Digital:** Setelah verifikasi, token sekali pakai langsung tampil di layar HP peserta beserta tombol **"Langsung Masuk Bilik Suara →"**.
   * **Jalur Cadangan Fisik:** Mode kartu fisik atau cadangan tetap tersedia di meja panitia bagi peserta yang terkendala perangkat.
3. **Bilik Suara Digital (`/`)**
   * Auto-isi token dari sesi presensi, validasi sesi terbuka/terkunci, detail visi & misi kandidat, dan modal konfirmasi dua langkah.
4. **Layar Proyektor & Live Count (`/results`)**
   * Optimasi kuota request: *polling* setiap **6 detik** + *Edge Cache* singkat (`Cache-Control: public, max-age=3, s-maxage=3`) pada `/api/results`.
   * **Mode Siaga:** Menyembunyikan perolehan suara per kandidat selama pemilihan berlangsung (baik di layar maupun di respons JSON jaringan).
   * **Mode Pengumuman:** Tampilan podium 1–3 dan grafik batang persentase.
5. **Panel Kontrol Panitia (`/admin`)**
   * *Auto-refresh* ringan setiap **10 detik** dan filter cepat DPT (`Semua Peserta`, `Belum Hadir`, `Belum Dapat Token`, `Sudah Dapat Token`).
   * Saklar operasional: Buka/Tutup Bilik Suara, Mode Siaga/Publikasi Proyektor, Mode Hybrid Digital/Fisik.
   * Manajemen DPT (tambah satuan & impor massal CSV), Manajemen Kandidat, Batch Generator & Cetak **Kartu Token Fisik** (`@media print`).
   * **Generator Berita Acara PDF (A4):** Menyertakan **grafik batang persentase suara** dan simpan otomatis nama penanda tangan di `localStorage`.
   * **Backup Langsung dari Browser:** Unduh arsip penuh format **JSON**, **SQL**, dan **CSV Hadir** tanpa perlu terminal CLI.

---

## 🚀 Deploy Tanpa Terminal (Browser Saja)

Ikuti panduan lengkap di [PANDUAN-DEPLOY-BROWSER.md](PANDUAN-DEPLOY-BROWSER.md) untuk mengunggah seluruh proyek ke GitHub dan menghubungkannya ke Cloudflare Pages + D1 cukup lewat browser.

## 💻 Uji Coba Lokal (Opsional)

Jika ingin mencoba di komputer sebelum upload (memerlukan Node.js v22+):

```bash
node local-preview.mjs
```

Lalu buka `http://127.0.0.1:8788` di browser. (PIN Admin bawaan: `pmr2026`).
