# Spec Fase 1 — MVP Literasi (Must)

## Tujuan
User belajar literasi keuangan dari materi yang dipicu datanya sendiri, dan bisa melihat perubahan skornya (pre vs post). Hasil hanya untuk user itu sendiri, 100% lokal.

## F1. Halaman Belajar (`belajar.html`)
- Tambah nav link `data-nav="belajar"`. Ikuti langkah "Menambah halaman" di dokumentasi.
- URL: `belajar.html` (daftar), `?id=<lessonId>` (baca), `?quiz=pre|post`.
- `id` atau `quiz` tidak dikenal → tampilkan daftar.
- Sebelum pre-test selesai: hanya ajakan pre-test, materi terkunci (supaya skor awal tidak terkontaminasi).
- Sesudahnya: daftar materi dengan status dibaca/belum, progres `x/y`, skor literasi.
- Materi ditandai dibaca lewat tombol "Selesai baca".

## F2. Konten khas mahasiswa (termasuk waspada risiko)
Waspada risiko adalah **topik materi**, bukan fitur terpisah. Daftar dan format di `04-KONTEN.md`.
Materi placeholder wajib tampil dengan label "Contoh, belum divalidasi".

## F3. Micro-lesson kontekstual
- Maksimal satu kartu di Board, di bawah HP: judul, alasan muncul, tombol "Baca" dan "Nanti".
- Aturan di `03-TRIGGERS.md`.
- Kalau pre-test belum dikerjakan, kartu diganti ajakan pre-test (bisa ditutup; muncul lagi setelah cooldown).

## F4. Pre-test, post-test, skor
- Satu set soal yang sama untuk pre dan post, masing-masing sekali.
- Semua soal wajib dijawab sebelum submit.
- Sesudah pre-test: tampilkan skor saja, **tanpa kunci jawaban**.
- Post-test terbuka kalau minimal 5 materi dibaca **dan** 14 hari sejak pre-test. Tampilkan syarat yang belum terpenuhi.
- Sesudah post-test: skor pre, skor post, selisih, dan kunci jawaban.
- Skor = `round(benar / total * 100)`.
- Level literasi dari skor terbaru: 0–39 Pemula, 40–69 Menengah, 70–100 Mahir. Terpisah dari level XP.
- Angka 5, 14, dan batas level disimpan sebagai konstanta di `core/config.js`.

## Di luar scope
Quest, notifikasi, Regret Coach, simulator, onboarding, kuis per materi, template budget mahasiswa, pengumpulan data ke dosen.

## Selesai kalau
- Semua poin F1–F4 jalan di mobile dan desktop.
- Data dan backup JSON lama tetap terbaca utuh.
- Perilaku HP/XP/streak tidak berubah.
