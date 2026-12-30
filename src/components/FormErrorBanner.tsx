"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Pesan gagal simpan dari form halaman (lihat wrap() di actions.ts).
 * Tanpa ini, form yang gagal terlihat seperti berhasil — isian hilang
 * diam-diam. Pesan tampil di atas halaman asal sampai ditutup.
 */
export default function FormErrorBanner() {
  const params = useSearchParams();
  const pathname = usePathname();
  const message = params.get("formError");
  if (!message) return null;
  const rest = new URLSearchParams(params.toString());
  rest.delete("formError");
  const closeHref = rest.toString() ? `${pathname}?${rest.toString()}` : pathname;
  return (
    <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
      <span>Tidak tersimpan: {message}</span>
      <Link href={closeHref} className="shrink-0 font-bold underline">
        Tutup
      </Link>
    </div>
  );
}
