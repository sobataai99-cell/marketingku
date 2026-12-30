import Link from "next/link";
import { notFound } from "next/navigation";
import { loadAuditLogs, loadLeadDetail, loadMasters, loadUsers } from "@/lib/data";
import { ActorReasonFields, AuditHistory, ReversalModal } from "@/components/ReversalModal";
import { Card, PageTitle, ScoreBadge, StageBadge, btnGhost, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, rupiah, waLink } from "@/lib/format";
import { STAGE_LABEL } from "@/lib/seed-data";
import { addInteractionAction, addTaskAction, completeTaskAction, createOpportunityAction, updateLeadScoreAction, updateLeadStageAction, updateLeadStage as updateLeadStageActionResult } from "@/app/actions";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  wa: "WhatsApp", telepon: "Telepon", kunjungan: "Kunjungan", email: "Email", katalog: "Kirim katalog", lain: "Lainnya",
};

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const leadId = Number(id);
  const [detail, masters, users, auditLogs] = await Promise.all([
    loadLeadDetail(leadId), loadMasters(), loadUsers(), loadAuditLogs(),
  ]);
  if (!detail) notFound();
  const { lead, interactions, tasks, opportunities, quotes } = detail;
  const leadAudit = auditLogs.filter(
    (a) =>
      (a.entity === "lead" && a.entityId === lead.id) ||
      (a.entity === "peluang" && opportunities.some((o) => o.id === a.entityId)) ||
      (a.entity === "penawaran" && quotes.some((q) => q.id === a.entityId)),
  );
  const templates = masters.templates.filter((t) => t.channel === "wa");

  return (
    <div>
      <PageTitle title={`${lead.contactName} — ${lead.company}`} sub={`${lead.need} • Masuk ${formatDate(lead.enteredAt)} dari ${lead.channel}${lead.campaign ? ` • kampanye ${lead.campaign}` : ""}`} />

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Identitas</h2>
          <dl className="space-y-1 text-sm">
            <dt className="text-slate-500">Nomor WA</dt>
            <dd className="font-semibold">{lead.wa}</dd>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-semibold">{lead.email || "—"}</dd>
            <dt className="text-slate-500">Wilayah</dt>
            <dd className="font-semibold">{lead.region}</dd>
            <dt className="text-slate-500">Minat</dt>
            <dd className="font-semibold">{lead.interest || "—"}</dd>
            <dt className="text-slate-500">Perkiraan nilai</dt>
            <dd className="font-semibold">{rupiah(lead.estValue)} <span className="font-normal text-slate-500">({lead.estQty} pcs)</span></dd>
            <dt className="text-slate-500">Penanggung jawab</dt>
            <dd className="font-semibold">{lead.owner}</dd>
          </dl>
          <a href={waLink(lead.wa, templates[0]?.body ?? "")} target="_blank" rel="noreferrer" className="mt-4 inline-block rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
            Buka chat WhatsApp →
          </a>
          <p className="mt-2 text-xs text-slate-500">Pesan awal memakai template &quot;{templates[0]?.name ?? "Sapaan lead baru"}&quot; — bisa diganti di Pengaturan.</p>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Status saat ini</h2>
          <p className="mb-2 flex flex-wrap gap-2">
            <StageBadge stage={lead.stage} />
            <ScoreBadge score={lead.score} />
          </p>
          <p className="text-sm text-slate-500">
            {lead.firstContactAt ? `Pertama dihubungi ${formatDate(lead.firstContactAt)}` : "Belum pernah dihubungi"} • {lead.interactionCount} interaksi tercatat
          </p>
          <form action={updateLeadStageAction} className="mt-4 grid gap-3">
            <input type="hidden" name="leadId" value={lead.id} />
            <div>
              <label className={labelCls} htmlFor="stage">Pindah tahap</label>
              <select id="stage" name="stage" defaultValue={lead.stage} className={inputCls}>
                {(Object.keys(STAGE_LABEL) as (keyof typeof STAGE_LABEL)[]).map((s) => (
                  <option key={s} value={s}>{STAGE_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="lossReasonId">Alasan tidak jadi (wajib bila kalah)</label>
              <select id="lossReasonId" name="lossReasonId" className={inputCls} defaultValue={lead.lossReasonId || ""}>
                <option value="">— Tidak ada —</option>
                {masters.lossReasons.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="lossNote">Catatan alasan / negosiasi</label>
              <input id="lossNote" name="lossNote" defaultValue={lead.lossNote} className={inputCls} placeholder="mis. Minta revisi harga, keputusan minggu depan" />
            </div>
            <div>
              <SubmitButton label="Simpan tahap" />
            </div>
          </form>
          <form action={updateLeadScoreAction} className="mt-3 grid gap-3 border-t border-slate-100 pt-3">
            <input type="hidden" name="leadId" value={lead.id} />
            <div>
              <label className={labelCls} htmlFor="score">Koreksi skor (panas / hangat / dingin)</label>
              <select id="score" name="score" defaultValue={lead.score} className={inputCls}>
                <option value="panas">Panas</option>
                <option value="hangat">Hangat</option>
                <option value="dingin">Dingin</option>
              </select>
            </div>
            <div>
              <SubmitButton label="Simpan skor" />
            </div>
          </form>
          {(lead.stage === "menang" || lead.stage === "kalah") && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <ReversalModal
                title={lead.stage === "menang" ? "Koreksi closing — buka lagi / jadikan kalah" : "Koreksi — buka lagi lead kalah"}
                buttonLabel="Koreksi / Buka lagi"
                action={updateLeadStageActionResult}
                hidden={{ leadId: lead.id }}
                summary={
                  lead.stage === "menang" ? (
                    <>Yang berbalik satu kali: counter menang −1, omzet kampanye{lead.campaign ? ` ${lead.campaign}` : ""} −{rupiah(lead.closingValue)}, closing sales &amp; target berkurang, ROAS menyesuaikan. Peluang yang sudah menang ikut dibuka lagi. History tetap terbaca.</>
                  ) : (
                    <>Lead dibuka lagi ke tahap aktif dan peluangnya ikut kembali ke pipeline. History kalah tetap terbaca di audit log.</>
                  )
                }
              >
                <div>
                  <label className={labelCls} htmlFor="reversalStage">Tahap tujuan</label>
                  <select id="reversalStage" name="stage" className={inputCls} defaultValue="negosiasi">
                    <option value="negosiasi">Negosiasi (dibuka lagi)</option>
                    <option value="penawaran">Penawaran (dibuka lagi)</option>
                    <option value="tertarik">Tertarik (dibuka lagi)</option>
                    {lead.stage === "menang" && <option value="kalah">Closing — Kalah (batal menang)</option>}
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
                <ActorReasonFields users={users} reasonPlaceholder="mis. Pelanggan batal order, closing kemarin salah catat" />
              </ReversalModal>
              <AuditHistory entries={leadAudit} />
            </div>
          )}
          {lead.stage !== "menang" && lead.stage !== "kalah" && <AuditHistory entries={leadAudit} />}
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Peluang sales</h2>
          {opportunities.length === 0 && (
            <p className="mb-3 text-sm text-slate-500">
              Belum ada peluang. Lead dinyatakan siap sales bila sudah membalas dan menyatakan minat,
              kebutuhan dan jumlahnya jelas, dan ada perkiraan waktu beli.
            </p>
          )}
          {opportunities.map((o) => (
            <div key={o.id} className="mb-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <Link href={`/sales/${o.id}`} className="font-bold text-blue-800 hover:underline">
                Peluang {rupiah(o.value)}
              </Link>
              <p className="text-xs text-slate-500">
                {STAGE_LABEL[o.stage]} • {o.owner} • perkiraan closing {formatDate(o.estCloseDate)}
              </p>
            </div>
          ))}
          {quotes.length > 0 && (
            <p className="text-sm text-slate-500">{quotes.length} penawaran tercatat untuk peluang ini.</p>
          )}
          {!opportunities.some((o) => o.stage !== "menang" && o.stage !== "kalah") && lead.stage !== "menang" && lead.stage !== "kalah" && (
            <form action={createOpportunityAction} className="mt-3 grid gap-3 border-t border-slate-100 pt-3">
              <input type="hidden" name="leadId" value={lead.id} />
              <input type="hidden" name="handedBy" value={lead.owner} />
              <div>
                <label className={labelCls} htmlFor="value">Nilai peluang (Rp)</label>
                <input id="value" name="value" type="number" min="1" required defaultValue={lead.estValue || undefined} className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="ownerId">Sales yang menerima</label>
                <select id="ownerId" name="ownerId" className={inputCls} defaultValue="">
                  {users.filter((u) => u.role === "Sales" || u.role === "Manager Marketing").map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="estCloseDate">Perkiraan tanggal closing</label>
                <input id="estCloseDate" name="estCloseDate" type="date" className={inputCls} />
              </div>
              <div>
                <SubmitButton label="Serahkan ke sales" />
              </div>
            </form>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Riwayat interaksi</h2>
          {interactions.length === 0 && <p className="text-sm text-slate-500">Belum ada interaksi yang dicatat.</p>}
          <ul className="space-y-3">
            {[...interactions].reverse().map((a) => (
              <li key={a.id} className="border-b border-slate-100 pb-3 last:border-0">
                <p className="text-sm">
                  <strong>{KIND_LABEL[a.kind] ?? a.kind}</strong> • {a.by} • {formatDate(a.date)}
                </p>
                <p className="text-sm text-slate-600">{a.result}</p>
              </li>
            ))}
          </ul>
          <form action={addInteractionAction} className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
            <input type="hidden" name="leadId" value={lead.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="kind">Jenis interaksi</label>
                <select id="kind" name="kind" className={inputCls} defaultValue="wa">
                  <option value="wa">Chat WhatsApp</option>
                  <option value="telepon">Telepon</option>
                  <option value="kunjungan">Kunjungan lapangan</option>
                  <option value="email">Email</option>
                  <option value="katalog">Kirim katalog / sampel</option>
                  <option value="lain">Lainnya</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="byUserId">Oleh siapa</label>
                <select id="byUserId" name="byUserId" className={inputCls} defaultValue="">
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="result">Hasil &amp; langkah berikutnya</label>
              <textarea id="result" name="result" required rows={2} className={inputCls} placeholder="mis. Minta penawaran tertulis, dikirim besok" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="nextDate">Kapan dihubungi lagi? (jadi tugas)</label>
                <input id="nextDate" name="nextDate" type="date" className={inputCls} />
              </div>
              <div>
                <label className={labelCls} htmlFor="nextTitle">Judul tugas follow-up</label>
                <input id="nextTitle" name="nextTitle" className={inputCls} placeholder="mis. Follow-up penawaran" />
              </div>
            </div>
            <div>
              <SubmitButton label="Catat interaksi" />
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Tugas follow-up</h2>
          {tasks.length === 0 && <p className="text-sm text-slate-500">Belum ada tugas untuk lead ini.</p>}
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li key={t.id} className={`flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-sm ${t.status === "selesai" ? "bg-emerald-50 text-emerald-900" : t.overdue ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"}`}>
                <span>
                  <strong>{t.title}</strong>
                  <span className="block text-xs">{t.owner} • jatuh tempo {formatDate(t.dueDate)}{t.overdue ? " • TERLAMBAT" : ""}{t.status === "selesai" ? ` • selesai ${formatDate(t.doneAt)}` : ""}</span>
                </span>
                {t.status === "terbuka" && (
                  <form action={completeTaskAction}>
                    <input type="hidden" name="taskId" value={t.id} />
                    <button type="submit" className="shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-bold text-blue-800 shadow-sm">Selesai</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <form action={addTaskAction} className="mt-4 grid gap-3 border-t border-slate-100 pt-4">
            <input type="hidden" name="leadId" value={lead.id} />
            <div>
              <label className={labelCls} htmlFor="title">Judul tugas</label>
              <input id="title" name="title" required className={inputCls} placeholder="mis. Kirim sampel box kue" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="ownerId2">Penanggung jawab</label>
                <select id="ownerId2" name="ownerId" className={inputCls} defaultValue="">
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="dueDate">Jatuh tempo</label>
                <input id="dueDate" name="dueDate" type="date" required className={inputCls} />
              </div>
            </div>
            <div>
              <SubmitButton label="Tambah tugas" />
            </div>
          </form>
          <p className="mt-4 text-sm">
            <Link href="/crm/tugas" className="font-semibold text-blue-800 underline">Lihat semua tugas tim →</Link>
          </p>
        </Card>
      </div>

      <p className="mt-4 text-sm">
        <Link href="/lead" className={btnGhost}>← Kembali ke daftar lead</Link>
      </p>
    </div>
  );
}
