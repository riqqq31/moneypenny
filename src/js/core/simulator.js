/* Budget HP — simulator cicilan paylater (F9).
   Fungsi murni: semua input datang dari argumen, tanpa store/UI. */

export const SIMULATOR_TENOR_MIN = 1;
export const SIMULATOR_TENOR_MAX = 24;

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/* total = harga + harga × bunga flat per bulan × tenor + admin
   cicilan = total / tenor, dibulatkan ke atas ke rupiah penuh. */
export function simulateInstallment({
  price,
  tenor,
  monthlyRate,
  admin = 0,
  budget = null
} = {}) {
  const errors = [];

  if (!isFiniteNumber(price) || price <= 0) {
    errors.push('Harga harus berupa angka lebih dari 0.');
  }
  if (
    !Number.isInteger(tenor) ||
    tenor < SIMULATOR_TENOR_MIN ||
    tenor > SIMULATOR_TENOR_MAX
  ) {
    errors.push(
      `Tenor harus bilangan bulat ${SIMULATOR_TENOR_MIN}–${SIMULATOR_TENOR_MAX} bulan.`
    );
  }
  if (!isFiniteNumber(monthlyRate) || monthlyRate < 0) {
    errors.push('Bunga flat per bulan wajib diisi dan tidak boleh negatif.');
  }
  if (!isFiniteNumber(admin) || admin < 0) {
    errors.push('Biaya admin harus berupa angka dan tidak boleh negatif.');
  }

  if (errors.length) return { ok: false, errors };

  const interest = price * (monthlyRate / 100) * tenor;
  const total = price + interest + admin;
  /* Epsilon kecil mencegah salah bulat akibat galat floating point. */
  const monthly = Math.ceil(total / tenor - 1e-9);
  const cashDiff = total - price;
  const budgetPct =
    isFiniteNumber(budget) && budget > 0
      ? Math.round((monthly / budget) * 100)
      : null;

  return {
    ok: true,
    price,
    tenor,
    monthlyRate,
    admin,
    interest,
    total,
    monthly,
    cashDiff,
    budgetPct
  };
}
