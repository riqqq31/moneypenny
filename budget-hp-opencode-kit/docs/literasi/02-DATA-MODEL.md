# Data Model

Tetap di key `budget-hp.v1` dan `version: 1`. Tambah satu properti opsional `learning`.

```json
"learning": {
  "pre": { "score": 40, "correct": 4, "total": 10, "answers": { "q01": 2 }, "takenAt": "2026-12-14" },
  "post": null,
  "lessons": {
    "dana-darurat": { "shownAt": "2026-12-15", "readAt": null, "dismissedAt": null }
  },
  "lastShownDate": "2026-12-15",
  "preInviteDismissedAt": null
}
```

Default (`fresh()`): `{ pre: null, post: null, lessons: {}, lastShownDate: null, preInviteDismissedAt: null }`.

## Aturan `storage.js#normalize`
- `learning` tidak ada (data atau backup lama) → isi default.
- `learning` rusak → reset **hanya** bagian yang rusak. Transaksi, budget, dan game tidak boleh ikut hilang.
- Id materi yang tidak dikenal dibiarkan, tidak bikin error.
- Pastikan `normalize` tidak membuang `learning` saat load, import, dan export.

## Mutasi
Ubah `db.learning` di komponen lalu panggil `commit()`, sama seperti fitur lain.

## Catatan
Versi app lama bisa membuang `learning` kalau mengimpor backup baru. Ini diterima.
