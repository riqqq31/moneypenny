# Dokumentasi Aplikasi Budget HP

## 1. Tentang Aplikasi

**Budget HP** adalah aplikasi pelacak anggaran bulanan yang menggambarkan budget sebagai **HP (Health Points)** atau *life bar*. Setiap pengeluaran mengurangi HP bulan berjalan. Jika pengeluaran tetap di bawah budget, sisa budget akan menjadi **XP** saat bulan ditutup. Jika overspend, HP dan streak akan terkena penalti.

Aplikasi ini dibuat untuk pencatatan pengeluaran yang cepat, terutama dari ponsel saat berada di kasir, lalu ditinjau kembali pada desktop melalui halaman mingguan.

Karakteristik utama:

- **Offline-first** — tidak membutuhkan akun, jaringan, atau backend.
- **Data lokal** — semua data disimpan di `localStorage` browser.
- **Static site** — dibangun dengan Vite menjadi file HTML, CSS, dan JavaScript statis.
- **Tanpa framework** — hanya JavaScript modular dan CSS biasa.
- **Export/Import JSON** — berfungsi sebagai backup sekaligus cara memindahkan data antar perangkat.

---

## 2. Fitur Utama

| Fitur | Deskripsi |
| --- | --- |
| **Board** | Halaman utama berisi HP, progress bar budget, pengeluaran hari ini, tiga chart bulan ini, dan ringkasan budget. |
| **Add / Edit** | Halaman fokus untuk menambah atau mengubah satu transaksi dengan cepat. |
| **Week** | Menampilkan tujuh hari terakhir dan memungkinkan pemberian tag **Worth / Meh / Regret**. |
| **HP & XP** | HP dihitung dari budget dikurangi total pengeluaran bulan ini. XP didapat saat bulan ditutup. |
| **Streak** | Streak bulanan terjaga jika budget tidak overspend. |
| **Charts** | Grafik harian (line), kategori (donut), dan kalender pengeluaran. |
| **Export / Import** | Backup data ke file JSON dan restore dari file JSON. |
| **Navigasi URL** | State sementara seperti `?added`, `?deleted`, `?day`, dan `?id` disimpan di URL. |

---

## 3. Arsitektur Aplikasi

### 3.1 Prinsip Arsitektur

- Aplikasi terdiri dari **tiga halaman statis** yang berbagi satu component library kecil.
- Tidak ada framework UI dan tidak ada backend.
- Browser memegang seluruh data; proses build hanya membundel JavaScript dan CSS yang sudah plain.
- Dependency hanya boleh mengarah ke bawah:
  - **Pages** → **Components** → **UI helpers** → **Core**
  - **Core** tidak boleh mengimpor UI.

### 3.2 Lapisan Arsitektur

| Lapisan | Lokasi | Tanggung Jawab |
| --- | --- | --- |
| **Pages** | `src/js/pages/*.js` | Entry point Vite. Melakukan boot halaman, membaca URL, merender, dan menghubungkan navigasi. |
| **Components** | `src/js/components/**` | Merender satu bagian UI dan melaporkan aksi melalui callback. Tidak menangani routing. |
| **UI Helpers** | `src/js/ui/**` | Akses DOM, announcement, boot halaman, dan helper query string. |
| **Core** | `src/js/core/**` | Konstanta, tanggal, format, validasi storage, aturan permainan, dan store. |
| **Styles** | `src/css/**` | Token, base, layout, style per komponen, dan aturan responsive. |

### 3.3 Alur Data

```text
localStorage ──load()──► store.db ──► rules (pure) ──► components ──► DOM
                              ▲                                        │
                              └──────── commit() / replace() ◄─────────┘
                                      tick + save
```

Penjelasan:

- `src/js/core/store.js` mengekspor `db` sebagai **live ES module binding**. Importers selalu membaca objek terbaru; `replace()` menukar objek setelah import.
- Mutasi dilakukan di komponen (`entry-form`, tag di `week`, `budget`), lalu memanggil `commit()` dari store.
- `commit()` menjalankan `tick(db)` dan menyimpan data.
- `src/js/core/rules.js` tidak pernah mengimpor store. Setiap fungsi menerima ledger yang dibaca, misalnya `budgetFor(db, mk)`, sehingga aturan mudah diuji di Node.

### 3.4 Siklus Hidup Halaman

1. Modul halaman memanggil `boot({ page, title })` dari `src/js/ui/boot.js`.
   - Mengatur title.
   - Mengisi `[data-app-name]`.
   - Menandai nav link yang aktif.
   - Menjalankan `tick` untuk penutupan bulan.
   - Merender statistik header.
2. Halaman membaca query string melalui `src/js/ui/url.js` dan merender komponennya.
3. Flag sementara (`?added`, `?deleted`) diumumkan sekali, lalu dihapus dengan `history.replaceState`.

### 3.5 State Management

Tidak ada global application state. State yang bersifat sementara disimpan di:

- URL — misalnya hari yang dipilih, target edit, dan highlight "baru ditambahkan".
- Variabel lokal halaman — untuk kebutuhan render sesaat.

---

## 4. Halaman dan URL

| Halaman | Fungsi | State di URL |
| --- | --- | --- |
| `index.html` | Board / dashboard | `?added=<id>`, `?deleted=1`, `#budget` |
| `add.html` | Tambah / edit transaksi | `?id=<id>`, `?from=week&day=YYYY-MM-DD` |
| `week.html` | Tujuh hari terakhir | `?day=YYYY-MM-DD` |

Catatan:

- `?added` menandai dan mengumumkan transaksi yang baru ditambahkan, lalu parameter dihapus.
- `?id` membuka mode edit.
- `?from=week` mengembalikan pengguna ke halaman week setelah menyimpan.
- Link menggunakan path relatif (`add.html`, `index.html#budget`) agar build tetap bekerja di root domain maupun di subpath GitHub Pages.

---

## 5. Komponen Utama

| Komponen | File | Fungsi |
| --- | --- | --- |
| **HP** | `src/js/components/hp.js` | Menampilkan HP, bar budget, dan status. |
| **Lines** | `src/js/components/lines.js` | Menampilkan daftar transaksi hari ini. |
| **Insights** | `src/js/components/insights.js` | Menyiapkan data untuk chart bulan ini. |
| **Charts** | `src/js/components/charts/` | `line.js`, `donut.js`, `calendar.js`, dan helper `svg.js`. |
| **Budget** | `src/js/components/budget.js` | Menampilkan dan mengubah budget bulanan. |
| **Data** | `src/js/components/data.js` | Export dan import JSON. |
| **Week** | `src/js/components/week.js` | Render tujuh hari dan tagging. |
| **Entry Form** | `src/js/components/entry-form.js` | Form tambah/edit transaksi. |
| **Stats** | `src/js/components/stats.js` | Statistik di header. |

Chart bersifat stateless: menerima elemen host dan data yang sudah dihitung, menggambar, lalu selesai. Data chart dihitung oleh `insights.js`.

---

## 6. Penyimpanan Data

Data disimpan pada satu key `localStorage`:

```text
budget-hp.v1
```

Struktur datanya:

```json
{
  "version": 1,
  "settings": {
    "startDate": "2026-11-16",
    "budgets": {
      "2026-11": 3100000
    }
  },
  "transactions": [
    {
      "id": "m3k9-4f2a1c",
      "amount": 25000,
      "category": "food",
      "note": "warung",
      "date": "2026-11-16",
      "regretTag": "worth",
      "createdAt": 1763270400000
    }
  ],
  "game": {
    "xp": 120,
    "streak": 2,
    "longestStreak": 3,
    "lastProcessedMonth": "2026-10"
  }
}
```

Validasi:

- `src/js/core/storage.js#normalize` adalah satu-satunya tempat yang memercayai data import.
- Fungsi ini memvalidasi bulan, transaksi, dan counter.
- Jika file rusak, data dikembalikan ke kondisi `fresh()`.
- Format export sama dengan objek di atas, sehingga backup lama tetap kompatibel.

---

## 7. Aturan Permainan

- `hpThisMonth = budget - spendInMonth`; HP boleh bernilai negatif.
- Bulan yang sudah ditutup menyimpan XP melalui `xpForMonth(leftover, budget)`:
  - Persentase sisa budget.
  - Di-clamp ke rentang 1–100.
  - Satu level naik per bulan yang sempurna.
- `levelInfo(xp)` mengikuti rumus:

```text
level = floor((1 + sqrt(1 + 0.08 * xp)) / 2)
```

dengan threshold:

```text
50 * (n - 1) * n
50 * n * (n + 1)
```

- `tick(db)` menilai setiap bulan yang sudah selesai, memiliki budget, dan belum dinilai, lalu memajukan `lastProcessedMonth`.
- Ledger baru dimulai dari bulan sebelumnya agar XP lama tidak dinilai ulang.
- Hari yang terlewat tidak memberikan penalti; penilaian terjadi saat bulan ditutup.

---

## 8. Struktur Direktori

```text
index.html, add.html, week.html   tiga halaman, satu tanggung jawab masing-masing
src/
  partials/                       header, footer, week rail (di-inline saat build)
  css/                            tokens, base, layout, components, responsive
  js/
    core/                         config, date, format, id, storage, rules, store
    ui/                           dom, url, boot
    components/                   hp, lines, insights, charts/, budget, data, week, entry-form
    pages/                        board, add, week (entry point Vite)
tests/                            node --test
tooling/                          plugin Vite kecil untuk partial HTML
docs/                             architecture, design, product
```

---

## 9. Build, Test, dan Deploy

### Menjalankan secara lokal

```sh
npm install
npm run dev      # http://localhost:5173
```

Aplikasi membutuhkan local server karena menggunakan ES modules; membuka file HTML langsung dari disk tidak akan menyelesaikan import.

### Build dan test

```sh
npm run build        # static site di dist/
npm run preview      # serve dist/ secara lokal
npm test             # rules, tanggal, format, normalisasi storage
npm run lint         # ESLint
npm run format:check # Prettier untuk JS dan JSON
```

Smoke test:

```sh
npm run preview      # jalankan di terminal lain
npm run test:smoke
```

Smoke test menjalankan build di headless Chrome/Edge, mengisi data satu bulan, lalu memeriksa board, add/edit/delete, pemilihan minggu, layout mobile, dan error console. Screenshot disimpan di `tooling/smoke/output/`.

### Deploy

- Workflow GitHub Pages tersedia di `.github/workflows/pages.yml`.
- Di repository settings, pilih **Pages → Build and deployment → Source: GitHub Actions**.
- Push ke branch `main`.
- Build memakai asset URL relatif (`base: './'`), sehingga tetap bekerja di path proyek seperti `/moneypenny/`.
- Static host lain juga bisa digunakan: upload folder `dist/` setelah `npm run build`.

---

## 10. Konvensi Pengembangan

- Gunakan ES modules dan **named exports**; hindari default export.
- Indentasi dua spasi, single quote, dan semicolon.
- Prettier mengatur format JS dan JSON.
- CSS ditulis manual, satu rule per baris, dan dikecualikan dari Prettier.
- Komentar menjelaskan intent atau constraint, bukan sintaks.
- Media query berada di `src/css/responsive.css` agar breakpoint mudah ditinjau.
- Layout khusus halaman menggunakan selector `body.page-board`, `body.page-add`, dan `body.page-week`.

### Menambah halaman

1. Buat `pages/<name>.js` yang memanggil `boot({ page: '<name>', title: '…' })`.
2. Buat `<name>.html` di root dengan partial bersama dan `<script type="module" src="/src/js/pages/<name>.js">`.
3. Daftarkan di `vite.config.js` pada `build.rollupOptions.input`.
4. Tambahkan aturan `body.page-<name>` di `src/css/responsive.css` jika layout berbeda.
5. Tambahkan nav link dengan `data-nav="<name>"` jika halaman masuk ke tab navigasi.

### Menambah chart

1. Letakkan di `src/js/components/charts/`.
2. Terima data yang sudah dihitung dari `src/js/components/insights.js`.
3. Chart harus stateless: terima elemen host dan angka, gambar, lalu return.
4. Tambahkan markup di `index.html` dan CSS di `src/css/components/insights.css`.

---

## 11. Dokumen Terkait

- [`README.md`](README.md) — ringkasan produk dan cara menjalankan.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — detail lapisan, alur data, dan konvensi.
- [`docs/DESIGN.md`](docs/DESIGN.md) — sistem visual dan aturannya.
- [`docs/PRODUCT.md`](docs/PRODUCT.md) — scope, pengguna, dan constraint produk.
