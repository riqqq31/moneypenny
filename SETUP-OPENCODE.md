# Setup

1. Commit dulu kondisi sekarang, lalu buat branch: `git checkout -b literasi`.
2. Copy isi folder ini ke root repo (termasuk folder tersembunyi `.opencode`).
   Kalau repo sudah punya `AGENTS.md` atau config opencode, **gabung**, jangan timpa.
3. Cek versi: `opencode --version`. `opencode.jsonc` ini pakai format V2.
   Kalau masih V1, ganti blok `permissions` dengan:

```json
"permission": {
  "bash": {
    "*": "ask",
    "git status*": "allow",
    "git diff*": "allow",
    "git log*": "allow",
    "npm test*": "allow",
    "npm run lint*": "allow",
    "npm run build*": "allow",
    "git push*": "deny",
    "git reset*": "deny"
  }
}
```

4. Buka `opencode` di root repo, pilih model.
5. Jalankan `/task T0`. Baca laporannya sebelum lanjut.
6. Tiap task: `/task T1` → `/cek T1` → perbaiki → commit → sesi baru.
