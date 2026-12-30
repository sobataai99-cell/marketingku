import Link from "next/link";
import { loadCampaigns } from "@/lib/data";
import { Card, PageTitle, StatCard, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";
import { addCampaignAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function KampanyePage() {
  const campaigns = await loadCampaigns();
  const totalBudget = campaigns.reduce((s, c) => s + c.budget, 0);
  const totalSpent = campaigns.reduce((s, c) => s + c.spent, 0);
  const totalLeads = campaigns.reduce((s, c) => s + c.leadCount, 0);
  const totalClosing = campaigns.reduce((s, c) => s + c.closingCount, 0);

  return (
    <div>
      <PageTitle
        title="Kampanye"
        sub="Setiap aktivitas marketing dicatat sebagai kampanye — wadah penghubung antara uang yang dikeluarkan dan lead yang masuk."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Kampanye" value={campaigns.length} sub={`${campaigns.filter((c) => c.status === "berjalan").length} sedang berjalan`} />
        <StatCard tone="orange" label="Biaya nyata" value={rupiah(totalSpent)} sub={`dari anggaran ${rupiah(totalBudget)}`} />
        <StatCard tone="green" label="Lead dari kampanye" value={totalLeads} sub={`Biaya per lead ${totalLeads ? rupiah(Math.round(totalSpent / totalLeads)) : "—"}`} />
        <StatCard tone="blue" label="Closing dari kampanye" value={totalClosing} sub="Lead yang sudah menang" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {campaigns.map((c) => (
          <Card key={c.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link href={`/kampanye/${c.id}`} className="text-lg font-bold text-blue-800 hover:underline">
                  {c.name}
                </Link>
                <p className="text-sm text-slate-500">{c.goal}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${c.status === "berjalan" ? "bg-emerald-100 text-emerald-900" : c.status === "dihentikan" ? "bg-red-100 text-red-800" : "bg-slate-200 text-slate-600"}`}>
                {c.status === "berjalan" ? "Berjalan" : c.status === "dihentikan" ? "DIHENTIKAN" : c.status === "draf" ? "Draf" : "Selesai"}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-slate-500">Kanal</dt>
              <dd className="font-semibold">{c.channels || "—"}</dd>
              <dt className="text-slate-500">Kode / QR</dt>
              <dd className="font-semibold">{c.code || "—"}</dd>
              <dt className="text-slate-500">Jadwal</dt>
              <dd className="font-semibold">
                {formatDate(c.startDate)} – {formatDate(c.endDate)}
              </dd>
              <dt className="text-slate-500">Biaya nyata</dt>
              <dd className="font-semibold">{rupiah(c.spent)} <span className="font-normal text-slate-500">/ anggaran {rupiah(c.budget)}</span></dd>
              <dt className="text-slate-500">Lead masuk</dt>
              <dd className="font-semibold">
                {c.leadCount} <span className="font-normal text-slate-500">(target {c.targetLeads})</span>
              </dd>
              <dt className="text-slate-500">Closing</dt>
              <dd className="font-semibold">
                {c.closingCount} <span className="font-normal text-slate-500">(target {c.targetClosings} • nilai {rupiah(c.closingValue)} dari target {rupiah(c.targetValue)})</span>
              </dd>
            </dl>
            <Link href={`/kampanye/${c.id}`} className="mt-3 inline-block text-sm font-semibold text-blue-800 underline">
              Buka detail &amp; biaya →
            </Link>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <h2 className="mb-3 text-lg font-bold">Tambah kampanye baru</h2>
        <form action={addCampaignAction} className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="name">Nama kampanye</label>
            <input id="name" name="name" required className={inputCls} placeholder="mis. Promo Box Lebaran" />
          </div>
          <div>
            <label className={labelCls} htmlFor="goal">Tujuan</label>
            <input id="goal" name="goal" className={inputCls} placeholder="mis. Cari 200 lead toko roti di Jawa Timur" />
          </div>
          <div>
            <label className={labelCls} htmlFor="channels">Kanal (pisah koma)</label>
            <input id="channels" name="channels" className={inputCls} placeholder="Instagram, WhatsApp" />
          </div>
          <div>
            <label className={labelCls} htmlFor="code">Kode unik / QR</label>
            <input id="code" name="code" className={inputCls} placeholder="mis. LEBARAN26" />
          </div>
          <div>
            <label className={labelCls} htmlFor="startDate">Tanggal mulai</label>
            <input id="startDate" name="startDate" type="date" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="endDate">Tanggal selesai</label>
            <input id="endDate" name="endDate" type="date" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="budget">Anggaran (Rp)</label>
            <input id="budget" name="budget" type="number" min="0" className={inputCls} placeholder="5000000" />
          </div>
          <div>
            <label className={labelCls} htmlFor="targetLeads">Target lead</label>
            <input id="targetLeads" name="targetLeads" type="number" min="0" className={inputCls} placeholder="200" />
          </div>
          <div>
            <label className={labelCls} htmlFor="targetClosings">Target closing</label>
            <input id="targetClosings" name="targetClosings" type="number" min="0" className={inputCls} placeholder="20" />
          </div>
          <div>
            <label className={labelCls} htmlFor="targetValue">Target nilai penjualan (Rp)</label>
            <input id="targetValue" name="targetValue" type="number" min="0" className={inputCls} placeholder="150000000" />
          </div>
          <div className="sm:col-span-2">
            <SubmitButton label="Simpan kampanye" />
          </div>
        </form>
        <p className="mt-3 text-xs text-slate-500">
          Trik penghubung kanal offline (blueprint hal. 5): setiap kampanye cetak / offline mendapat kode unik
          dan QR sendiri. Calon pelanggan yang menyebut kode itu saat chat tercatat berasal dari kampanye ini.
        </p>
      </Card>

      <p className="mt-4 text-sm text-slate-500">
        <Link href="/kanal" className="font-semibold text-blue-800 underline">
          Lihat daftar kanal &amp; sinkronisasi →
        </Link>{" "}
        — kanal mana yang menyumbang lead ke kampanye ini.
      </p>
    </div>
  );
}
