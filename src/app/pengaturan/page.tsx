import { loadAuditLogs, loadChannels, loadMasters, loadUsers } from "@/lib/data";
import { rupiah } from "@/lib/format";
import { Card, PageTitle, inputCls, labelCls, SubmitButton } from "@/components/ui";
import { addMasterAction } from "@/app/actions";

export const dynamic = "force-dynamic";

const ROLES: { role: string; boleh: string; tidak: string }[] = [
  { role: "Pemilik", boleh: "Melihat semua laporan, biaya, pipeline, dan database; mengatur target perusahaan.", tidak: "—" },
  { role: "Manager Marketing", boleh: "Mengatur kampanye, kanal, sinkronisasi, broadcast, dan pembagian lead; melihat kinerja semua tim.", tidak: "Mengubah hak akses pengguna." },
  { role: "Admin / CRM", boleh: "Input dan impor lead, membersihkan duplikat, follow-up, dan broadcast ke segmen yang ditugaskan.", tidak: "Melihat biaya iklan perusahaan dan target sales orang lain." },
  { role: "Sales", boleh: "Melihat lead dan peluang miliknya, membuat penawaran, mencatat negosiasi dan closing.", tidak: "Melihat pipeline sales lain dan mengekspor seluruh database." },
  { role: "Tim Lapangan", boleh: "Input cepat lead dari HP, mencatat kunjungan, melihat daftar kunjungan wilayahnya.", tidak: "Melihat laporan biaya dan database wilayah lain." },
];

export default async function PengaturanPage() {
  const [channels, masters, users, auditLogs] = await Promise.all([loadChannels(), loadMasters(), loadUsers(), loadAuditLogs()]);

  return (
    <div>
      <PageTitle
        title="Pengaturan"
        sub="Data master bisa diatur sendiri tanpa programmer. Kanal baru, tahap pipeline baru, atau template pesan baru cukup ditambahkan di sini."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <div id="pengguna" className="scroll-mt-24">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Pengguna &amp; hak akses (5 peran)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-2">Pengguna</th>
                  <th className="py-2 pr-2">Peran</th>
                  <th className="py-2">WA</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-2 font-semibold">{u.name}</td>
                    <td className="py-2 pr-2">{u.role}</td>
                    <td className="py-2">{u.wa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 space-y-3">
            {ROLES.map((r) => (
              <div key={r.role} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <strong>{r.role}</strong>
                <p className="text-slate-600">Boleh: {r.boleh}</p>
                <p className="text-slate-600">Tidak boleh: {r.tidak}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Peran bisa digabung (misalnya manager merangkap sales). Login memakai akun per orang, bukan satu
            akun bersama, supaya jejak auditnya bermakna. Login sederhana menyusul bersama keputusan perusahaan pertama.
          </p>
        </Card>
        </div>

        <div className="space-y-4">
          <div id="data-master" className="scroll-mt-24">
          <Card>
            <h2 className="mb-3 text-lg font-bold">Tahap pipeline</h2>
            <ul className="space-y-1 text-sm">
              {masters.stages.map((s) => (
                <li key={s.id} className="flex justify-between border-b border-slate-100 pb-1 last:border-0">
                  <span className="font-semibold">{s.label}</span>
                  <span className="text-slate-500">urutan {s.seq}{s.isWon ? " • menang" : ""}{s.isLost ? " • kalah" : ""}</span>
                </li>
              ))}
            </ul>
            <h2 className="mt-5 mb-3 text-lg font-bold">Alasan tidak jadi</h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {masters.lossReasons.map((r) => (
                <li key={r.id} className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">{r.name}</li>
              ))}
            </ul>
            <h2 className="mt-5 mb-3 text-lg font-bold">Wilayah &amp; kota</h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {masters.regions.map((r) => (
                <li key={r.id} className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">{r.name}</li>
              ))}
            </ul>
          </Card>
          </div>

          <div id="kanal-template" className="scroll-mt-24">
          <Card>
            <h2 className="mb-3 text-lg font-bold">Kanal / sumber lead</h2>
            <ul className="flex flex-wrap gap-2 text-sm">
              {channels.map((c) => (
                <li key={c.id} className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                  {c.name} <span className="font-normal text-slate-500">({c.kind} • {c.syncMode})</span>
                </li>
              ))}
            </ul>
            <h2 className="mt-5 mb-3 text-lg font-bold">Template pesan WA</h2>
            <ul className="space-y-2 text-sm">
              {masters.templates.map((t) => (
                <li key={t.id} className="rounded-xl bg-slate-50 px-3 py-2">
                  <strong>{t.name}</strong>
                  <span className="block text-slate-600">{t.body}</span>
                </li>
              ))}
            </ul>
          </Card>
          </div>

          <div id="tambah-master" className="scroll-mt-24">
          <Card>
            <h2 className="mb-3 text-lg font-bold">Tambah data master</h2>
            <form action={addMasterAction} className="grid gap-3">
              <div>
                <label className={labelCls} htmlFor="kind">Jenis</label>
                <select id="kind" name="kind" className={inputCls} defaultValue="kanal">
                  <option value="kanal">Kanal / sumber lead baru</option>
                  <option value="wilayah">Wilayah / kota baru</option>
                  <option value="alasan">Alasan tidak jadi baru</option>
                  <option value="template">Template pesan WA baru</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="name">Nama</label>
                <input id="name" name="name" required className={inputCls} placeholder="mis. Komunitas Roti Surabaya" />
              </div>
              <div>
                <label className={labelCls} htmlFor="sub">Kelompok kanal (bila jenis = kanal)</label>
                <select id="sub" name="sub" className={inputCls} defaultValue="digital">
                  <option value="digital">Digital</option>
                  <option value="cetak">Cetak</option>
                  <option value="offline">Offline</option>
                  <option value="kemitraan">Kemitraan</option>
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="body">Isi template (bila jenis = template)</label>
                <textarea id="body" name="body" rows={2} className={inputCls} placeholder="Tulis isi pesan template di sini" />
              </div>
              <div>
                <SubmitButton label="Simpan data master" />
              </div>
            </form>
            <p className="mt-3 text-xs text-slate-500">
              Otomatisasi (sambutan lead baru, pembagian lead, pengingat follow-up, skor otomatis, sinkron
              terjadwal) masuk Tahap 2 — aturannya nanti dinyalakan / dimatikan dari halaman ini.
            </p>
          </Card>
          </div>
        </div>
      </div>

      <div id="audit-log" className="mt-4 scroll-mt-24">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Audit Log — perubahan tahap &amp; pembalikan/koreksi</h2>
          {auditLogs.length === 0 && (
            <p className="text-sm text-slate-500">Belum ada catatan. Setiap perubahan tahap, pembalikan closing, koreksi biaya, dan penghentian kampanye tercatat di sini: siapa, kapan, alasan, dan nilai yang berbalik.</p>
          )}
          {auditLogs.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                    <th className="py-2 pr-2">Waktu</th>
                    <th className="py-2 pr-2">Dokumen</th>
                    <th className="py-2 pr-2">Kejadian</th>
                    <th className="py-2 pr-2">Dari → Ke</th>
                    <th className="py-2 pr-2">Nilai</th>
                    <th className="py-2 pr-2">Pelaku</th>
                    <th className="py-2">Alasan</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((a) => (
                    <tr key={a.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-2 whitespace-nowrap">{a.waktu}</td>
                      <td className="py-2 pr-2 font-semibold">{a.entity} #{a.entityId}</td>
                      <td className="py-2 pr-2">{a.action}</td>
                      <td className="py-2 pr-2">{a.fromValue || "—"} → {a.toValue || "—"}</td>
                      <td className="py-2 pr-2">{a.amount ? rupiah(Math.abs(a.amount)) : "—"}</td>
                      <td className="py-2 pr-2">{a.actor || "—"}</td>
                      <td className="py-2">{a.reason || a.detail || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
