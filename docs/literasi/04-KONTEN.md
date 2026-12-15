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

`source` berupa array kutipan lengkap. Saat ini hanya disimpan, belum dirender di UI.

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

## Soal
10 soal, mencakup semua topik. Soal diambil dari temuan artikel yang sama dengan materi;
sumber per soal tidak disimpan terpisah.

## Sumber
Enam artikel jurnal di folder `materi/`:

1. Fathoni dkk. (2025). Analisis Pengaruh Penggunaan Metode Pembayaran PayLater terhadap Pola Konsumtif Generasi Muda. JATI, 9(4), 6447–6453.
2. Rafinda dkk. (2025). Pemahaman Investasi Bodong Pelaku Usaha Mikro di Indonesia. JPBA, 4(1), 44–48.
3. Khan dkk. (2025). Pengaruh Literasi Keuangan dan Self Control terhadap Perilaku Menabung Generasi Z. JEEBA, 4(2), 440–450.
4. Nahas dkk. (2025). Pengaruh Literasi Keuangan, Uang Saku, dan Gaya Hidup terhadap Pengelolaan Keuangan Mahasiswa. Glory: Jurnal Ekonomi & Ilmu Sosial, 1467–1476.
5. Nadia & Amna (2026). Pengaruh Literasi Keuangan, Gaya Hidup Konsumtif dan FOMO terhadap Minat Penggunaan Paylater. JAMBURA, 9(1), 767–776.
6. Kango dkk. (2026). Pengaruh Literasi Keuangan terhadap Perilaku Manajemen Uang Saku Mahasiswa Penerima KIP-Kuliah. Jurnal Mahasiswa Akuntansi, 5(1), 172–182.

## Catatan
- `placeholder: false` dipakai karena materi dan soal sudah bersumber, bukan contoh.
- Jangan menambah fakta, angka bunga, atau kutipan yang tidak ada di artikel sumber.
- Ganti materi **sebelum** ada yang mengerjakan pre-test. Skor pre/post tersimpan di `localStorage`
  dan tidak otomatis dihapus saat konten berubah.
