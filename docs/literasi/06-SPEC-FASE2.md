# Spec Fase 2 — Should
Urutan: notifikasi, quest, Regret Coach ringan. Semua logika berupa fungsi murni di `core/`, tanggal dari argumen.

## F5. Notifikasi in-app
Banner di Board, dihitung saat app dibuka. Maksimal satu per hari, prioritas sesuai urutan:

| id | Kondisi | Cooldown |
| --- | --- | --- |
| `hp` | Sisa HP ≤ ambang (default 50, 20, 0%); hanya ambang terendah yang terlewati | sekali per ambang per bulan |
| `jatah` | Belanja hari ini > (budget − belanja sebelum hari ini) / sisa hari termasuk hari ini | 1 hari |
| `streak` | Streak > 0 dan sisa HP ≤ 20% | sekali per bulan |
| `akhir-bulan` | Sisa hari ≤ 5 | sekali per bulan |
| `review` | Ada transaksi 7 hari terakhir tanpa tag | 3 hari |
| `quest` | Hari Sabtu/Minggu dan masih ada quest belum diklaim | sekali per minggu |
| `harian` | Belum ada transaksi hari ini dan jam ≥ jam pengingat | 1 hari |

- Tanpa budget bulan ini: `hp`, `jatah`, `streak`, `akhir-bulan` dilewati.
- Kalau kartu materi `dana-darurat` sedang tampil, lewati `hp`.
- Banner bisa ditutup. Teks banner tanpa nominal uang.
- Pengaturan: toggle per jenis, ambang HP, jam pengingat (default 20:00).
- Jam tenang tidak dibuat: banner hanya muncul saat app dibuka.

## F6. Pengingat kalender (.ics)
- Tombol di pengaturan notifikasi, mengunduh event harian pada jam pengingat.
- Format: `VCALENDAR` 2.0, `VEVENT` dengan `UID`, `DTSTAMP`, `DTSTART` waktu lokal (floating), `RRULE:FREQ=DAILY`, `VALARM`, baris CRLF.
- Judul: "Catat pengeluaran hari ini". Tanpa nominal.
- Beri tahu user: mengubah jam tidak mengubah event lama; hapus di kalender lalu unduh ulang.

## F7. Quest (set kecil)
Periode: Senin–Minggu. Reset tiap minggu.

| id | Quest | Syarat klaim |
| --- | --- | --- |
| `no-spend` | 1 hari tanpa belanja | Ada hari yang sudah lewat minggu ini (≥ `startDate`) tanpa transaksi, lalu user konfirmasi |
| `review-tags` | Tag semua transaksi | Minggu ini ≥ 3 transaksi dan semuanya bertag |
| `sisihkan-10` | Sisihkan 10% untuk tabungan | Konfirmasi sendiri |
| `cek-langganan` | Cek 3 langganan | Konfirmasi sendiri |

- Tiap quest sekali per minggu.
- Reward 5 XP ke `db.game.xp`, **maksimal 2 klaim ber-XP per minggu**. Sisanya selesai tanpa XP.
- Sesudah klaim, statistik header diperbarui.
- Tampil di `belajar.html` sebagai section.

## F8. Regret Coach ringan
Section di `week.html`. Jendela 28 hari terakhir, hanya transaksi bertag. Kurang dari 5 → tampilkan ajakan memberi tag.
Maksimal 3 insight, urut:
1. Kategori dengan porsi `regret` terbesar (minimal 2 transaksi regret).
2. Porsi nominal `regret` dari total belanja bertag.
3. Akhir pekan vs hari kerja: tampil kalau beda persentase regret ≥ 20 poin.
4. Tren persentase regret vs 28 hari sebelumnya (kalau periode itu juga ≥ 5 bertag).

Tiap insight punya satu saran umum, disimpan di `content/coach.js` dan ditandai placeholder.
