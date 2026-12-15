# Data tambahan Fase 2 dan 3

Tetap `budget-hp.v1`, `version: 1`. Tiga properti opsional di level atas:

```json
"notif": {
  "enabled": { "hp": true, "jatah": true, "streak": true, "akhir-bulan": true, "review": true, "quest": true, "harian": true },
  "hpThresholds": [50, 20, 0],
  "reminderTime": "20:00",
  "shown": { "review": "2026-12-20", "hp:20": "2026-12-18" },
  "last": { "date": "2026-12-20", "id": "review", "dismissed": false }
},
"quests": { "claims": [ { "id": "no-spend", "week": "2026-12-14", "xp": 5 } ] },
"profile": null
```

- `week` = tanggal Senin. `profile` = `null` atau `{ "source": "kiriman", "housing": "kos" }`.
- `normalize`: tidak ada → default; rusak → reset bagian itu saja. Transaksi, budget, game, dan `learning` tidak boleh ikut hilang.
- Backup Fase 1 dan backup asli harus tetap terbaca.
- Regret Coach dan simulator tidak menyimpan data.
