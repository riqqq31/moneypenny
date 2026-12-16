# Budget HP — aturan untuk agent

## Konteks
Budget HP: pelacak budget bergaya game (HP/XP/streak). Sekarang fokus produk jadi **literasi keuangan mahasiswa**; tracker yang ada adalah "lab praktik" yang memicu materi.
Kode lama sudah jalan. Tugasnya **menambah**, bukan menulis ulang.

## Stack dan struktur
- Vite static site, HTML + CSS + JavaScript (ES modules), tanpa framework, tanpa backend.
- Data di `localStorage` key `budget-hp.v1`.
- Lapisan: `pages` → `components` → `ui` → `core`. `core` tidak boleh mengimpor UI.
- `core/rules.js` tidak boleh mengimpor store; fungsi menerima ledger sebagai argumen.

## Konvensi
- Named exports, tanpa default export. Indentasi 2 spasi, single quote, semicolon.
- CSS manual, satu rule per baris. Media query hanya di `src/css/responsive.css`.
- Link relatif (`belajar.html`), jangan absolut.
- Bahasa teks UI mengikuti bahasa UI yang sudah ada.
- Teks dari user (note) dirender dengan `textContent`, bukan `innerHTML`.

## Batasan scope
- Fitur tracker (HP, XP, streak, tag, chart) **dibekukan**. Jangan ubah perilakunya.
- Aktivitas belajar **tidak** memberi XP di fase ini.
- Jangan bikin: backend, akun, push notification, quest, Regret Coach, simulator.
- Jangan tambah dependency tanpa izin.
- Materi dan soal masih **placeholder**. Jangan mengarang fakta keuangan, angka, atau kutipan OJK.

## Cara kerja
1. Baca `docs/literasi/01-SPEC.md` dan `02-DATA-MODEL.md` (sudah di-load lewat opencode.jsonc).
2. Kerjakan **satu task** dari `docs/literasi/05-TASKS.md` per sesi.
3. Baca kode yang relevan dulu. Kalau kode beda dengan dokumen, **kode yang benar**: laporkan, jangan diam-diam menyesuaikan.
4. Kasih rencana singkat (file yang diubah) sebelum edit.
5. Perubahan sekecil mungkin. Jangan refactor di luar task.
6. Selesai = `npm test`, `npm run lint`, `npm run build` lulus. Laporkan hasil aslinya; kalau gagal, bilang gagal.
7. Jangan `git push`. Commit hanya kalau diminta.
