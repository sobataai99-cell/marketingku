import Link from "next/link";
import { loadContacts, loadInteractions, loadLeads, loadMasters, loadSegments } from "@/lib/data";
import { Card, PageTitle, StatCard, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { formatDate, todayIso } from "@/lib/format";
import { addContactAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  const [contacts, interactions, leads, segments, masters] = await Promise.all([
    loadContacts(), loadInteractions(), loadLeads(), loadSegments(), loadMasters(),
  ]);
  const aktif = contacts.filter((c) => c.active);
  const pernahDihubungi30 = new Set(
    interactions.filter((a) => {
      const d = new Date(a.date + "T00:00:00").getTime();
      const now = new Date(todayIso() + "T00:00:00").getTime();
      return now - d >= 0 && now - d <= 30 * 86_400_000;
    }).map((a) => a.leadId),
  );

  return (
    <div>
      <PageTitle
        title="CRM — Kontak & Interaksi"
        sub="Merawat hubungan sampai lead siap membeli. Kebanyakan penjualan hilang bukan karena produk kalah, melainkan karena follow-up berhenti."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Kontak aktif" value={aktif.length} sub={`${contacts.length} total di database`} />
        <StatCard tone="green" label="Dihubungi 30 hari terakhir" value={pernahDihubungi30.size} sub="lead yang pernah disentuh" />
        <StatCard tone="orange" label="Interaksi tercatat" value={interactions.length} sub="chat, telepon, kunjungan, katalog" />
        <StatCard tone="blue" label="Segmen siap pakai" value={segments.length} sub="Untuk broadcast / kampanye berikutnya" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Semua kontak</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-2">Kontak</th>
                  <th className="py-2 pr-2">Wilayah</th>
                  <th className="py-2">Minat</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => {
                  const lead = leads.find((l) => l.contactId === c.id);
                  return (
                    <tr key={c.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-2">
                        {lead ? (
                          <Link href={`/lead/${lead.id}`} className="font-bold text-blue-800 hover:underline">{c.name}</Link>
                        ) : (
                          <span className="font-bold">{c.name}</span>
                        )}
                        <span className="block text-xs text-slate-500">{c.company} • {c.wa}</span>
                      </td>
                      <td className="py-2 pr-2">{c.region}</td>
                      <td className="py-2">{c.interest || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <form action={addContactAction} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="name">Nama orang</label>
              <input id="name" name="name" required className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="wa">Nomor WA</label>
              <input id="wa" name="wa" required className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="company">Nama usaha</label>
              <input id="company" name="company" className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="region">Wilayah / kota</label>
              <input id="region" name="region" className={inputCls} list="regions" />
              <datalist id="regions">
                {masters.regions.map((r) => (
                  <option key={r.id} value={r.name} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls} htmlFor="interest">Produk yang diminati</label>
              <input id="interest" name="interest" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton label="Tambah kontak" />
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 text-lg font-bold">Riwayat interaksi terbaru</h2>
            <ul className="space-y-2 text-sm">
              {[...interactions].reverse().slice(0, 8).map((a) => (
                <li key={a.id} className="border-b border-slate-100 pb-2 last:border-0">
                  <Link href={`/lead/${a.leadId}`} className="font-bold text-blue-800 hover:underline">{a.contactName}</Link>
                  {" — "}{a.result}
                  <p className="text-xs text-slate-500">{a.by} • {formatDate(a.date)}</p>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-bold">Broadcast ke segmen</h2>
            <p className="text-sm text-slate-500">
              Broadcast WhatsApp / email ke segmen database lama <strong>masuk Tahap 2</strong> — bersama
              sinkronisasi otomatis dan pembagian lead otomatis. Di Tahap 1, segmen di bawah ini sudah
              bisa dipakai untuk memilih siapa yang dihubungi lewat tombol WA di kartu lead masing-masing.
              Kontak yang menyatakan berhenti (opt-out) otomatis dikeluarkan dari semua broadcast berikutnya.
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {segments.map((s) => (
                <li key={s.id} className="rounded-xl bg-slate-50 px-3 py-2">
                  <strong>{s.name}</strong> — {s.memberCount} kontak
                  <span className="block text-xs text-slate-500">{s.rule}</span>
                  <span className="block text-xs text-slate-500">
                    {[s.region && `Wilayah ${s.region}`, s.score && `Skor ${s.score}`, s.stage && `Tahap ${s.stage}`, s.interest && `Minat ${s.interest}`].filter(Boolean).join(" • ") || "Semua kontak"}
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/pertumbuhan" className="mt-3 inline-block text-sm font-semibold text-blue-800 underline">
              Buka Database Pertumbuhan →
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
