# Task Fase 1

Kerjakan berurutan, satu per sesi. Centang setelah lulus test, lint, dan build.

- [x] **T0 Baseline** — Tanpa mengubah kode. Baca struktur, `storage.js`, `store.js`, `rules.js`, `boot.js`; jalankan test, lint, build. Laporkan beda antara kode dan dokumen.
- [x] **T1 Data model** — `learning` di `fresh()` dan `normalize` (02). Test: backup lama, `learning` rusak, round-trip export/import.
- [x] **T2 Konten** — `content/lessons.js` dan `content/quiz.js` (04). Test: id unik, index `answer` valid, semua materi di tabel trigger ada.
- [x] **T3 Aturan literasi** — `core/literacy.js`: `pickLesson`, skor, level, syarat post-test (01, 03). Test tiap aturan, batas angka, dan cooldown.
- [x] **T4 Halaman Belajar** — daftar, kunci sebelum pre-test, baca, tandai selesai, nav, daftar di `vite.config.js`.
- [x] **T5 Pre/post-test** — UI kuis, submit, hasil (F4).
- [x] **T6 Kartu di Board** — kartu trigger dan ajakan pre-test (F3).
- [x] **T7 Penutup** — responsive, update `docs/PRODUCT.md` dan `ARCHITECTURE.md`, smoke test, cek import backup lama secara manual.
