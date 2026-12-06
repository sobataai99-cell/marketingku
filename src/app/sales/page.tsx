import Link from "next/link";
import { loadOpportunities } from "@/lib/data";
import { Card, PageTitle, StatCard } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";
import { STAGE_LABEL } from "@/lib/seed-data";
import type { Stage } from "@/lib/seed-data";

export const dynamic = "force-dynamic";

const COLUMNS: Stage[] = ["baru", "penawaran", "negosiasi", "menang", "kalah"];

export default async function SalesPage() {
  const opps = await loadOpportunities();
  const aktif = opps.filter((o) => o.stage !== "menang" && o.stage !== "kalah");
  const menang = opps.filter((o) => o.stage === "menang");
  const nilaiAktif = aktif.reduce((s, o) => s + o.value, 0);
  const nilaiMenang = menang.reduce((s, o) => s + o.value, 0);
  const winRate = opps.filter((o) => o.stage === "menang" || o.stage === "kalah").length
    ? Math.round((menang.length / opps.filter((o) => o.stage === "menang" || o.stage === "kalah").length) * 100)
    : 0;

  return (
    <div>
      <PageTitle
        title="Pipeline Sales"
        sub="Lead yang siap beli ditarik masuk ke pipeline. Setiap kartu peluang membawa nilai rupiah dan perkiraan tanggal closing, jadi total pipeline selalu terlihat."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Peluang aktif" value={aktif.length} sub={rupiah(nilaiAktif)} />
        <StatCard tone="green" label="Closing menang" value={menang.length} sub={rupiah(nilaiMenang)} />
        <StatCard tone="orange" label="Peluang kalah" value={opps.filter((o) => o.stage === "kalah").length} sub="Alasan wajib tercatat" />
        <StatCard tone="blue" label="Tingkat kemenangan" value={`${winRate}%`} sub="Dari peluang yang sudah diputuskan" />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {COLUMNS.map((stage) => {
          const list = opps.filter((o) => o.stage === stage);
          const total = list.reduce((s, o) => s + o.value, 0);
          return (
            <Card key={stage} className="p-4">
              <h2 className="text-sm font-bold">{STAGE_LABEL[stage]}</h2>
              <p className="text-xs text-slate-500">
                {list.length} peluang • {rupiah(total)}
              </p>
              <ul className="mt-3 space-y-2">
                {list.map((o) => (
                  <li key={o.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <Link href={`/sales/${o.id}`} className="font-bold text-blue-800 hover:underline">
                      {o.contactName}
                    </Link>
                    <span className="block text-xs text-slate-500">{o.company}</span>
                    <span className="block font-semibold">{rupiah(o.value)}</span>
                    <span className="block text-xs text-slate-500">
                      {o.owner} • {o.stage === "menang" && o.closeDate ? `closing ${formatDate(o.closeDate)}` : `perkiraan ${formatDate(o.estCloseDate)}`}
                    </span>
                  </li>
                ))}
                {list.length === 0 && <li className="text-xs text-slate-400">Tidak ada peluang di tahap ini.</li>}
              </ul>
            </Card>
          );
        })}
      </div>

      <p className="mt-4 text-sm text-slate-500">
        Serah terima tercatat: siapa menyerahkan dari CRM, siapa menerima, kapan. Sales bisa menerima atau
        mengembalikan lead ke kolam rawat dengan alasan — tidak ada lead yang hilang di tengah serah terima.
        Jembatan ke aplikasi lain: closing dapat diteruskan menjadi order / invoice di ERP 4 Pilar atau
        aplikasi keuangan perusahaan — di Tahap 1 lewat ekspor di menu Laporan, sambungan otomatis masuk Tahap 3.
      </p>
      <p className="mt-2 text-sm">
        <Link href="/sales/penawaran" className="font-semibold text-blue-800 underline">
          Lihat semua penawaran →
        </Link>
      </p>
    </div>
  );
}
