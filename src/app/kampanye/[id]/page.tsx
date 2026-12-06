import Link from "next/link";
import { notFound } from "next/navigation";
import { loadCampaigns, loadCampaignExpenses, loadLeads } from "@/lib/data";
import { Card, PageTitle, StatCard, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";
import { addExpenseAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function KampanyeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaignId = Number(id);
  const [campaigns, expenses, leads] = await Promise.all([
    loadCampaigns(), loadCampaignExpenses(campaignId), loadLeads(),
  ]);
  const campaign = campaigns.find((c) => c.id === campaignId);
  if (!campaign) notFound();
  const campLeads = leads.filter((l) => l.campaign === campaign.name);
  const biayaPerLead = campLeads.length ? Math.round(campaign.spent / campLeads.length) : 0;
  const biayaPerClosing = campaign.closingCount ? Math.round(campaign.spent / campaign.closingCount) : 0;

  return (
    <div>
      <PageTitle title={campaign.name} sub={`${campaign.goal} • Kanal: ${campaign.channels || "—"} • Kode: ${campaign.code || "—"}`} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Biaya nyata" value={rupiah(campaign.spent)} sub={`Anggaran ${rupiah(campaign.budget)}`} />
        <StatCard tone="green" label="Lead masuk" value={campaign.leadCount} sub={`Target ${campaign.targetLeads}`} />
        <StatCard tone="orange" label="Biaya per lead" value={rupiah(biayaPerLead)} sub="Total biaya dibagi lead masuk" />
        <StatCard tone="blue" label="Biaya per closing" value={campaign.closingCount ? rupiah(biayaPerClosing) : "—"} sub={`${campaign.closingCount} closing • nilai ${rupiah(campaign.closingValue)}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Biaya kampanye (per pengeluaran)</h2>
          {expenses.length === 0 && <p className="text-sm text-slate-500">Belum ada biaya yang dicatat.</p>}
          <ul className="divide-y divide-slate-100">
            {expenses.map((e) => (
              <li key={e.id} className="flex justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0">
                <span>
                  <strong>{e.note || e.kind}</strong>
                  <span className="block text-xs text-slate-500">
                    {e.kind} • {formatDate(e.date)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold">{rupiah(e.amount)}</span>
              </li>
            ))}
          </ul>
          <form action={addExpenseAction} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <input type="hidden" name="campaignId" value={campaign.id} />
            <div>
              <label className={labelCls} htmlFor="kind">Jenis biaya</label>
              <select id="kind" name="kind" className={inputCls} defaultValue="iklan">
                <option value="iklan">Iklan</option>
                <option value="cetak">Cetak</option>
                <option value="event">Event</option>
                <option value="lain">Lainnya</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="amount">Jumlah (Rp)</label>
              <input id="amount" name="amount" type="number" min="1" required className={inputCls} placeholder="2500000" />
            </div>
            <div>
              <label className={labelCls} htmlFor="note">Keterangan</label>
              <input id="note" name="note" className={inputCls} placeholder="mis. Iklan Instagram" />
            </div>
            <div>
              <label className={labelCls} htmlFor="date">Tanggal</label>
              <input id="date" name="date" type="date" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton label="Catat biaya" />
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Lead dari kampanye ini</h2>
          {campLeads.length === 0 && <p className="text-sm text-slate-500">Belum ada lead dari kampanye ini.</p>}
          <ul className="divide-y divide-slate-100">
            {campLeads.map((l) => (
              <li key={l.id} className="py-2 text-sm first:pt-0 last:pb-0">
                <Link href={`/lead/${l.id}`} className="font-bold text-blue-800 hover:underline">
                  {l.contactName} — {l.company}
                </Link>
                <p className="text-xs text-slate-500">
                  {l.channel} • {l.score} • {l.stage} • masuk {formatDate(l.enteredAt)}
                </p>
              </li>
            ))}
          </ul>
          <Link href="/lead" className="mt-4 inline-block text-sm font-semibold text-blue-800 underline">
            Lihat semua lead →
          </Link>
        </Card>
      </div>

      <p className="mt-4 text-sm">
        <Link href="/kampanye" className="font-semibold text-blue-800 underline">
          ← Kembali ke daftar kampanye
        </Link>
      </p>
    </div>
  );
}
