# Spec Fase 3 — Could

## F9. Simulator cicilan paylater
Hanya satu simulator ini. Di `belajar.html?tool=cicilan`.
- Input: harga, tenor (bulan, 1–24), bunga flat per bulan (%), biaya admin (sekali). Bunga diisi user, **tanpa angka default**.
- `total = harga + harga × bunga × tenor + admin`
- `cicilan = total / tenor` (tampilkan dibulatkan ke atas, rupiah)
- Tampilkan: cicilan per bulan, total bayar, selisih dari harga tunai, % cicilan terhadap budget bulan ini (kalau ada).
- Tulis jelas: perhitungan flat, syarat penyedia asli bisa berbeda.
- Input tidak valid → pesan, bukan `NaN`. Tidak disimpan ke storage.
- Materi `paylater` diberi link ke simulator.

## F10. Onboarding profil mahasiswa
- Muncul sebelum pre-test kalau profil belum ada. Bisa dilewati, bisa diubah dari halaman Belajar.
- Dua pertanyaan: sumber uang (`kiriman`, `beasiswa`, `kerja`, `campuran`) dan tempat tinggal (`kos`, `rumah`).
- Dipakai hanya untuk urutan daftar materi: `kos` → `kos-kuota` paling atas; `kiriman` atau `beasiswa` → `budgeting-kiriman` berikutnya.
- Tidak mengubah skor, trigger, atau budget.
- User yang sudah pre-test tidak dipaksa mengisi.
