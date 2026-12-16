# 🌐 Panduan Upload & Deploy Lewat Browser (GitHub + Cloudflare)

Panduan ini dirancang agar Anda dapat mengunggah dan menjalankan sistem E-Voting PMR v2.0 **100% menggunakan browser**, tanpa perlu instalasi Git, Node.js, maupun Wrangler CLI.

---

## Bagian 1 — Upload Proyek ke GitHub via Browser

1. Buka [github.com](https://github.com) dan login ke akun Anda.
2. Klik tombol **`+`** di pojok kanan atas → pilih **New repository**.
3. Isi **Repository name** (misalnya: `evoting-pmr-2026`), pilih **Public** atau **Private**, lalu klik **Create repository**.
4. Di halaman repositori baru, klik tautan **"uploading an existing file"**.
5. Buka folder proyek `evoting-pmr-v2` di komputer Anda, pilih **semua isi di dalam folder tersebut** (`index.html`, `presensi.html`, `results.html`, `admin.html`, folder `assets/`, folder `functions/`, `schema.sql`, `seed.sql`, dll.), lalu **seret dan lepaskan (*drag & drop*)** ke area upload GitHub.
   > 💡 **Tips:** Pastikan yang diseret adalah **isi di dalam** folder `evoting-pmr-v2` (sehingga `index.html` dan folder `functions/` berada langsung di root repositori, bukan di dalam sub-folder).
6. Tunggu seluruh file selesai terunggah, isi pesan commit (misal: `Upload awal evoting PMR v2.0`), lalu klik **Commit changes**.

---

## Bagian 2 — Buat Database D1 di Cloudflare Dashboard

1. Login ke [dash.cloudflare.com](https://dash.cloudflare.com).
2. Di menu sebelah kiri, buka **Storage & Databases** → **D1 SQL Database**.
3. Klik **Create** (atau **Create Database**).
4. Beri nama database, misalnya `evoting-pmr-db`, pilih lokasi terdekat (misal *Asia Pacific*), lalu klik **Create**.
5. Setelah database dibuat, buka tab **Console** pada halaman database tersebut:
   * Buka file `schema.sql` di komputer Anda (dengan Notepad/TextEdit), salin seluruh isinya, tempel ke **Console** D1, lalu klik **Execute**.
   * Buka file `seed.sql`, salin seluruh isinya, tempel ke **Console** D1, lalu klik **Execute** (untuk mengisi contoh kandidat dan DPT; nanti bisa diubah langsung di `/admin`). **Token tidak dibuat otomatis**: buat lewat menu Token di `/admin` setelah deploy. Hapus contoh kandidat/DPT yang tidak dipakai sebelum acara.

---

## Bagian 3 — Deploy ke Cloudflare Pages & Hubungkan D1

1. Di Cloudflare Dashboard, buka **Workers & Pages** → klik **Create**.
2. Pilih tab **Pages** → klik **Connect to Git** (hubungkan akun GitHub Anda jika diminta).
3. Pilih repositori `evoting-pmr-2026` yang tadi dibuat, lalu klik **Begin setup**.
4. Pada bagian **Build settings**:
   * **Production branch:** `main`
   * **Framework preset:** `None`
   * **Build command:** *(kosongkan)*
   * **Build output directory:** `/` *(atau biarkan kosong/default root)*
5. Klik **Save and Deploy**. Tunggu ±30–60 detik hingga status berubah menjadi **Success**.

### Hubungkan Binding Database D1 & PIN Admin:
1. Masih di proyek Cloudflare Pages Anda, buka tab **Settings** → **Bindings** (atau **Functions** → **D1 database bindings**).
2. Klik **Add** → pilih **D1 database**:
   * **Variable name:** `DB` *(harus persis huruf besar `DB`)*
   * **D1 database:** pilih `evoting-pmr-db`
   * Klik **Save**.
3. *(Disarankan)* Di tab **Settings** → **Variables and Secrets**, klik **Add**:
   * **Variable name:** `ADMIN_PIN`
   * **Value:** masukkan PIN rahasia panitia Anda (misal `pmr2026kuat`).
   * Klik **Save** (pilih *Encrypt* bila tersedia).
4. Terakhir, buka tab **Deployments**, klik ikon titik tiga **`⋮`** pada deployment terbaru → pilih **Retry deployment** agar binding `DB` dan `ADMIN_PIN` aktif.

---

## Bagian 4 — Verifikasi Setelah Live

Setelah *retry deployment* selesai, buka alamat `https://nama-proyek.pages.dev` Anda:
* `/` → **Bilik Suara Digital**
* `/presensi` → **Verifikasi Kehadiran & Token Hybrid**
* `/results` → **Layar Proyektor & Live Count**
* `/admin` → **Panel Kontrol Panitia**

> 💾 **Arsip Setelah Acara:** Panitia cukup membuka `/admin` → tab **Berita Acara & Backup** lalu klik **Download JSON**, **Download SQL**, serta **Cetak / Simpan PDF Berita Acara** langsung dari browser.
