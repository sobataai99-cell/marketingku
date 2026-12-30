"use client";

import { useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/app/actions";

/**
 * Pop-up konfirmasi koreksi/pembalikan gaya ERP (aturan tetap 2026-12-23):
 * di tengah halaman di PC, selebar layar di HP dengan isi scroll di dalam,
 * kepala gradien biru, tombol Batal/Proses menempel di bawah, tidak
 * tertutup klik luar tak sengaja, gagal validasi pop-up tetap terbuka
 * dengan pesan dan isian dipertahankan, berhasil menutup + menyegarkan
 * daftar tanpa pindah halaman. Render lewat portal ke body supaya tidak
 * nempel ke kepala sticky. Anti dobel klik: tombol nonaktif selama
 * proses + kunci idempotensi per pembukaan pop-up.
 */
export function ReversalModal({
  title,
  buttonLabel,
  buttonClassName,
  summary,
  action,
  hidden,
  children,
}: {
  title: string;
  buttonLabel: string;
  buttonClassName?: string;
  /** Ringkasan yang akan berbalik (omzet, counter, rapot, dst). */
  summary?: React.ReactNode;
  action: (formData: FormData) => Promise<ActionResult>;
  hidden: Record<string, string | number>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const idemRef = useRef("");
  const router = useRouter();

  function openModal() {
    idemRef.current =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`;
    setError("");
    setOpen(true);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const formData = new FormData(e.currentTarget);
    formData.set("idempotencyKey", idemRef.current);
    startTransition(async () => {
      const res = await action(formData);
      if (!res.ok) {
        setError(res.error ?? "Gagal memproses — coba lagi.");
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className={
          buttonClassName ??
          "rounded-xl border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 hover:bg-orange-100"
        }
      >
        {buttonLabel}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/50 sm:items-center sm:p-4">
            <form
              onSubmit={onSubmit}
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden bg-white shadow-xl sm:rounded-xl"
            >
              <div className="bg-gradient-to-r from-[#172554] to-[#1e3a8a] px-5 py-3 text-white">
                <h2 className="text-base font-bold">{title}</h2>
              </div>
              <div className="grid gap-3 overflow-y-auto p-5">
                {summary && (
                  <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{summary}</div>
                )}
                {Object.entries(hidden).map(([k, v]) => (
                  <input key={k} type="hidden" name={k} value={v} />
                ))}
                {children}
                {error && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">{error}</p>
                )}
              </div>
              <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-white p-4">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-100 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-xl bg-gradient-to-r from-[#9a3412] to-[#c2410c] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                >
                  {pending ? "Memproses…" : "Proses"}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Pilihan pelaku + alasan wajib, dipakai semua pop-up pembalikan. */
export function ActorReasonFields({
  users,
  reasonLabel = "Alasan (wajib)",
  reasonPlaceholder,
}: {
  users: { id: number; name: string; role: string }[];
  reasonLabel?: string;
  reasonPlaceholder?: string;
}) {
  const inputCls =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/20";
  const labelCls = "mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase";
  return (
    <>
      <div>
        <label className={labelCls} htmlFor="actor">Pelaku (wajib)</label>
        {users.length > 0 ? (
          <select id="actor" name="actor" required defaultValue="" className={inputCls}>
            <option value="" disabled>— Pilih pelaku —</option>
            {users.map((u) => (
              <option key={u.id} value={u.name}>{u.name} ({u.role})</option>
            ))}
          </select>
        ) : (
          <input id="actor" name="actor" required className={inputCls} placeholder="Nama pelaku" />
        )}
      </div>
      <div>
        <label className={labelCls} htmlFor="reason">{reasonLabel}</label>
        <textarea id="reason" name="reason" required rows={2} className={inputCls} placeholder={reasonPlaceholder} />
      </div>
    </>
  );
}

/** Daftar riwayat audit untuk detail dokumen (lead/peluang/kampanye). */
export function AuditHistory({
  entries,
}: {
  entries: {
    id: number; action: string; fromValue: string; toValue: string;
    amount: number; reason: string; actor: string; detail: string; waktu: string;
  }[];
}) {
  if (entries.length === 0) return null;
  const ACTION_LABEL: Record<string, string> = {
    "tahap-berubah": "Tahap berubah",
    "pembalikan-tahap": "Pembalikan tahap",
    "koreksi-nilai": "Koreksi nilai",
    "status-penawaran": "Status penawaran",
    "pembalikan-penawaran": "Pembalikan penawaran",
    "koreksi-biaya": "Koreksi biaya",
    "kampanye-dihentikan": "Kampanye dihentikan",
    "kampanye-dijalankan-lagi": "Kampanye dijalankan lagi",
    "kampanye-dihapus": "Kampanye dihapus",
  };
  return (
    <div className="mt-4 border-t border-slate-100 pt-3">
      <h3 className="mb-2 text-sm font-bold">Riwayat tahap &amp; koreksi</h3>
      <ul className="space-y-2">
        {entries.map((a) => (
          <li key={a.id} className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <strong>{ACTION_LABEL[a.action] ?? a.action}</strong>
            {a.fromValue || a.toValue ? ` • ${a.fromValue || "—"} → ${a.toValue || "—"}` : ""}
            {a.amount ? ` • Rp ${Math.abs(a.amount).toLocaleString("id-ID")}` : ""}
            <span className="block text-slate-500">
              {a.waktu}{a.actor ? ` • oleh ${a.actor}` : ""}{a.reason ? ` • alasan: ${a.reason}` : ""}
            </span>
            {a.detail && <span className="block text-slate-500">{a.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
