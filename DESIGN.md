# RILO Design System (`DESIGN.md`)

Panduan arsitektur visual untuk menjaga konsistensi **RILO Mobile (Bintaro Edition)** agar tetap modern, taktil, aksesibel (WCAG AA), dan bebas dari pola *generic AI slop* saat fitur baru ditambahkan.

---

## 1. Arah Visual & Kepribadian Produk

- **Karakter:** Bank Sampah Digital urban-komunitas untuk warga Bintaro & mahasiswa UPJ — hangat, bersih, terpercaya, dan ramah di layar smartphone.
- **Permukaan (Surface):** Neutral warm-stone (`#f5f3f5` / `#ffffff`) agar mata fokus pada angka saldo, status Drop Box, dan aksi utama.
- **Aksen Utama:** **RILO Deep Wine (`#761a38`)** sebagai identitas merek yang membedakan RILO dari template aplikasi lingkungan serba hijau neon.
- **Aksen Semantik:** **Eco Emerald (`#166534`)** khusus untuk indikator kesiapan Drop Box, verifikasi QR berhasil, dampak lingkungan, dan lencana prestise **Pahlawan Hijau / Eco Hero**.

---

## 2. Token Warna & Kontras (WCAG AA >= 4.5:1)

| Token CSS | Nilai Hex | Peran | Kontras Terverifikasi |
|---|---|---|---|
| `--rilo-wine` | `#761a38` | Brand primer, CTA utama, kartu saldo Beranda | `9.64:1` vs `#faf2f5` |
| `--rilo-wine-dark` | `#530f25` | Kedalaman gradien halus kartu hero | `> 11:1` vs `#ffffff` |
| `--eco-green` | `#166534` | Status siap, verifikasi QR, dampak hijau | `6.7:1` vs `#edf7f0` |
| `--danger` | `#b91c1c` | Aksi destruktif (hapus alamat, keluar, reset) | `6.1:1` vs `#fef2f2` |
| `--bg-app` | `#f5f3f5` | Kanvas latar belakang aplikasi | — |
| `--surface` | `#ffffff` | Kartu, daftar, modal bottom sheet | — |
| `--text-main` | `#16151a` | Judul, angka saldo, label utama | `17.8:1` vs `#ffffff` |
| `--text-sub` | `#524d58` | Subjudul, metadata deskriptif | `7.6:1` vs `#ffffff` |
| `--text-muted` | `#645f6b` | Timestamp, caption sekunder | `5.9:1` vs `#ffffff` |

### Kontrak Kartu Hero Berbeda (Wajib Dipertahankan)
- **Beranda (`wallet-hero-card`):** Signature **RILO Deep Wine** (`#761a38 -> #530f25`).
- **Hadiah (`balance-points-hero-card`):** **Deep Espresso-Wine** (`#2f1422 -> #4a182d -> #6e1c3a`) dengan highlight lembut di pojok agar jelas berbeda secara visual dari kartu Beranda.

### Kontrak Lencana Eco Hero / Pahlawan Hijau (Wajib Dipertahankan)
- Lencana `.user-tier-pill` (Header) dan `.bphc-level` (Hadiah) **sengaja dibuat berkilau (*bling-bling*)** dengan gradien emerald, ikon bintang berputar lembut, shimmer diagonal, dan emerald aura pulse.
- Jangan mematikan animasi lencana ini di rule `@media (prefers-reduced-motion: reduce)` kecuali pengguna secara eksplisit meminta perubahan desain.

---

## 3. Tipografi, Spacing & Radius

- **Font:** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700` saja — hindari weight non-standar seperti `750` atau `850`).
- **Skala 6 Langkah (tanpa teks UI utama di bawah `12px`):**
  - `--fs-xs: 12px` · `--fs-sm: 13px` · `--fs-base: 14px` · `--fs-lg: 16px` · `--fs-xl: 20px` · `--fs-2xl: 32px`
- **Angka Tabular:** Selalu gunakan class `.tabular-num` (`font-variant-numeric: tabular-nums`) pada saldo poin, estimasi Rupiah, berat kg, dan badge hitungan agar angka tidak bergeser saat berubah.
- **Grid Spacing 4px:** `--sp-1: 4px`, `--sp-2: 8px`, `--sp-3: 12px`, `--sp-4: 16px`, `--sp-5: 20px`, `--sp-6: 24px`.
- **Nested Corner Radii:**
  - Kontrol & tombol: `--radius-control: 10px`
  - Kartu daftar: `--radius-card: 14px`
  - Panel hero & modal sheet: `--radius-panel: 20px`
  - Pill & badge notifikasi: `--radius-full: 9999px`

---

## 4. Kontrak Layout & Stacking (Anti-Bug)

1. **Isolasi Peta Leaflet (Kritis):**
   - `.map-canvas-container` dan `.full-map-card-canvas` **wajib** mempertahankan `position: relative; z-index: 1; isolation: isolate; overflow: hidden;`.
   - Pane internal Leaflet (`z-index: 400–1000`) akan terkurung di dalam konteks stacking peta sehingga **tidak pernah** menimpa dock navigasi (`z-index: 1100`), modal sheet (`z-index: 1200–1250`), atau toast (`z-index: 1300`).
2. **Simetri Tombol & Corner Notification Badge:**
   - Tombol **Voucher Saya** di Beranda maupun Hadiah harus memiliki teks & ikon rata tengah simetris, dengan jumlah voucher aktif ditampilkan sebagai corner badge kecil (`.btn-corner-badge`) di pojok kanan atas — bukan menekan label ke kiri.
3. **Target Sentuh & Aksesibilitas:**
   - Semua tombol interaktif memiliki `min-height: 44px` (atau >= 36px untuk filter chip padat), menggunakan `<button type="button">` semantik, mendukung tombol `Escape` untuk menutup modal, serta focus restore.

---

## 5. Aturan Konten, Ikon & Media

- **Ikon UI:** Menggunakan SVG stroke bersih `1.75px–1.9px` dari `js/icons.js`; hindari emoji dekoratif di label UI.
- **Logo Mitra Keuangan:** Gunakan aset SVG resmi lokal di `assets/logos/` (`gopay.svg`, `dana.svg`, `shopeepay.svg`, `ovo.svg`, `bca.svg`, `mandiri.svg`, `bri.svg`) — jangan ganti dengan teks warna generik atau hotlink eksternal yang rawan 429.
- **Copywriting:** Gunakan kalimat modern, singkat, dan langsung mengarah pada aksi (*"Tarik Saldo"*, *"Scan dari Gambar"*, *"Buka Pintu & Mulai Setor"*). Hindari tanda seru berlebih, domain placeholder (`example.com`), dan istilah ambigu.
- **Transisi:** Gunakan properti eksplisit (`transform`, `opacity`, `background-color`, `border-color`) dengan durasi `150ms–220ms` — hindari `transition: all`.
