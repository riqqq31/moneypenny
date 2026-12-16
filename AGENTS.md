# moneytalk — aturan untuk agent

## Konteks
moneytalk (dulu Budget HP; repo `moneypenny`): pelacak budget bergaya game (HP/XP/streak). Fokus produk: **literasi keuangan mahasiswa**; tracker adalah "lab praktik".
Fase 1, 2, dan 3 sudah selesai (lihat 05-TASKS dan 09-TASKS-FASE2-3). Task baru tetap **menambah**, bukan menulis ulang.
Daftar "Di luar scope" di 01-SPEC.md hanya berlaku untuk Fase 1.

## Stack dan struktur
- Vite static site, HTML + CSS + JavaScript (ES modules), tanpa framework, tanpa backend.
- Data di `localStorage` key `budget-hp.v1`.
- Lapisan: `pages` → `components` → `ui` → `core`. `core` tidak boleh mengimpor UI.
- `core/rules.js` tidak boleh mengimpor store; fungsi menerima ledger sebagai argumen.

## Konvensi
- Named exports, tanpa default export. Indentasi 2 spasi, single quote, semicolon.
- CSS manual, satu rule per baris. Media query hanya di `src/css/responsive.css`.
- Link relatif. Bahasa teks UI mengikuti yang sudah ada.
- Teks dari user dirender dengan `textContent`, bukan `innerHTML`.

## Batasan
- Perilaku HP, streak, tag, chart, dan XP penutupan bulan tidak boleh berubah.
- Satu-satunya sumber XP baru: klaim quest (lihat 06). Materi dan kuis tidak memberi XP.
- Jangan bikin: web push, notifikasi PWA/browser, backend, akun, leaderboard, chart tambahan, tagihan berulang.
- Jangan tambah dependency tanpa izin.
- Materi dan soal diisi dari artikel jurnal di `materi/`; kutipan disimpan di `source`. Teks saran coach masih **placeholder**. Jangan mengarang fakta keuangan, suku bunga, atau kutipan OJK.

## Cara kerja
1. Kerjakan **satu task** per sesi.
2. Baca kode yang relevan dulu, termasuk hasil Fase 1. Kalau kode beda dengan dokumen, **kode yang benar**: laporkan.
3. Kasih rencana singkat (file yang diubah) sebelum edit.
4. Perubahan sekecil mungkin. Jangan refactor di luar task.
5. Selesai = `npm test`, `npm run lint`, `npm run build` lulus. Laporkan hasil aslinya.
6. Jangan push tanpa diminta. Commit hanya kalau diminta.
