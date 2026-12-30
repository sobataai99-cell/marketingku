import Link from "next/link";
import { loadCampaigns, loadChannels, loadLeads, loadUsers } from "@/lib/data";
import { Card, PageTitle, ScoreBadge, StageBadge, StatCard, btnGhost, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, rupiah } from "@/lib/format";
import { addLeadAction, importLeadsAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function LeadPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; stage?: string; score?: string; channel?: string }>;
}) {
  const sp = await searchParams;
  const [leads, channels, campaigns, users] = await Promise.all([
    loadLeads(), loadChannels(), loadCampaigns(), loadUsers(),
  ]);
  const q = (sp.q ?? "").toLowerCase();
  const filtered = leads.filter((l) => {
    if (sp.stage && l.stage !== sp.stage) return false;
    if (sp.score && l.score !== sp.score) return false;
    if (sp.channel && l.channel !== sp.channel) return false;
    if (q && !`${l.contactName} ${l.company} ${l.wa} ${l.need}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const belumDihubungi = leads.filter((l) => !l.firstContactAt && l.stage !== "menang" && l.stage !== "kalah");

  return (
    <div>
      <PageTitle
        title="Lead"
        sub="Satu pintu masuk, bersih dari duplikat. Nomor WA dan email adalah kuncinya — nomor yang sama dari kanal lain digabung ke kartu lama, bukan dibuat kartu baru."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Semua lead" value={leads.length} sub={`${leads.filter((l) => l.score === "panas").length} panas • ${leads.filter((l) => l.score === "hangat").length} hangat • ${leads.filter((l) => l.score === "dingin").length} dingin`} />
        <StatCard tone="red" label="Belum dihubungi" value={belumDihubungi.length} sub="Aturan emas: hubungi paling lambat besok" />
        <StatCard tone="green" label="Sudah closing" value={leads.filter((l) => l.stage === "menang").length} sub={`Nilai ${rupiah(leads.filter((l) => l.stage === "menang").reduce((s, l) => s + l.closingValue, 0))}`} />
        <StatCard tone="orange" label="Perkiraan nilai lead" value={rupiah(leads.filter((l) => l.stage !== "menang" && l.stage !== "kalah").reduce((s, l) => s + l.estValue, 0))} sub="Lead aktif yang belum closing" />
      </div>

      <Card className="mb-4">
        <form method="get" className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className={labelCls} htmlFor="q">Cari nama / usaha / WA / kebutuhan</label>
            <input id="q" name="q" defaultValue={sp.q ?? ""} className={inputCls} placeholder="mis. Sari Rasa" />
          </div>
          <div>
            <label className={labelCls} htmlFor="stage">Tahap</label>
            <select id="stage" name="stage" defaultValue={sp.stage ?? ""} className={inputCls}>
              <option value="">Semua tahap</option>
              <option value="baru">Baru masuk</option>
              <option value="dihubungi">Dihubungi</option>
              <option value="tertarik">Tertarik</option>
              <option value="penawaran">Penawaran</option>
              <option value="negosiasi">Negosiasi</option>
              <option value="menang">Closing — Menang</option>
              <option value="kalah">Closing — Kalah</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="score">Skor</label>
            <select id="score" name="score" defaultValue={sp.score ?? ""} className={inputCls}>
              <option value="">Semua skor</option>
              <option value="panas">Panas</option>
              <option value="hangat">Hangat</option>
              <option value="dingin">Dingin</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="channel">Kanal</label>
            <select id="channel" name="channel" defaultValue={sp.channel ?? ""} className={inputCls}>
              <option value="">Semua kanal</option>
              {channels.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4 flex gap-2">
            <button type="submit" className={btnGhost}>Saring</button>
            <Link href="/lead" className={btnGhost}>Bersihkan saringan</Link>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Daftar lead ({filtered.length})</h2>
        {filtered.length === 0 && <p className="text-sm text-slate-500">Tidak ada lead yang cocok dengan saringan.</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-2">Lead</th>
                <th className="py-2 pr-2">Kanal / Kampanye</th>
                <th className="py-2 pr-2">Skor</th>
                <th className="py-2 pr-2">Tahap</th>
                <th className="py-2 pr-2">Penanggung jawab</th>
                <th className="py-2">Perkiraan nilai</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-2">
                    <Link href={`/lead/${l.id}`} className="font-bold text-blue-800 hover:underline">
                      {l.contactName}
                    </Link>
                    <span className="block text-xs text-slate-500">
                      {l.company} • {l.wa} • masuk {formatDate(l.enteredAt)}
                      {!l.firstContactAt && l.stage !== "menang" && l.stage !== "kalah" ? " • belum dihubungi" : ""}
                    </span>
                    <span className="block text-xs text-slate-600">{l.need}</span>
                  </td>
                  <td className="py-2 pr-2">
                    {l.channel}
                    <span className="block text-xs text-slate-500">{l.campaign || "—"} • {l.entry === "impor" ? "impor" : l.entry === "otomatis" ? "otomatis" : "manual"}</span>
                  </td>
                  <td className="py-2 pr-2"><ScoreBadge score={l.score} /></td>
                  <td className="py-2 pr-2"><StageBadge stage={l.stage} /></td>
                  <td className="py-2 pr-2">{l.owner}</td>
                  <td className="py-2">{rupiah(l.estValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Input lead baru (manual cepat)</h2>
          <p className="mb-3 text-sm text-slate-500">Dirancang selesai kurang dari satu menit per lead — bisa dari HP di lapangan.</p>
          <form action={addLeadAction} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="name">Nama orang</label>
              <input id="name" name="name" required className={inputCls} placeholder="mis. Ibu Sari" />
            </div>
            <div>
              <label className={labelCls} htmlFor="wa">Nomor WA</label>
              <input id="wa" name="wa" required className={inputCls} placeholder="0812xxxx" />
            </div>
            <div>
              <label className={labelCls} htmlFor="company">Nama usaha</label>
              <input id="company" name="company" className={inputCls} placeholder="mis. Toko Roti Sari Rasa" />
            </div>
            <div>
              <label className={labelCls} htmlFor="email">Email</label>
              <input id="email" name="email" type="email" className={inputCls} placeholder="opsional" />
            </div>
            <div>
              <label className={labelCls} htmlFor="region">Wilayah / kota</label>
              <input id="region" name="region" className={inputCls} placeholder="mis. Surabaya" />
            </div>
            <div>
              <label className={labelCls} htmlFor="interest">Produk yang diminati</label>
              <input id="interest" name="interest" className={inputCls} placeholder="mis. Box kemasan roti" />
            </div>
            <div>
              <label className={labelCls} htmlFor="channelId">Kanal</label>
              <select id="channelId" name="channelId" className={inputCls} defaultValue="">
                <option value="">— Pilih kanal —</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="campaignId">Kampanye</label>
              <select id="campaignId" name="campaignId" className={inputCls} defaultValue="">
                <option value="">— Tanpa kampanye —</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="score">Skor awal</label>
              <select id="score" name="score" className={inputCls} defaultValue="hangat">
                <option value="panas">Panas</option>
                <option value="hangat">Hangat</option>
                <option value="dingin">Dingin</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="ownerId">Penanggung jawab</label>
              <select id="ownerId" name="ownerId" className={inputCls} defaultValue="">
                <option value="">— Belum dibagi —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="need">Kebutuhan awal</label>
              <input id="need" name="need" className={inputCls} placeholder="mis. Box kemasan roti 500 pcs/bulan" />
            </div>
            <div>
              <label className={labelCls} htmlFor="estQty">Perkiraan jumlah</label>
              <input id="estQty" name="estQty" type="number" min="0" className={inputCls} placeholder="500" />
            </div>
            <div>
              <label className={labelCls} htmlFor="estValue">Perkiraan nilai (Rp)</label>
              <input id="estValue" name="estValue" type="number" min="0" className={inputCls} placeholder="12500000" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton label="Simpan lead" />
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Impor lead dari spreadsheet</h2>
          <p className="mb-3 text-sm text-slate-500">
            Upload file CSV hasil ekspor spreadsheet (dari platform mana pun). Kolom yang dibaca:
            nama, wa, perusahaan, kanal, kebutuhan, nilai. Duplikat nomor WA digabung ke kartu lama
            dan dicatat di log impor — tidak dibuat kartu baru.
          </p>
          <form action={importLeadsAction} className="grid gap-3">
            <div>
              <label className={labelCls} htmlFor="file">File CSV</label>
              <input id="file" name="file" type="file" accept=".csv,text/csv" required className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="impChannelId">Kanal bawaan (bila kolom kanal kosong)</label>
              <select id="impChannelId" name="channelId" className={inputCls} defaultValue="">
                <option value="">— Ikuti kolom kanal —</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="impCampaignId">Kampanye</label>
              <select id="impCampaignId" name="campaignId" className={inputCls} defaultValue="">
                <option value="">— Tanpa kampanye —</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <SubmitButton label="Impor file" />
            </div>
          </form>
          <p className="mt-3 text-xs text-slate-500">
            Setiap impor tercatat di <Link href="/kanal" className="font-semibold text-blue-800 underline">Kanal &amp; Sinkronisasi → Log Impor</Link>: siapa mengimpor, kapan, dari file apa, berapa baris masuk / ditolak.
          </p>
        </Card>
      </div>
    </div>
  );
}
