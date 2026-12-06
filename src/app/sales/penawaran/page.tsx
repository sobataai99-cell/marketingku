import Link from "next/link";
import { loadQuotes } from "@/lib/data";
import { Card, PageTitle, StatCard } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  draf: "Draf",
  dikirim: "Dikirim",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

export default async function PenawaranPage() {
  const quotes = await loadQuotes();
  const disetujui = quotes.filter((q) => q.status === "disetujui");
  const dikirim = quotes.filter((q) => q.status === "dikirim");

  return (
    <div>
      <PageTitle
        title="Penawaran"
        sub="Penawaran versi-berversi: penawaran pertama, revisi, dan final tersimpan. Yang disetujui pelanggan ditandai jelas."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Semua penawaran" value={quotes.length} sub="Termasuk revisi" />
        <StatCard tone="green" label="Disetujui" value={disetujui.length} sub={rupiah(disetujui.reduce((s, q) => s + q.amount, 0))} />
        <StatCard tone="orange" label="Menunggu jawaban" value={dikirim.length} sub={rupiah(dikirim.reduce((s, q) => s + q.amount, 0))} />
        <StatCard tone="blue" label="Masih draf" value={quotes.filter((q) => q.status === "draf").length} sub="Belum dikirim ke pelanggan" />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-2">Penawaran</th>
                <th className="py-2 pr-2">Pelanggan</th>
                <th className="py-2 pr-2">Nilai</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2">Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-2">
                    <Link href={`/sales/${q.opportunityId}`} className="font-bold text-blue-800 hover:underline">
                      {q.title}
                    </Link>
                    <span className="block text-xs text-slate-500">v{q.version} • {q.detail}</span>
                  </td>
                  <td className="py-2 pr-2">{q.leadContact}</td>
                  <td className="py-2 pr-2 font-semibold">{rupiah(q.amount)}</td>
                  <td className="py-2 pr-2">
                    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${q.status === "disetujui" ? "bg-emerald-700 text-white" : q.status === "dikirim" ? "bg-blue-100 text-blue-900" : q.status === "ditolak" ? "bg-red-100 text-red-800" : "bg-slate-200 text-slate-600"}`}>
                      {STATUS_LABEL[q.status] ?? q.status}
                    </span>
                  </td>
                  <td className="py-2">{formatDate(q.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Penawaran baru dibuat dari halaman detail peluang — supaya versinya selalu menempel ke peluang yang benar.
        </p>
      </Card>
    </div>
  );
}
