# Konten (placeholder)

File: `src/js/content/lessons.js` dan `src/js/content/quiz.js` (data murni, named exports).

```js
export const LESSONS = [
  { id: 'dana-darurat', title: 'Dana darurat', topic: 'tabungan', body: ['[PLACEHOLDER] ...'], source: null, placeholder: true },
];

export const QUESTIONS = [
  { id: 'q01', topic: 'tabungan', text: '[PLACEHOLDER] ...', options: ['A', 'B', 'C', 'D'], answer: 0, placeholder: true },
];
```

## Materi
| id | Judul | Dipicu |
| --- | --- | --- |
| `dana-darurat` | Dana darurat | ya |
| `impulsive-buying` | Belanja impulsif | ya |
| `budgeting-kiriman` | Ngatur uang kiriman bulanan | ya |
| `kos-kuota` | Biaya rutin: kos dan kuota | tidak |
| `paylater` | Risiko paylater | ya |
| `pinjol-ilegal` | Waspada pinjol ilegal | ya |
| `investasi-bodong` | Waspada investasi bodong dan scam | tidak |

## Soal
10 soal placeholder, mencakup semua topik.

## Waktu diganti konten asli
Sumber kredibel (OJK atau literatur) diisi di `source`, divalidasi dosen, lalu `placeholder: false`.
Ganti konten **sebelum** ada yang mengerjakan pre-test. Skor dari soal placeholder tidak bermakna.
