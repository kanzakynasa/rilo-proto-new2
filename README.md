# RILO Mobile Prototype — Bank Sampah Digital Bintaro

Aplikasi web mobile prototype (**Vanilla SPA**, zero build step) untuk demonstrasi platform bank sampah digital **RILO (Waste to Value)** di kawasan **Bintaro Jaya & Kampus UPJ, Tangerang Selatan**.

Dirancang dengan arsitektur modular ringan, palet signature **RILO Deep Wine (`#761a38`)** & **Eco Emerald (`#166534`)**, kamera scanner QR/barcode sungguhan (offline-ready via `jsQR` + `BarcodeDetector`), 10 QR Code Drop Point siap cetak, logo resmi e-Wallet & Bank lokal, serta persistensi data otomatis di `localStorage`.

---

## Struktur Proyek

```text
rilo-prototype/
├── index.html                  # Shell SPA mobile-first (Auth + 12 panel + Modal Sheet + Dock)
├── DESIGN.md                   # Panduan & kontrak sistem desain RILO (anti-slop & WCAG AA)
├── README.md                   # Dokumentasi fitur, QR demo, dan panduan deployment
├── css/
│   └── style.css               # Design system RILO v4.4 (4px grid, WCAG AA, isolated map)
├── js/
│   ├── vendor/
│   │   └── jsQR.js             # Decoder QR lokal (MIT, bekerja 100% offline tanpa CDN)
│   ├── icons.js                # Pustaka ikon SVG seragam + loader logo e-wallet & bank
│   ├── data.js                 # Dataset 10 Drop Box Bintaro, katalog, berita, i18n ID/EN, storage
│   ├── ui.js                   # State bersama, helper format, toast, bahasa, notifikasi, modal
│   ├── map.js                  # Peta interaktif Leaflet (Beranda & Peta Penuh 10 titik)
│   ├── scanner.js              # Kamera real-time QR/barcode, upload gambar QR, galeri QR demo
│   ├── deposit.js              # Engine setor kemasan (Per Satuan & Per Kg) + Riwayat & Struk
│   ├── rewards.js              # Balance Points, Tarik Saldo e-Wallet, Transfer Bank, Voucher
│   ├── community.js            # Dashboard Beranda, Kabar & Aksi Hijau, Dampak Hijau, Panduan
│   ├── profile.js              # Autentikasi (Masuk/Daftar/Demo), Profil & Buku Alamat
│   └── app.js                  # Router tampilan & bootstrap aplikasi
└── assets/
    ├── logos/                  # 7 logo SVG resmi lokal (GoPay, DANA, ShopeePay, OVO, BCA, Mandiri, BRI)
    └── qr-drop-points/         # 10 kartu QR PNG + 1 poster master semua QR (RILO-BX-01 s/d 10)
```

---

## Fitur Utama

1. **Autentikasi & Multi-Bahasa (`ID | EN`)**
   - Mode Masuk, Buat Akun, Google Sign-In demo, serta tombol **Masuk Cepat (Mode Demo)**.
   - Pengaturan bahasa **Indonesia / English** sinkron di seluruh layar dan tersimpan di `localStorage`.

2. **Beranda (Home)**
   - **Header Profil**: Avatar, lencana animasi **Pahlawan Hijau / Eco Hero**, dan tombol **Notifikasi** dengan badge jumlah pesan belum dibaca.
   - **Kartu Saldo Poin RILO**: Saldo poin realtime + estimasi konversi Rupiah (`100 pts = Rp 1.000`), progres **Misi 1.000 Botol Bintaro** yang terhitung dinamis dari setoran, serta tombol simetris **Tukar Hadiah** dan **Voucher Saya** (dengan corner badge jumlah voucher aktif).
   - **Aksi Cepat**: *Scan & Setor*, *Cari Drop Box*, dan *Dampak Hijau*.
   - **Peta Drop Box Terdekat (Leaflet)**: Menampilkan 10 titik Smart Drop Box Bintaro dengan stacking context terisolasi (tidak menimpa dock navigasi atau modal).
   - **Aktivitas Terbaru & Kabar Hijau**: Ringkasan transaksi terverifikasi dan carousel artikel komunitas Bintaro & UPJ.

3. **Kamera Scanner QR/Barcode & Daftar 10 QR Drop Point**
   - **Kamera Live (`getUserMedia`)**: Memindai QR Code maupun barcode 1D menggunakan `BarcodeDetector` bawaan perangkat dengan fallback lokal `jsQR.js`.
   - **Kontrol Lampu Kilat**: Mendukung hardware torch pada kamera smartphone.
   - **Scan dari Gambar**: Unggah langsung file gambar QR (`.png`/`.jpg`) untuk demo di laptop atau perangkat tanpa kamera.
   - **Daftar QR Demo (In-App)**: Modal galeri berisi seluruh 10 QR Drop Point lengkap dengan tombol *Perbesar*, *Lihat Poster*, dan *Uji Scan*.
   - **Asset QR Siap Cetak**:
     - Poster lengkap 10 QR: `assets/qr-drop-points/RILO-All-Drop-Points-QR-Sheet.png`
     - Kartu individual: `assets/qr-drop-points/RILO-BX-01-Bintaro-Xchange.png` s/d `RILO-BX-10-Kebayoran-Park.png`

4. **Setor Kemasan (Per Satuan & Per Kilo)**
   - **Per Satuan**: Botol Plastik PET (250 ml – 1.500 ml), Kaleng Minuman, Tutup Botol, Botol Kaca, dan Karton Minuman (Tetra Pak) dengan filter kategori dan stepper `[−] [qty] [+]`.
   - **Per Kilo (Kg)**: Plastik Campuran, Kardus Paket, Kertas & Arsip HVS, Kaleng & Logam, serta Kaca & Botol Beling dengan quick-add chips (`+0.5`, `+1`, `+2`, `+5 kg`).
   - **Single Source of Truth**: Setiap setoran otomatis memperbarui saldo poin, riwayat transaksi, progres 1.000 botol, berat terpilah, dan estimasi emisi CO2 dicegah.

5. **Hadiah, Pencairan Saldo & Voucher Saya**
   - **Kartu Balance Points** bergaya Deep Espresso-Wine tersendiri di halaman Hadiah.
   - **Tarik Saldo e-Wallet**: GoPay, DANA, ShopeePay, dan OVO dengan logo SVG resmi.
   - **Transfer Bank**: BCA, Mandiri, dan BRI dengan alur pemilihan bank, nomor rekening, dan nominal pencairan.
   - **Katalog Voucher Mitra**: Filter *Semua*, *Kuliner*, *Belanja*, *Merchandise*, dan *Donasi*. Penukaran memotong poin realtime dan menyimpan kode kupon ke **Voucher Saya**.

6. **Peta Penuh 10 Titik Bintaro, Dampak Hijau, Berita, Panduan & Profil**
   - **Peta Penuh (`map-full`)**: Pencarian lokasi realtime dan kartu detail kapasitas 10 titik (`Bintaro Xchange`, `Kampus UPJ`, `Sektor 7`, `Stasiun Jurangmangu`, `Fresh Market`, `Bintaro Plaza`, `Stasiun Pondok Ranji`, `Bintaro Loop`, `Transpark Bintaro`, `Kebayoran Park`).
   - **Profil & Buku Alamat**: Edit nama/telepon, tambah alamat penjemputan, pilih alamat utama, hapus alamat, dan fitur **Reset Simulasi Demo**.

---

## Cara Menjalankan & Demo Kamera

### 1. Lokal (Tanpa Build Step)
- **Paling disarankan (untuk tes kamera di laptop):** jalankan local server di folder `rilo-prototype`, misalnya:
  ```bash
  npx serve .
  # atau
  python -m http.server 8080
  ```
  Lalu buka `http://localhost:8080` di browser.
- **Langsung klik file:** `index.html` juga dapat dibuka langsung (`file://`). Semua modul JS dan `jsQR` berjalan lokal tanpa bundler; untuk demo scan QR tanpa HTTPS, gunakan tombol **Scan dari Gambar** atau **Daftar QR Demo**.

### 2. Deploy ke GitHub Pages (Agar Kamera HP Aktif)
Browser smartphone mewajibkan **HTTPS** untuk akses kamera (`getUserMedia`).
1. Push repository ke GitHub.
2. Buka **Settings -> Pages**, pilih branch sumber dan folder `/(root)`, lalu klik **Save**.
3. Buka URL GitHub Pages (`https://<username>.github.io/<repo>/`) dari HP, izinkan akses kamera, lalu arahkan ke `assets/qr-drop-points/RILO-All-Drop-Points-QR-Sheet.png` di layar laptop atau hasil cetak.
