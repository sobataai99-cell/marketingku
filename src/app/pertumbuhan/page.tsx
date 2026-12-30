import Link from "next/link";
import { loadContacts, loadInteractions, loadLeads, loadSegments } from "@/lib/data";
import { Card, PageTitle, StatCard, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { todayIso } from "@/lib/format";
import { addSegmentAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function PertumbuhanPage() {
  const [contacts, leads, interactions, segments] = await Promise.all([
    loadContacts(), loadLeads(), loadInteractions(), loadSegments(),
  ]);
  const today = todayIso();
  const thisMonth = today.slice(0, 7);
  const bulanIni = leads.filter((l) => l.enteredAt.startsWith(thisMonth));
  const perKanal = new Map<string, number>();
  for (const l of leads) perKanal.set(l.channel, (perKanal.get(l.channel) ?? 0) + 1);
  const perWilayah = new Map<string, number>();
  for (const l of leads) perWilayah.set(l.region, (perWilayah.get(l.region) ?? 0) + 1);
  const perBulan = new Map<string, number>();
  for (const l of leads) perBulan.set(l.enteredAt.slice(0, 7), (perBulan.get(l.enteredAt.slice(0, 7)) ?? 0) + 1);
  const waLengkap = contacts.filter((c) => c.wa).length;
  const pernahDihubungi = new Set(interactions.map((a) => a.leadId)).size;
  const duplikatDigabung = 1; // dari log impor: 1 baris duplikat digabung (lihat /kanal)

  return (
    <div>
      <PageTitle
        title="Database Pertumbuhan"
        sub="Database yang bertumbuh adalah aset yang bisa dipakai berulang kali. Setiap bulan perusahaan harus bisa menjawab: database kita bertambah berapa, dari mana, dan berapa yang masih aktif."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Total kontak aktif" value={contacts.filter((c) => c.active).length} sub={`+${bulanIni.length} bulan ini`} />
        <StatCard tone="green" label="Lead baru bulan ini" value={bulanIni.length} sub={`dari ${new Set(bulanIni.map((l) => l.channel)).size} kanal`} />
        <StatCard tone="orange" label="Kontak dengan WA aktif" value={`${contacts.length ? Math.round((waLengkap / contacts.length) * 100) : 0}%`} sub={`${waLengkap} dari ${contacts.length} kontak`} />
        <StatCard tone="blue" label="Pernah dihubungi" value={pernahDihubungi} sub={`dari ${leads.length} lead`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Pertumbuhan per kanal</h2>
          <ul className="space-y-2 text-sm">
            {[...perKanal.entries()].sort((a, b) => b[1] - a[1]).map(([nama, jumlah]) => (
              <li key={nama}>
                <div className="flex justify-between">
                  <span className="font-semibold">{nama}</span>
                  <span className="text-slate-500">{jumlah} kontak</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-800" style={{ width: `${Math.round((jumlah / leads.length) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Kanal yang berhenti menyumbang terlihat di sini — bahan keputusan menambah aktivitas di kanal itu.</p>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Pertumbuhan per wilayah</h2>
          <ul className="space-y-2 text-sm">
            {[...perWilayah.entries()].sort((a, b) => b[1] - a[1]).map(([nama, jumlah]) => (
              <li key={nama} className="flex justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="font-semibold">{nama}</span>
                <span className="text-slate-500">{jumlah} kontak</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Kota dengan kontak terbanyak dan yang masih kosong — bahan keputusan membuka area baru atau menambah canvassing.</p>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Pertumbuhan per bulan</h2>
          <ul className="space-y-2 text-sm">
            {[...perBulan.entries()].sort().map(([bulan, jumlah]) => (
              <li key={bulan} className="flex justify-between border-b border-slate-100 pb-2 last:border-0">
                <span className="font-semibold">{bulan}</span>
                <span className="text-slate-500">{jumlah} lead baru</span>
              </li>
            ))}
          </ul>
          <h2 className="mt-6 mb-2 text-lg font-bold">Kualitas database</h2>
          <ul className="space-y-1 text-sm text-slate-600">
            <li>• Nomor WA lengkap: {waLengkap} dari {contacts.length} kontak</li>
            <li>• Pernah dihubungi: {pernahDihubungi} dari {leads.length} lead</li>
            <li>• Duplikat yang berhasil digabung: {duplikatDigabung} (lihat log impor di /kanal)</li>
            <li>• Kontak nonaktif ditandai, bukan dihapus — riwayat dan laporan lama tetap benar</li>
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Segmen siap pakai</h2>
          <p className="mb-3 text-sm text-slate-500">
            Kelompok kontak berdasarkan produk yang diminati, wilayah, tahap, dan label — siap dipilih untuk
            broadcast atau kampanye berikutnya tanpa menyaring ulang dari nol.
          </p>
          <ul className="space-y-2 text-sm">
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
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Tambah segmen baru</h2>
          <form action={addSegmentAction} className="grid gap-3">
            <div>
              <label className={labelCls} htmlFor="name">Nama segmen</label>
              <input id="name" name="name" required className={inputCls} placeholder="mis. Toko roti Malang belum closing" />
            </div>
            <div>
              <label className={labelCls} htmlFor="rule">Aturan segmen (bahasa awam)</label>
              <input id="rule" name="rule" className={inputCls} placeholder="mis. Wilayah Malang, tahap belum menang" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className={labelCls} htmlFor="score">Skor</label>
                <select id="score" name="score" className={inputCls} defaultValue="">
                  <option value="">Semua</option>
                  <option value="panas">Panas</option>
                  <option value="hangat">Hangat</option>
                  <option value="dingin">Dingin</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="stage">Tahap</label>
                <select id="stage" name="stage" className={inputCls} defaultValue="">
                  <option value="">Semua</option>
                  <option value="baru">Baru masuk</option>
                  <option value="dihubungi">Dihubungi</option>
                  <option value="tertarik">Tertarik</option>
                  <option value="penawaran">Penawaran</option>
                  <option value="negosiasi">Negosiasi</option>
                  <option value="menang">Menang</option>
                  <option value="kalah">Kalah</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="interest">Minat</label>
                <input id="interest" name="interest" className={inputCls} placeholder="mis. Box kemasan roti" />
              </div>
            </div>
            <div>
              <SubmitButton label="Simpan segmen" />
            </div>
          </form>
          <p className="mt-3 text-xs text-slate-500">
            Aturan menjaga database tetap sehat: setiap kontak punya asal kanal dan penanggung jawab; yang
            kehilangan penanggung jawab otomatis masuk daftar untuk dibagi ulang. Ekspor database selalu
            tersedia di menu Laporan — data tetap milik perusahaan, tidak terkunci di aplikasi.
          </p>
          <Link href="/laporan" className="mt-2 inline-block text-sm font-semibold text-blue-800 underline">
            Ekspor database (CSV) →
          </Link>
        </Card>
      </div>
    </div>
  );
}
