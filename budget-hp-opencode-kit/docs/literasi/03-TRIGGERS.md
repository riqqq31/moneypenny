# Aturan Trigger

Fungsi murni di `src/js/core/literacy.js`: `pickLesson(db, today)` → `{ lessonId, reason }` atau `null`.
Tanggal selalu dari argumen, pakai helper tanggal yang sudah ada.

## Urutan prioritas (yang pertama cocok menang)

| # | Kondisi | Materi |
| --- | --- | --- |
| 1 | Note transaksi 7 hari terakhir memuat `pinjol` atau `pinjaman` | `pinjol-ilegal` |
| 2 | Note 7 hari terakhir memuat `paylater` atau `cicilan` | `paylater` |
| 3 | Sisa HP ≤ 20% dari budget | `dana-darurat` |
| 4 | ≥ 3 transaksi bertag `regret` dalam 7 hari | `impulsive-buying` |
| 5 | Tanggal ≥ 5 dan % terpakai − % bulan berjalan > 20 poin | `budgeting-kiriman` |

- Pencocokan note tidak peka huruf besar/kecil.
- Tanpa budget bulan ini → aturan 3 dan 5 dilewati.
- "7 hari terakhir" termasuk hari ini.

## Pembatas frekuensi
- Maksimal satu materi baru per hari (`lastShownDate`). Kartu hari itu tetap sama saat halaman dibuka ulang, sampai dibaca atau ditutup.
- Materi yang sudah dibaca tidak dipicu lagi.
- "Nanti" → materi itu jeda 14 hari, dan tidak ada materi pengganti di hari yang sama.
- Ajakan pre-test yang ditutup juga jeda 14 hari.
