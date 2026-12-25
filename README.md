# ClipGenius AI — Personal Edition

> Ubah satu video panjang menjadi puluhan konten pendek dengan kecerdasan AI.

Aplikasi **AI video repurposing untuk penggunaan pribadi**. Satu pemilik, satu ruang kerja. Tidak ada kredit internal, langganan, pembayaran, multi-tenant, atau dashboard admin. Semua fitur dapat digunakan tanpa batas paket; satu-satunya batas adalah kapasitas server, penyimpanan, dan kuota API penyedia.

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![React](https://img.shields.io/badge/React-19-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6) ![Tailwind](https://img.shields.io/badge/Tailwind-4-38bdf8) ![FFmpeg](https://img.shields.io/badge/FFmpeg-bundled-007808)

---

## 1. Yang berjalan nyata

| Alur | Status | Catatan |
|---|---|---|
| Setup pemilik, login, logout, ganti kata sandi | ✅ | Hanya satu akun; tidak ada registrasi publik |
| Upload video (drag & drop, progres, validasi) | ✅ | Stream ke disk, FFprobe, batas ukuran server |
| Sumber tautan video | ✅ | File langsung via HTTP; YouTube/TikTok/Instagram lewat `yt-dlp` (auto-deteksi `bin/`) |
| Transkripsi | ✅ | Whisper API dengan kunci; mode demo bertanda jika tidak ada |
| Analisis momen + skor viral + alasan + saran | ✅ | OpenAI atau heuristik demo |
| Pemotongan FFmpeg, reframing 9:16 / 1:1 / 16:9 | ✅ | Smart crop / latar blur, fade halus, tanpa watermark |
| Subtitle tersinkron + 6 gaya + editor teks | ✅ | ASS/libass, word timing, override per segmen, SRT |
| Caption IG/TikTok/YouTube/LinkedIn/X + hashtag | ✅ | OpenAI atau template demo, brand voice |
| Antrean pekerjaan + progres real-time | ✅ | Worker in-process, retry 3x, SSE |
| Render & download MP4 / SRT | ✅ | 720p/1080p, Range request untuk seek |
| Dashboard personal | ✅ | Proyek, video, klip, aktivitas, status AI, kapasitas penyimpanan |
| Status integrasi AI + tes koneksi | ✅ | Panel sistem di Pengaturan |

### Tidak ada

- Kredit, saldo, top-up, transaksi kredit.
- Paket Gratis/Pro/Bisnis, langganan, tagihan.
- Midtrans, Stripe, riwayat pembayaran.
- Registrasi publik, multi-user, tim, dashboard admin.
- Watermark atau batas resolusi berdasarkan paket.

---

## 2. Menjalankan

Prasyarat: **Node.js 24+** (memakai `node:sqlite`). Tidak perlu Redis, Postgres, atau Docker.

```bash
npm install
cp .env.example .env.local      # Windows: copy .env.example .env.local
npm run dev
```

Buka <http://localhost:3000>. Pada kunjungan pertama Anda diarahkan ke **/setup** untuk membuat akun pemilik. Setelah akun dibuat, halaman setup tidak dapat diakses lagi.

> Lupa kata sandi? Jalankan `npm run owner:reset -- KataSandiBaru` dari folder proyek (server harus berhenti) atau hapus database untuk memulai setup baru.

### Build produksi

```bash
npm run build
npm start
```

---

## 3. Arsitektur

```
Next.js App Router (React 19, Tailwind 4, shadcn-style UI)
├─ Landing / login / setup / legal
├─ Dashboard: proyek, upload, klip, editor, sosial, brand, pengaturan
├─ Route handlers: auth, setup, projects, upload, analyze, clips,
│  render, captions, media (Range), jobs (SSE), system status
├─ AI provider: OpenAI (Whisper + chat) | labelled demo
├─ Media engine: FFprobe, FFmpeg, ASS/SRT
├─ Durable job queue: claim → run → retry → progress events
└─ Local storage + SQLite (single owner, ownership-checked)
```

### Alur utama

1. **Upload** — `POST /api/projects`, lalu streaming body ke `/api/projects/:id/video`. FFprobe membaca metadata, thumbnail dibuat.
2. **Analisis** — ekstrak audio per 10 menit → Whisper/demo → terjemahan opsional → simpan transkrip → analisis momen → simpan rekomendasi.
3. **Pilih momen** — klip dibuat dari momen terpilih.
4. **Render** — ASS dibangun dari transkrip + pengaturan → FFmpeg memotong, reframe, membakar subtitle, overlay logo → MP4 + thumbnail.
5. **Konten sosial** — caption per platform mengikuti brand voice.
6. **Ekspor** — MP4 dan SRT.

---

## 4. AI dan biaya eksternal

- `OPENAI_API_KEY` dibaca **hanya di server**.
- Tanpa kunci: mode demo AI diberi badge di dashboard dan landing; transkrip/analisis sintetis, tetapi pemotongan video dan subtitle tetap nyata.
- Pemakaian API tetap ditagih oleh penyedia sesuai tarif mereka. Aplikasi tidak memiliki kredit atau pembayaran internal.
- **Pengaturan → Sistem** menampilkan status integrasi, model yang dipakai, dan tombol **Tes koneksi AI** yang melaporkan latensi atau pesan kesalahan dari penyedia.
- Jika API gagal, job ditandai gagal, pesan error ditampilkan di UI, dan pekerjaan dicoba ulang hingga 3 kali.

### Tautan YouTube/TikTok/Instagram

`yt-dlp` dibutuhkan untuk mengunduh tautan platform. Aplikasi mencari binary di `YTDLP_PATH`, lalu `./bin/yt-dlp(.exe)`, `./tools/yt-dlp(.exe)`, lalu `PATH`. Repo ini sudah menyertakan `bin/yt-dlp.exe` untuk Windows; perbarui dengan:

```bash
npm run ytdlp:update
```

Jika yt-dlp tidak tersedia, halaman proyek menampilkan pesan error yang jelas dan analisis tidak akan diantrekan. Anda tetap bisa membuat proyek baru dan mengunggah file video langsung. Pastikan Anda memiliki hak atas konten yang diunduh.

Jika DNS/jaringan ke CDN platform tidak stabil, unduhan akan diulang dan dilanjutkan dari file `.part` yang sudah ada. Anda juga dapat mengatur `YTDLP_PROXY` (mis. `http://127.0.0.1:8080`) agar yt-dlp memakai proxy/koneksi yang lebih stabil.

---

## 5. Media engine

- FFmpeg 6.1.1 + FFprobe dibundel (`libass`, `libx264`, `fontconfig`).
- Encode H.264 CRF 21, AAC 160k, `+faststart`, fade halus di awal/akhir.
- Rasio 9:16 (1080×1920 / 720×1280), 1:1, 16:9.
- Framing `fill` (crop + fokus horizontal) atau `fit` (video penuh + latar blur).
- Subtitle: 6 preset, posisi, warna, font, ukuran, animasi, kotak latar, override per segmen.
- Deteksi jeda untuk memangkas hening di tepi klip tanpa merusak sinkronisasi.
- Overlay logo brand dari template default.
- Tanpa watermark, tanpa batas resolusi berdasarkan paket.

---

## 6. Database & penyimpanan

Runtime lokal:

- SQLite `data/clipgenius.db` (WAL, foreign key, indeks).
- File di `storage/` (`uploads`, `renders`, `thumbs`, `brand`, `audio`).
- Tabel: `users`, `profiles`, `sessions`, `projects`, `source_videos`, `transcripts`, `speakers`, `detected_moments`, `generated_clips`, `clip_captions`, `social_posts`, `brand_templates`, `processing_jobs`, `activity_log`, `app_settings`.

Supabase/Postgres:

- `supabase/migrations/0001_init.sql` berisi skema setara + RLS owner-only + storage policy.
- Indeks unik `profiles_single_owner` menegakkan satu profil/pemilik.
- Runtime saat ini memakai adapter SQLite yang teruji. Untuk Supabase penuh, ganti `src/lib/db/index.ts` dengan klien Postgres/Supabase dan gunakan Supabase Auth; skema dan RLS sudah disiapkan.

Dashboard menampilkan **kapasitas penyimpanan** (ukuran media, total disk, sisa disk) menggunakan `statfs` bila tersedia.

---

## 7. Keamanan

- Satu akun pemilik; setup hanya bisa dilakukan saat database belum memiliki pengguna.
- Password scrypt (N=16384), token sesi di-hash SHA-256, cookie httpOnly + SameSite.
- Setiap query dibatasi `user_id`; media memeriksa folder pemilik.
- Upload divalidasi ekstensi, MIME, ukuran, lalu diprobe ulang.
- Sumber URL: hanya HTTP/HTTPS publik, menolak localhost/jaringan privat (anti-SSRF), termasuk setelah redirect.
- Rate limit login, setup, upload, analisis, render.
- API key tidak pernah dikirim ke browser.
- Hapus proyek/akun juga menghapus file media terkait.

---

## 8. Pengujian

```bash
# Jalankan server di terminal lain
npm run dev
npm run smoke
```

Pada database kosong, smoke test membuat akun pemilik `owner@clipgenius.local` / `Owner12345`. Jika Anda sudah membuat akun sendiri lewat `/setup`, jalankan dengan kredensial Anda:

```bash
SMOKE_EMAIL=email@anda.com SMOKE_PASSWORD=kata-sandi-anda npm run smoke
```

Smoke test:
- membuat akun pemilik jika belum ada (atau login dengan `SMOKE_EMAIL`/`SMOKE_PASSWORD`),
- membuat video uji 45 detik otomatis jika `tmp/sample.mp4` belum ada,
- upload → analisis → buat klip → render → verifikasi MP4 dengan FFprobe,
- mengecek SRT, caption, status sistem, dan penolakan setup kedua.

Perintah lain:

```bash
npm run typecheck
npm run build
npm run db:reset                  # hapus database
npm run db:reset -- --with-files  # hapus database + media
npm run owner:reset -- SandiBaru  # reset kata sandi pemilik
```

---

## 9. Checklist produksi

1. Jalankan `/setup` dan simpan kata sandi pemilik dengan aman.
2. Isi `OPENAI_API_KEY`; verifikasi lewat **Pengaturan → Sistem → Tes koneksi AI**.
3. Set `NEXT_PUBLIC_SITE_URL` ke domain HTTPS.
4. Backup rutin `data/` dan `storage/`.
5. Jalankan di balik reverse proxy HTTPS; matikan buffering SSE (`X-Accel-Buffering: no`).
6. Batasi ukuran upload/disk sesuai kapasitas; pertimbangkan object storage untuk arsip.
7. Untuk beberapa instance, pindahkan worker ke proses terpisah atau gunakan BullMQ + Redis serta storage bersama.
8. Tinjau kebijakan privasi/penggunaan sesuai kebutuhan Anda.

---

## 10. Batasan

- Face tracking / active-speaker CV belum diimplementasikan; tersedia crop dengan fokus horizontal dan fit-blur.
- Diarisasi pembicara memakai heuristik jeda.
- Deteksi pergantian adegan belum dipakai untuk snapping cut.
- Intro/outro dan template multi-layer ada di skema tetapi belum diterapkan di render.
- Runtime Supabase/Postgres belum diaktifkan (SQLite yang teruji).
- BullMQ/Redis belum dipasang; antrean memakai tabel `processing_jobs` yang durabel.
- Penjadwalan/publikasi langsung ke platform belum ada (butuh API resmi masing-masing).

---

## 11. Lisensi

Dibuat khusus untuk proyek ClipGenius AI. Logo, nama, dan desain adalah milik proyek ini. FFmpeg, font sistem, dan ikon Lucide mengikuti lisensi masing-masing. Skor viral adalah estimasi AI, bukan jaminan hasil.
