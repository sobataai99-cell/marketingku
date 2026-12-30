import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAuditLogs, loadLeadDetail, loadMasters, loadOpportunities, loadQuotes, loadUsers } from "@/lib/data";
import { ActorReasonFields, AuditHistory, ReversalModal } from "@/components/ReversalModal";
import { Card, PageTitle, StageBadge, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";
import { addQuoteAction, updateOpportunity, updateOpportunityAction, updateQuoteStatus, updateQuoteStatusAction } from "@/app/actions";

export const dynamic = "force-dynamic";

const QUOTE_STATUS_LABEL: Record<string, string> = {
  draf: "Draf",
  dikirim: "Dikirim",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

export default async function OpportunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const oppId = Number(id);
  const [opps, quotes, masters, users, auditLogs] = await Promise.all([
    loadOpportunities(), loadQuotes(), loadMasters(), loadUsers(), loadAuditLogs(),
  ]);
  const opp = opps.find((o) => o.id === oppId);
  if (!opp) notFound();
  const oppQuotes = quotes.filter((q) => q.opportunityId === oppId);
  const detail = await loadLeadDetail(opp.leadId);
  const oppAudit = auditLogs.filter(
    (a) =>
      (a.entity === "peluang" && a.entityId === opp.id) ||
      (a.entity === "penawaran" && oppQuotes.some((q) => q.id === a.entityId)),
  );

  return (
    <div>
      <PageTitle
        title={`Peluang — ${opp.contactName}`}
        sub={`${opp.company} • Diterima dari ${opp.handedBy} pada ${formatDate(opp.handedAt)} • Sales: ${opp.owner}`}
      />

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Status peluang</h2>
          <p className="mb-2"><StageBadge stage={opp.stage} /></p>
          <dl className="space-y-1 text-sm">
            <dt className="text-slate-500">Nilai peluang</dt>
            <dd className="font-semibold">{rupiah(opp.value)}</dd>
            <dt className="text-slate-500">Perkiraan closing</dt>
            <dd className="font-semibold">{formatDate(opp.estCloseDate)}</dd>
            {opp.closeDate && (
              <>
                <dt className="text-slate-500">Tanggal closing</dt>
                <dd className="font-semibold">{formatDate(opp.closeDate)}</dd>
              </>
            )}
            <dt className="text-slate-500">Penawaran</dt>
            <dd className="font-semibold">{opp.quoteCount} penawaran • status terakhir: {opp.latestQuoteStatus}</dd>
          </dl>
          {detail && (
            <p className="mt-3 text-sm">
              <Link href={`/lead/${detail.lead.id}`} className="font-semibold text-blue-800 underline">
                Buka kartu lead &amp; riwayat CRM →
              </Link>
            </p>
          )}
          {(opp.stage === "menang" || opp.stage === "kalah") && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <ReversalModal
                title={opp.stage === "menang" ? "Koreksi closing — buka lagi / jadikan kalah" : "Koreksi — buka lagi peluang kalah"}
                buttonLabel="Koreksi / Buka lagi"
                action={updateOpportunity}
                hidden={{ opportunityId: opp.id, value: opp.value, estCloseDate: opp.estCloseDate }}
                summary={
                  opp.stage === "menang" ? (
                    <>Yang berbalik satu kali: closing sales −{rupiah(opp.value)}, counter menang &amp; omzet kampanye berkurang, target &amp; ROAS menyesuaikan. Tahap lead ikut dibuka lagi. History tetap terbaca.</>
                  ) : (
                    <>Peluang dibuka lagi ke pipeline dan tahap lead ikut kembali aktif. History kalah tetap terbaca di audit log.</>
                  )
                }
              >
                <div>
                  <label className={labelCls} htmlFor="reversalStage">Tahap tujuan</label>
                  <select id="reversalStage" name="stage" className={inputCls} defaultValue="negosiasi">
                    <option value="negosiasi">Negosiasi (dibuka lagi)</option>
                    <option value="penawaran">Penawaran (dibuka lagi)</option>
                    {opp.stage === "menang" && <option value="kalah">Closing — Kalah (batal menang)</option>}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="reversalLossReason">Alasan tidak jadi (bila jadi kalah)</label>
                  <select id="reversalLossReason" name="lossReasonId" className={inputCls} defaultValue="">
                    <option value="">— Tidak ada —</option>
                    {masters.lossReasons.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <ActorReasonFields users={users} reasonPlaceholder="mis. Pelanggan batal, closing salah catat" />
              </ReversalModal>
            </div>
          )}
          <AuditHistory entries={oppAudit} />
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold">Perbarui peluang</h2>
          <form action={updateOpportunityAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="opportunityId" value={opp.id} />
            <div>
              <label className={labelCls} htmlFor="stage">Pindah tahap</label>
              <select id="stage" name="stage" defaultValue={opp.stage} className={inputCls}>
                <option value="baru">Baru diterima</option>
                <option value="penawaran">Penawaran</option>
                <option value="negosiasi">Negosiasi</option>
                <option value="menang">Closing — Menang</option>
                <option value="kalah">Closing — Kalah</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="value">Nilai (Rp)</label>
              <input id="value" name="value" type="number" min="0" defaultValue={opp.value} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="estCloseDate">Perkiraan tanggal closing</label>
              <input id="estCloseDate" name="estCloseDate" type="date" defaultValue={opp.estCloseDate} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="lossReasonId">Alasan tidak jadi (wajib bila kalah)</label>
              <select id="lossReasonId" name="lossReasonId" className={inputCls} defaultValue={opp.lossReasonId || ""}>
                <option value="">— Tidak ada —</option>
                {masters.lossReasons.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="lossNote">Catatan alasan / negosiasi</label>
              <input id="lossNote" name="lossNote" defaultValue={opp.lossNote} className={inputCls} placeholder="mis. Revisi harga sekali, pelanggan minta waktu" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton label="Simpan perubahan" />
            </div>
          </form>
          <p className="mt-3 text-xs text-slate-500">
            Memindah ke Menang / Kalah sekaligus memindah tahap lead-nya dan mencatat tanggal closing hari ini.
            Alasan tidak jadi yang terkumpul menjadi bahan evaluasi marketing dan produk.
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Penawaran (versi-berversi)</h2>
        {oppQuotes.length === 0 && <p className="text-sm text-slate-500">Belum ada penawaran untuk peluang ini.</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-2">Penawaran</th>
                <th className="py-2 pr-2">Nilai</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 pr-2">Tanggal</th>
                <th className="py-2">Ubah status</th>
              </tr>
            </thead>
            <tbody>
              {oppQuotes.map((q) => (
                <tr key={q.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-2">
                    <strong>{q.title}</strong>
                    <span className="block text-xs text-slate-500">v{q.version} • {q.detail}</span>
                  </td>
                  <td className="py-2 pr-2 font-semibold">{rupiah(q.amount)}</td>
                  <td className="py-2 pr-2">{QUOTE_STATUS_LABEL[q.status] ?? q.status}</td>
                  <td className="py-2 pr-2">{formatDate(q.date)}</td>
                  <td className="py-2">
                    <form action={updateQuoteStatusAction} className="flex gap-2">
                      <input type="hidden" name="quoteId" value={q.id} />
                      <select name="status" defaultValue={q.status} className="rounded-lg border border-slate-300 px-2 py-1 text-xs">
                        <option value="draf">Draf</option>
                        <option value="dikirim">Dikirim</option>
                        <option value="disetujui">Disetujui</option>
                        <option value="ditolak">Ditolak</option>
                      </select>
                      <button type="submit" className="rounded-lg bg-blue-800 px-2 py-1 text-xs font-semibold text-white">Simpan</button>
                    </form>
                    {q.status === "disetujui" && (
                      <div className="mt-1">
                        <ReversalModal
                          title="Koreksi penawaran — ditolak pelanggan"
                          buttonLabel="Koreksi: ditolak"
                          action={updateQuoteStatus}
                          hidden={{ quoteId: q.id, status: "ditolak" }}
                          summary={<>Penawaran {rupiah(q.amount)} yang sudah disetujui menjadi ditolak. Nilai peluang kembali ke nilai sebelum penawaran ini disetujui, konsisten di pipeline, closing, kampanye, dan laporan.</>}
                        >
                          <ActorReasonFields users={users} reasonPlaceholder="mis. Pelanggan menolak harga final" />
                        </ReversalModal>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form action={addQuoteAction} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <input type="hidden" name="opportunityId" value={opp.id} />
          <div>
            <label className={labelCls} htmlFor="title">Judul penawaran</label>
            <input id="title" name="title" required className={inputCls} placeholder={`Penawaran v${oppQuotes.length + 1}`} />
          </div>
          <div>
            <label className={labelCls} htmlFor="amount">Nilai (Rp)</label>
            <input id="amount" name="amount" type="number" min="1" required className={inputCls} placeholder="9000000" />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls} htmlFor="detail">Rincian</label>
            <input id="detail" name="detail" className={inputCls} placeholder="mis. Box premium laminasi doff, 300 pcs per bulan" />
          </div>
          <div className="sm:col-span-2">
            <SubmitButton label="Tambah penawaran (versi baru)" />
          </div>
        </form>
      </Card>

      <p className="mt-4 text-sm">
        <Link href="/sales" className="font-semibold text-blue-800 underline">← Kembali ke pipeline</Link>
      </p>
    </div>
  );
}
