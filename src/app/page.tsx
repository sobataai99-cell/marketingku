import Link from "next/link";
import { loadCampaigns, loadLeads, loadOpportunities, loadTasks, loadInteractions, funnel } from "@/lib/data";
import { Card, PageTitle, ScoreBadge, StageBadge, StatCard } from "@/components/ui";
import { formatDate, rupiah, todayIso } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [leads, campaigns, opps, tasks, interactions] = await Promise.all([
    loadLeads(), loadCampaigns(), loadOpportunities(), loadTasks(), loadInteractions(),
  ]);
  const today = todayIso();
  const thisMonth = today.slice(0, 7);

  const leadsBulanIni = leads.filter((l) => l.enteredAt.startsWith(thisMonth));
  const belumDihubungi = leads.filter((l) => !l.firstContactAt && l.stage !== "menang" && l.stage !== "kalah");
  const pipelineAktif = opps.filter((o) => o.stage !== "menang" && o.stage !== "kalah");
  const nilaiPipeline = pipelineAktif.reduce((s, o) => s + o.value, 0);
  const closingBulanIni = opps.filter((o) => o.stage === "menang" && o.closeDate.startsWith(thisMonth));
  const nilaiClosing = closingBulanIni.reduce((s, o) => s + o.value, 0);
  const totalBiaya = campaigns.reduce((s, c) => s + c.spent, 0);
  const biayaPerLead = leads.length ? Math.round(totalBiaya / leads.length) : 0;
  const tugasHariIni = tasks.filter((t) => t.status === "terbuka" && t.dueDate <= today);
  const funnelRows = funnel(leads);
  const perKanal = new Map<string, number>();
  for (const l of leads) perKanal.set(l.channel, (perKanal.get(l.channel) ?? 0) + 1);
  const kanalTerbaik = [...perKanal.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const aktivitasTerakhir = [...interactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <div>
      <PageTitle
        title="Dashboard"
        sub="Sehatkah pemasaran kita minggu ini? Semua angka dihitung dari data lead, kampanye, dan sales di database."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Lead masuk bulan ini" value={leadsBulanIni.length} sub={`Total database: ${leads.length} lead`} />
        <StatCard tone="red" label="Lead belum dihubungi" value={belumDihubungi.length} sub={belumDihubungi.length ? "Paling lama menunggu harus dihubungi dulu" : "Semua lead sudah dihubungi"} />
        <StatCard tone="green" label="Pipeline aktif" value={pipelineAktif.length} sub={rupiah(nilaiPipeline)} />
        <StatCard tone="orange" label="Closing bulan ini" value={closingBulanIni.length} sub={rupiah(nilaiClosing)} />
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Biaya per lead" value={rupiah(biayaPerLead)} sub={`Total biaya kampanye ${rupiah(totalBiaya)}`} />
        <StatCard tone="green" label="Database bertumbuh" value={leads.length} sub={`+${leadsBulanIni.length} bulan ini`} />
        <StatCard tone="orange" label="Tugas follow-up hari ini" value={tugasHariIni.length} sub={tugasHariIni.filter((t) => t.overdue).length ? `${tugasHariIni.filter((t) => t.overdue).length} sudah terlambat` : "Tidak ada yang terlambat"} />
        <StatCard tone="red" label="Lead panas" value={leads.filter((l) => l.score === "panas" && l.stage !== "menang").length} sub="Skor panas, belum closing" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Lead belum dihubungi</h2>
          {belumDihubungi.length === 0 && <p className="text-sm text-slate-500">Tidak ada lead yang menunggu.</p>}
          <ul className="divide-y divide-slate-100">
            {belumDihubungi.map((l) => (
              <li key={l.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link href={`/lead/${l.id}`} className="font-bold text-blue-800 hover:underline">
                      {l.contactName} — {l.company}
                    </Link>
                    <p className="text-sm text-slate-500">
                      {l.channel} • masuk {formatDate(l.enteredAt)} • menunggu {l.daysWaiting ?? 0} hari
                    </p>
                    <p className="text-sm text-slate-600">{l.need}</p>
                  </div>
                  <ScoreBadge score={l.score} />
                </div>
                {l.daysWaiting !== null && l.daysWaiting >= 1 && (
                  <p className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">
                    Lewat batas 1 hari — hubungi hari ini
                  </p>
                )}
              </li>
            ))}
          </ul>
          <Link href="/lead" className="mt-4 inline-block text-sm font-semibold text-blue-800 underline">
            Lihat semua lead →
          </Link>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Corong bulan ini</h2>
          <ul className="space-y-2">
            {funnelRows.map((f) => (
              <li key={f.label}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{f.label}</span>
                  <span className="text-slate-500">
                    {f.count} lead • {f.pct}%
                  </span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-800" style={{ width: `${f.pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <h2 className="mt-6 mb-3 text-lg font-bold">Kanal terbaik minggu ini</h2>
          <ul className="space-y-2 text-sm">
            {kanalTerbaik.map(([nama, jumlah]) => (
              <li key={nama} className="flex justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="font-semibold">{nama}</span>
                <span className="text-slate-500">{jumlah} lead</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Tugas hari ini</h2>
          {tugasHariIni.length === 0 && <p className="text-sm text-slate-500">Tidak ada tugas jatuh tempo hari ini.</p>}
          <ul className="space-y-2 text-sm">
            {tugasHariIni.map((t) => (
              <li key={t.id} className={`rounded-xl px-3 py-2 ${t.overdue ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"}`}>
                <Link href={`/lead/${t.leadId}`} className="font-bold hover:underline">
                  {t.contactName}
                </Link>{" "}
                — {t.title} ({t.owner}, jatuh tempo {formatDate(t.dueDate)})
              </li>
            ))}
          </ul>
          <Link href="/crm/tugas" className="mt-4 inline-block text-sm font-semibold text-blue-800 underline">
            Lihat semua tugas →
          </Link>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Aktivitas terakhir tim</h2>
          <ul className="space-y-2 text-sm">
            {aktivitasTerakhir.map((a) => (
              <li key={a.id} className="border-b border-slate-100 pb-2 last:border-0">
                <strong>{a.contactName}</strong> — {a.result}
                <p className="text-xs text-slate-500">
                  {a.kind === "wa" ? "WhatsApp" : a.kind === "telepon" ? "Telepon" : a.kind === "kunjungan" ? "Kunjungan" : a.kind} • {a.by} • {formatDate(a.date)}
                </p>
              </li>
            ))}
          </ul>
          <Link href="/crm" className="mt-4 inline-block text-sm font-semibold text-blue-800 underline">
            Buka CRM →
          </Link>
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="mb-2 text-lg font-bold">Pipeline aktif</h2>
        {pipelineAktif.length === 0 && <p className="text-sm text-slate-500">Tidak ada peluang aktif.</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-2">Peluang</th>
                <th className="py-2 pr-2">Tahap</th>
                <th className="py-2 pr-2">Nilai</th>
                <th className="py-2">Perkiraan closing</th>
              </tr>
            </thead>
            <tbody>
              {pipelineAktif.map((o) => (
                <tr key={o.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-2 font-semibold">
                    <Link href={`/sales/${o.id}`} className="text-blue-800 hover:underline">
                      {o.contactName}
                    </Link>{" "}
                    <span className="font-normal text-slate-500">({o.company})</span>
                  </td>
                  <td className="py-2 pr-2">
                    <StageBadge stage={o.stage} />
                  </td>
                  <td className="py-2 pr-2">{rupiah(o.value)}</td>
                  <td className="py-2">{formatDate(o.estCloseDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link href="/sales" className="mt-3 inline-block text-sm font-semibold text-blue-800 underline">
          Buka pipeline sales →
        </Link>
      </Card>
    </div>
  );
}
