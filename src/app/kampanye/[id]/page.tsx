import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAuditLogs, loadCampaigns, loadCampaignExpenses, loadLeads, loadUsers } from "@/lib/data";
import { ActorReasonFields, AuditHistory, ReversalModal } from "@/components/ReversalModal";
import { Card, PageTitle, StatCard, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";
import { addExpenseAction, correctExpense, deleteCampaign, resumeCampaign, stopCampaign } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function KampanyeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const campaignId = Number(id);
  const [campaigns, expenses, leads, users, auditLogs] = await Promise.all([
    loadCampaigns(), loadCampaignExpenses(campaignId), loadLeads(), loadUsers(), loadAuditLogs(),
  ]);
  const campaign = campaigns.find((c) => c.id === campaignId);
  if (!campaign) notFound();
  const campLeads = leads.filter((l) => l.campaign === campaign.name);
  const biayaPerLead = campLeads.length ? Math.round(campaign.spent / campLeads.length) : 0;
  const biayaPerClosing = campaign.closingCount ? Math.round(campaign.spent / campaign.closingCount) : 0;
  const campAudit = auditLogs.filter(
    (a) =>
      (a.entity === "kampanye" && a.entityId === campaign.id) ||
      (a.entity === "biaya" && expenses.some((e) => e.id === a.entityId)),
  );
  const belumBerdampak = campaign.leadCount === 0 && expenses.length === 0;

  return (
    <div>
      <PageTitle title={campaign.name} sub={`${campaign.goal} • Kanal: ${campaign.channels || "—"} • Kode: ${campaign.code || "—"}`} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${campaign.status === "berjalan" ? "bg-emerald-100 text-emerald-900" : campaign.status === "dihentikan" ? "bg-red-100 text-red-800" : "bg-slate-200 text-slate-600"}`}>
          {campaign.status === "berjalan" ? "Berjalan" : campaign.status === "dihentikan" ? "DIHENTIKAN" : campaign.status === "draf" ? "Draf" : "Selesai"}
        </span>
        {campaign.status !== "dihentikan" ? (
          <ReversalModal
            title="Hentikan kampanye"
            buttonLabel="Hentikan"
            action={stopCampaign}
            hidden={{ campaignId: campaign.id }}
            summary={<>Kampanye berhenti: biaya baru tidak bisa dicatat lagi. Seluruh history lead, biaya, closing, dan rapot tetap terbaca — tidak ada yang dihapus.</>}
          >
            <ActorReasonFields users={users} reasonLabel="Alasan menghentikan (wajib)" reasonPlaceholder="mis. Anggaran habis / musim promo selesai" />
          </ReversalModal>
        ) : (
          <ReversalModal
            title="Jalankan lagi kampanye"
            buttonLabel="Jalankan lagi"
            action={resumeCampaign}
            hidden={{ campaignId: campaign.id }}
            summary={<>Kampanye berjalan lagi dan biaya baru bisa dicatat. Penghentian sebelumnya tetap terbaca di audit log.</>}
          >
            <ActorReasonFields users={users} reasonLabel="Alasan menjalankan lagi (wajib)" />
          </ReversalModal>
        )}
        {belumBerdampak && (
          <ReversalModal
            title="Hapus kampanye"
            buttonLabel="Hapus"
            action={deleteCampaign}
            hidden={{ campaignId: campaign.id }}
            summary={<>Kampanye ini belum berdampak apa-apa (belum ada lead, belum ada biaya), jadi boleh dihapus beneran. Kampanye yang sudah berdampak hanya bisa dihentikan.</>}
          >
            <ActorReasonFields users={users} reasonLabel="Alasan menghapus (wajib)" reasonPlaceholder="mis. Salah buat / dobel" />
          </ReversalModal>
        )}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Biaya nyata" value={rupiah(campaign.spent)} sub={`Anggaran ${rupiah(campaign.budget)}`} />
        <StatCard tone="green" label="Lead masuk" value={campaign.leadCount} sub={`Target ${campaign.targetLeads}`} />
        <StatCard tone="orange" label="Biaya per lead" value={rupiah(biayaPerLead)} sub="Total biaya dibagi lead masuk" />
        <StatCard tone="blue" label="Biaya per closing" value={campaign.closingCount ? rupiah(biayaPerClosing) : "—"} sub={`${campaign.closingCount} closing (target ${campaign.targetClosings}) • nilai ${rupiah(campaign.closingValue)} dari target ${rupiah(campaign.targetValue)} • ROAS ${campaign.spent ? campaign.roas.toFixed(2).replace(".", ",") + "x" : "—"}`} />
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
                  {e.kind === "koreksi" && (
                    <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">KOREKSI</span>
                  )}
                  <span className="block text-xs text-slate-500">
                    {e.kind} • {formatDate(e.date)}
                    {e.kind === "koreksi" && e.snapshotAmount != null
                      ? ` • terhubung biaya asal #${e.correctionOfId} (snapshot ${rupiah(e.snapshotAmount)})`
                      : ""}
                    {e.kind !== "koreksi" && e.correctedTotal > 0
                      ? ` • sudah dikoreksi ${rupiah(e.correctedTotal)}, sisa ${rupiah(e.remaining)}`
                      : ""}
                  </span>
                  {e.kind !== "koreksi" && e.remaining > 0 && (
                    <span className="mt-1 block">
                      <ReversalModal
                        title="Koreksi biaya kampanye"
                        buttonLabel="Koreksi"
                        action={correctExpense}
                        hidden={{ expenseId: e.id }}
                        summary={<>Dokumen koreksi bertanggal hari ini, terhubung ke biaya asal {rupiah(e.amount)} (sisa boleh dikoreksi {rupiah(e.remaining)}). Baris asal tidak diubah/dihapus; rapot terpakai &amp; ROAS berkurang satu kali sebesar jumlah koreksi.</>}
                      >
                        <div>
                          <label className={labelCls} htmlFor={`correctionAmount-${e.id}`}>Jumlah koreksi (Rp)</label>
                          <input id={`correctionAmount-${e.id}`} name="amount" type="number" min="1" max={e.remaining} required defaultValue={e.remaining} className={inputCls} />
                        </div>
                        <ActorReasonFields users={users} reasonLabel="Alasan koreksi (wajib)" reasonPlaceholder="mis. Salah catat, seharusnya separuh" />
                      </ReversalModal>
                    </span>
                  )}
                </span>
                <span className={`shrink-0 font-semibold ${e.amount < 0 ? "text-red-700" : ""}`}>{rupiah(e.amount)}</span>
              </li>
            ))}
          </ul>
          {campaign.status === "dihentikan" ? (
            <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-500">
              Kampanye dihentikan — biaya baru tidak dicatat. Koreksi biaya lama tetap bisa lewat tombol Koreksi.
            </p>
          ) : (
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
          )}
          <AuditHistory entries={campAudit} />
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
