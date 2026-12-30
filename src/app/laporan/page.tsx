import Link from "next/link";
import { loadCampaigns, loadLeads, loadOpportunities, funnel } from "@/lib/data";
import { Card, PageTitle, StatCard, btnGhost } from "@/components/ui";
import { rupiah } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LaporanPage() {
  const [leads, campaigns, opps] = await Promise.all([
    loadLeads(), loadCampaigns(), loadOpportunities(),
  ]);
  const totalBiaya = campaigns.reduce((s, c) => s + c.spent, 0);
  const biayaPerLead = leads.length ? Math.round(totalBiaya / leads.length) : 0;
  const menang = opps.filter((o) => o.stage === "menang");
  const biayaPerClosing = menang.length ? Math.round(totalBiaya / menang.length) : 0;
  const funnelRows = funnel(leads);

  // Kinerja kanal: lead, closing, nilai, biaya per lead.
  const kanalRows = new Map<string, { leads: number; closing: number; nilai: number; biaya: number }>();
  for (const l of leads) {
    const r = kanalRows.get(l.channel) ?? { leads: 0, closing: 0, nilai: 0, biaya: 0 };
    r.leads++;
    if (l.stage === "menang") { r.closing++; r.nilai += l.closingValue; }
    kanalRows.set(l.channel, r);
  }
  for (const c of campaigns) {
    for (const nama of c.channels.split(",").map((x) => x.trim()).filter(Boolean)) {
      const r = kanalRows.get(nama);
      if (r) r.biaya += c.spent; // biaya kampanye dicatat per kanal kampanye (sederhana, Tahap 1)
    }
  }

  // Kecepatan respons: rata-rata hari dari lead masuk sampai pertama dihubungi.
  const responded = leads.filter((l) => l.firstContactAt);
  const avgResponse = responded.length
    ? (responded.reduce((s, l) => {
        const a = new Date(l.enteredAt + "T00:00:00").getTime();
        const b = new Date(l.firstContactAt + "T00:00:00").getTime();
        return s + Math.round((b - a) / 86_400_000);
      }, 0) / responded.length).toFixed(1)
    : "—";

  // Kinerja sales per orang.
  const salesRows = new Map<string, { diterima: number; closing: number; nilai: number }>();
  for (const o of opps) {
    const r = salesRows.get(o.owner) ?? { diterima: 0, closing: 0, nilai: 0 };
    r.diterima++;
    if (o.stage === "menang") { r.closing++; r.nilai += o.value; }
    salesRows.set(o.owner, r);
  }

  return (
    <div>
      <PageTitle
        title="Laporan"
        sub="Setiap rupiah marketing harus terlihat hasilnya. Semua laporan bisa disaring per periode, kanal, kampanye, wilayah, produk, dan orang — dan diekspor ke spreadsheet."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Biaya per lead" value={rupiah(biayaPerLead)} sub={`Total biaya ${rupiah(totalBiaya)} / ${leads.length} lead`} />
        <StatCard tone="green" label="Biaya per closing" value={menang.length ? rupiah(biayaPerClosing) : "—"} sub={`${menang.length} closing`} />
        <StatCard tone="orange" label="Kecepatan respons" value={`${avgResponse} hari`} sub="Rata-rata lead menunggu sampai dihubungi" />
        <StatCard tone="blue" label="Nilai closing" value={rupiah(menang.reduce((s, o) => s + o.value, 0))} sub={`${menang.length} peluang menang`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Kinerja kanal</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-2">Kanal</th>
                  <th className="py-2 pr-2">Lead</th>
                  <th className="py-2 pr-2">Closing</th>
                  <th className="py-2">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {[...kanalRows.entries()].sort((a, b) => b[1].leads - a[1].leads).map(([nama, r]) => (
                  <tr key={nama} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-2 font-semibold">{nama}</td>
                    <td className="py-2 pr-2">{r.leads}</td>
                    <td className="py-2 pr-2">{r.closing}</td>
                    <td className="py-2">{rupiah(r.nilai)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Corong konversi</h2>
          <ul className="space-y-2">
            {funnelRows.map((f) => (
              <li key={f.label}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{f.label}</span>
                  <span className="text-slate-500">{f.count} lead • {f.pct}%</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-800" style={{ width: `${f.pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Di tahap mana lead paling banyak hilang: tidak dihubungi, tidak tertarik, kalah harga, atau kalah waktu?
            Jawabannya terlihat dari selisih tiap tingkat corong.
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Kinerja sales</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-2">Sales</th>
                  <th className="py-2 pr-2">Peluang</th>
                  <th className="py-2 pr-2">Closing</th>
                  <th className="py-2">Nilai</th>
                </tr>
              </thead>
              <tbody>
                {[...salesRows.entries()].map(([nama, r]) => (
                  <tr key={nama} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-2 font-semibold">{nama}</td>
                    <td className="py-2 pr-2">{r.diterima}</td>
                    <td className="py-2 pr-2">{r.closing}</td>
                    <td className="py-2">{rupiah(r.nilai)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Ekspor data</h2>
          <p className="mb-3 text-sm text-slate-500">
            Semua angka di laporan bisa ditelusur balik: klik angkanya di halaman masing-masing, terbuka daftar
            lead / peluang di baliknya. Ekspor di bawah ini mengunduh seluruh database lead sebagai CSV —
            data tetap milik perusahaan, tidak terkunci di aplikasi.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/laporan/csv" className={btnGhost}>Unduh database lead (CSV)</Link>
            <Link href="/pertumbuhan" className={btnGhost}>Database Pertumbuhan →</Link>
          </div>
          <h2 className="mt-6 mb-2 text-lg font-bold">Laporan lanjutan (Tahap 3)</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>Alasan tidak jadi — sepuluh alasan terbesar penjualan gagal.</li>
            <li>Pengingat repeat order dan laporan mingguan otomatis untuk pemilik.</li>
            <li>Jembatan data closing ke ERP 4 Pilar / aplikasi keuangan perusahaan.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
