# Roadmap Pengembangan RihlahQu (ESPEMA QUR'AN)

## 1. Prinsip & Fokus Utama
Tetap berpegang pada **4 pilar pembelajaran PAI SMP**:
1. **Membaca** ayat Al-Qur'an dengan tartil
2. **Menguasai Tajwid** (evaluasi formatif yang mendidik)
3. **Memahami Terjemahan & Kandungan Ayat**
4. **Menghafal tanpa bosan** melalui gamifikasi

*(Catatan: Evaluasi AI diposisikan sebagai alat bantu latihan, bukan penentu nilai akhir tanpa verifikasi guru.)*

---

## 2. Fondasi yang Sudah Selesai di `rihlahqu-v2`
- Kloning aman di folder `rihlahqu-v2/` (folder lama tetap utuh).
- Pemisahan data kurikulum & tajwid ke `data/pai-curriculum.json`.
- Perbaikan transliterasi per kata (`mikro_translit` 1-lawan-1) untuk semua 5 surah PAI.
- *Pre-fetch* & *cache* URL audio (`audioUrlCache`).
- **Tahap Membaca (`screen-read-verse`):** teks Arab utuh sebelum masuk tantangan menyusun kata, *word-by-word highlighting* saat audio diputar, serta **Warna Tajwid + Legenda**.
- **Kartu Kandungan Ayat (*Tadabbur Card*)** di layar rekap akhir.
- **Mode Eksplorasi Bebas (`screen-free-explore`):** pilih Surah 1–114 & rentang **Dari Ayat → Sampai Ayat**, lengkap dengan arti *word-by-word* (`api.quran.com`) dan sinkronisasi teks/audio Ayat 1.

---

## 3. Pengembangan Tahap Berikutnya (Versi Statis / Tanpa Backend)

### A. Data, Audio, & Kepatuhan Sumber
- [ ] **Sumber Teks Terverifikasi:** Gunakan dataset lokal yang sudah diaudit (**QUL / Tanzil Project**) agar keaslian huruf & harakat terjamin.
- [x] **Optimasi API:** Ambil rentang ayat di `api.alquran.cloud` cukup dengan 1x *request* per surah (bukan per ayat).
- [x] **Pilihan Qari Edukatif (EveryAyah & QUL):** Tambah pilihan qari edukatif (**Syaikh Al-Husary Muallim**, **Al-Minshawi dengan Anak**, **Al-Husary**, **Alafasy**), tombol **Ulang Audio (1x / 3x / 5x)**, dan putar otomatis setelah berhasil menyusun ayat.
- [x] **Kredit & Lisensi:** Tambah panel **Sumber Data & Kredit** di aplikasi (`tanzil.net`, `qul.tarteel.ai`, `alquran.cloud`, `quran.com`, `everyayah.com`).

### B. UX Belajar & Motivasi Siswa
- [x] **Toggle Cepat di Bar Atas:** Tombol instan `Latin`, `Arti`, dan `Audio` tanpa harus keluar ke menu pengaturan mode.
- [x] **Kartu "Lanjut Terakhir" & Daftar Profil Cepat:** Siswa langsung melanjutkan sesi terakhir atau memilih namanya di perangkat sekolah tanpa mengetik ulang.
- [x] **Kalender Belajar Mingguan (*Streak* 7 Hari):** Pelacakan keaktifan harian siswa via `localStorage`.
- [x] **Murajaah Pintar (Pelacakan Kesalahan):** Mencatat ayat yang sering salah untuk diulang di sesi berikutnya. *(Variasi sembunyikan kata & kuis sambung ayat dapat ditambah berikutnya.)*
- [x] **Deteksi Tajwid Otomatis:** *Rule-based parser* JavaScript agar warna & evaluasi tajwid juga aktif pada ayat bebas pilihan siswa.

### C. Distribusi & Laporan
- [x] **PWA (`manifest.json` + Service Worker):** Dapat di-install di HP siswa dan berjalan *offline*.
- [x] **Laporan Cepat:** Ringkasan hasil belajar siap kirim ke WhatsApp Orang Tua / Guru (selain pengiriman ke Google Sheets `SHEET_URL`).

---

## 4. Pengembangan Lanjutan: Setor Hafalan AI On-Device + Dashboard Sekolah

### A. Mesin Koreksi Bacaan & Setor Hafalan — Tilawa v6 (Prioritas Utama)
- **Teknologi:** `@tilawa/core` + `onnxruntime-web` (model ~41,7 MB, lisensi **MIT**).
- **Keunggulan:** Gratis, **tanpa API key**, dapat berjalan **offline** di browser/HP siswa setelah model diunduh, dan **rekaman suara tidak dikirim ke server**.
- **Kemampuan:** Melacak posisi bacaan kata demi kata, mendeteksi kata salah/terlewat/tambahan, serta memicu pengulangan bagian yang keliru.
- **Aturan Penilaian Aman (3 Status):**
  | Status | Makna |
  | :--- | :--- |
  | **Sesuai** | Sistem tidak menemukan kesalahan yang terkonfirmasi |
  | **Perlu diperiksa** | Sistem mendeteksi kemungkinan kesalahan |
  | **Perlu bimbingan guru** | Bagian yang membutuhkan penilaian langsung oleh guru |
  *(Wajib diuji akurasinya pada suara siswa SMP dan variasi mikrofon HP sebelum dijadikan penilaian resmi.)*

### B. Infrastruktur Sekolah (Jika Naik ke React + Vite + Supabase / Vercel)
- **Supabase + IndexedDB:** Sinkronisasi hasil setoran hafalan, catatan guru, dan progres lintas perangkat.
- **Dashboard Guru Terpusat:** Memantau target hafalan per siswa, hasil setoran Tilawa, dan evaluasi formatif kelas.
- **Mode CCA (Cerdas Cermat Agama), *Mutashabihat*, & Leaderboard Kelas.**
