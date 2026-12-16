# Konten

File: `src/js/content/lessons.js` dan `src/js/content/quiz.js` (data murni, named exports).

```js
export const LESSONS = [
  { id: 'dana-darurat', title: 'Dana darurat', topic: 'tabungan', body: ['...'], source: ['...'], placeholder: false },
];

export const QUESTIONS = [
  { id: 'q01', topic: 'tabungan', text: '...', options: ['A', 'B', 'C', 'D'], answer: 0, placeholder: false },
];
```

`source` berupa array kutipan lengkap, ditampilkan di bagian "Sumber" (terlipat) di halaman baca materi.

## Materi
| id | Judul | Dipicu | Sumber |
| --- | --- | --- | --- |
| `dana-darurat` | Dana darurat | ya | Khan dkk. (2025); Kango dkk. (2026) |
| `impulsive-buying` | Belanja impulsif | ya | Fathoni dkk. (2025); Nadia & Amna (2026); Khan dkk. (2025); Kango dkk. (2026) |
| `budgeting-kiriman` | Ngatur uang kiriman bulanan | ya | Nahas dkk. (2025); Kango dkk. (2026) |
| `kos-kuota` | Biaya rutin: kos dan kuota | tidak | Kango dkk. (2026); Nahas dkk. (2025) |
| `paylater` | Risiko paylater | ya | Fathoni dkk. (2025); Nadia & Amna (2026) |
| `pinjol-ilegal` | Waspada pinjol ilegal | ya | Rafinda dkk. (2025); Fathoni dkk. (2025) |
| `investasi-bodong` | Waspada investasi bodong dan scam | tidak | Rafinda dkk. (2025) |
| `kelola-uang-kos` | Uang dan hidup di kos | tidak | Kehi dkk. (2024) |
| `uang-saku-terencana` | Uang saku terencana | tidak | Rachmania & Sefudin (2022) |
| `literasi-syariah` | Literasi keuangan syariah | tidak | Khairunnisa dkk. (2026) |
| `paylater-stres` | Paylater dan tekanan psikologis | tidak | Hermawan & Lathifah (2025) |
| `peran-ojk-pinjol` | Peran OJK dan pinjol ilegal | tidak | Lutfiana dkk. (2023) |
| `pinjol-legal` | Batas pinjol legal | tidak | OJK (2025), SEOJK 19/SEOJK.06/2025 |
| `konsumtif-kontrol-diri` | Konsumsi dan kontrol diri | tidak | Herlina & Sari (2023) |
| `paylater-konsumsi` | Paylater dan perilaku konsumsi | tidak | Harfian dkk. (2025) |
| `pendidikan-keuangan-keluarga` | Belajar uang dari keluarga | tidak | Fauziah & Kusumawardani (2024) |
| `kebiasaan-menabung` | Membiasakan menabung | tidak | Juniasti dkk. (2022) |

## Soal
10 soal, mencakup semua topik. Soal diambil dari temuan artikel yang sama dengan materi;
sumber per soal tidak disimpan terpisah.

## Sumber
Artikel jurnal dan dokumen OJK di folder `materi/`:

1. Fathoni dkk. (2025). Analisis Pengaruh Penggunaan Metode Pembayaran PayLater terhadap Pola Konsumtif Generasi Muda. JATI, 9(4), 6447–6453.
2. Rafinda dkk. (2025). Pemahaman Investasi Bodong Pelaku Usaha Mikro di Indonesia. JPBA, 4(1), 44–48.
3. Khan dkk. (2025). Pengaruh Literasi Keuangan dan Self Control terhadap Perilaku Menabung Generasi Z. JEEBA, 4(2), 440–450.
4. Nahas dkk. (2025). Pengaruh Literasi Keuangan, Uang Saku, dan Gaya Hidup terhadap Pengelolaan Keuangan Mahasiswa. Glory: Jurnal Ekonomi & Ilmu Sosial, 1467–1476.
5. Nadia & Amna (2026). Pengaruh Literasi Keuangan, Gaya Hidup Konsumtif dan FOMO terhadap Minat Penggunaan Paylater. JAMBURA, 9(1), 767–776.
6. Kango dkk. (2026). Pengaruh Literasi Keuangan terhadap Perilaku Manajemen Uang Saku Mahasiswa Penerima KIP-Kuliah. Jurnal Mahasiswa Akuntansi, 5(1), 172–182.
7. Kehi dkk. (2024). Peran Literasi Keuangan terhadap Pengelolaan Keuangan Mahasiswa Akuntansi Unwira Angkatan 2022 yang Bertempat Tinggal di Kos. JUEB, 3(1), 77–82.
8. Rachmania & Sefudin (2022). Efektivitas Literasi Keuangan terhadap Pengelolaan Uang Saku Mahasiswa pada Organisasi Karang Taruna Kelurahan Gedong. JABE, 9(1), 41–52.
9. Khairunnisa dkk. (2026). Pencegahan Penipuan Investasi dan Pinjaman Online melalui Literasi Keuangan Syariah Pengajian Nurul Iman. Ihsan: Jurnal Pengabdian Masyarakat, 8(1), 194–199.
10. Hermawan & Lathifah (2025). Studi Kasus Penggunaan Paylater terhadap Tingkat Stress Psikologis Mahasiswa. Teraputik, 9(1), 158–168.
11. Lutfiana dkk. (2023). Pentingnya Literasi Keuangan melalui Sosialisasi Peran OJK dalam Upaya Pelindungan Masyarakat terhadap Pinjol Ilegal di Desa Rawajaya. Prosiding KAMPELMAS, 2(2), 963–977.
12. OJK (2025). Surat Edaran Otoritas Jasa Keuangan Nomor 19/SEOJK.06/2025 tentang Penyelenggaraan Layanan Pendanaan Bersama Berbasis Teknologi Informasi.
13. Herlina & Sari (2023). Pengaruh Literasi Keuangan, Pengelolaan Uang Saku dan Kontrol Diri terhadap Perilaku Konsumtif Mahasiswa Pendidikan Ekonomi Universitas PGRI Semarang. Jurnal Spirit Edukasia, 3(2), 306–314.
14. Harfian dkk. (2025). Analisis Dampak Layanan Paylater terhadap Perilaku Konsumsi Mahasiswa di Kota Makassar. Jurnal Bisnis Net, 8(1), 181–187.
15. Fauziah & Kusumawardani (2024). Pengaruh Efikasi Diri Keuangan, Literasi Keuangan, Uang Saku dan Pendidikan Keuangan Keluarga terhadap Perilaku Pengelolaan Keuangan. JEBMA, 4(2), 1106–1115.
16. Juniasti dkk. (2022). Menumbuhkan Minat Menabung sebagai Perilaku Baru di Era New Normal pada Pelajar di Kelurahan Cawang Jakarta Timur. Jurnal Comunità Servizio, 4(1), 695–705.

## Catatan
- `placeholder: false` dipakai karena materi dan soal sudah bersumber, bukan contoh.
- Sepuluh materi terakhir (mulai `kelola-uang-kos` sampai `kebiasaan-menabung`) tidak punya trigger;
  hanya tampil di daftar Belajar.
- Set soal tetap 10 soal supaya skor pre dan post tetap sebanding. Materi baru tidak menambah soal.
- Jangan menambah fakta, angka bunga, atau kutipan yang tidak ada di artikel sumber.
- Ganti materi **sebelum** ada yang mengerjakan pre-test. Skor pre/post tersimpan di `localStorage`
  dan tidak otomatis dihapus saat konten berubah.
