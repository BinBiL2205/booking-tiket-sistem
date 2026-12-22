export function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function parseIndonesianPrice(
  raw: string,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Harga tiket wajib diisi." };
  }
  if (trimmed.includes(",")) {
    return {
      ok: false,
      error:
        "Nominal harga tidak boleh menggunakan koma (,). Gunakan angka bulat atau titik ribuan yang tepat (contoh: 100000 atau 100.000).",
    };
  }
  if (trimmed.includes(".")) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(trimmed)) {
      return {
        ok: false,
        error:
          "Format titik pada harga tidak tepat. Gunakan pemisah 3 digit ribuan (contoh: 100.000 atau 1.500.000).",
      };
    }
    return { ok: true, value: Number(trimmed.replace(/\./g, "")) };
  }
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: "Nominal harga hanya boleh berisi angka." };
  }
  return { ok: true, value: Number(trimmed) };
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function statusBadgeClass(status: string) {
  switch (status) {
    case "confirmed":
    case "published":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "pending_payment":
    case "draft":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    default:
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
  }
}
