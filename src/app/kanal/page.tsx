import Link from "next/link";
import { loadChannels, loadSyncLogs } from "@/lib/data";
import { Card, PageTitle, StatCard } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const CHANNEL_AUTO: Record<string, string> = {
  WhatsApp: "Klik chat dari iklan dan formulir masuk tercatat otomatis; riwayat chat penting ditempel ke kartu kontak.",
  Instagram: "Lead dari iklan (Lead Ads) dan klik ke WA ditarik otomatis; biaya iklan ikut terbaca untuk hitungan biaya per lead.",
  TikTok: "Lead dari formulir iklan platform ditarik bila jalur resminya tersedia untuk akun perusahaan.",
  "Google Maps": "Pencarian prospek usaha per wilayah dan penarikan data usaha — lihat halaman Google Maps di blueprint hal. 12.",
  Website: "Formulir di website langsung menjadi lead, lengkap dengan halaman asalnya.",
  Marketplace: "Chat yang berujung minat diarahkan ke WA dan tercatat dengan label marketplace asalnya.",
  Email: "Balasan kampanye email masuk sebagai interaksi di kartu kontak.",
  "Media Cetak": "Otomatis lewat QR / kode unik pada materi cetak (halaman Kampanye).",
  Pameran: "Formulir digital / QR di stan pameran langsung menjadi lead.",
  Referral: "Tautan / kode referral per mitra; lead yang datang membawa kode tercatat otomatis atas nama mitranya.",
};

const CHANNEL_MANUAL: Record<string, string> = {
  WhatsApp: "Input cepat nomor baru; impor daftar kontak dari spreadsheet.",
  Instagram: "Catat DM / komentar yang berujung minat secara manual; impor hasil ekspor iklan.",
  TikTok: "Input manual dari DM / komentar; kode kampanye pada konten.",
  "Google Maps": "Input manual hasil kunjungan / penelusuran peta oleh tim lapangan.",
  Website: "—",
  Marketplace: "Input manual pembeli yang berlanjut ke penawaran besar.",
  Email: "Impor daftar email; input manual dari email masuk.",
  "Media Cetak": "Input manual penyebutan kode oleh pelanggan; hitung distribusi brosur per titik.",
  Pameran: "Input dari kartu nama dan daftar hadir; impor spreadsheet panitia.",
  Referral: "Input manual rekomendasi lisan beserta nama pemberi rekomendasi.",
};

export default async function KanalPage() {
  const [channels, logs] = await Promise.all([loadChannels(), loadSyncLogs()]);
  const autoCount = channels.filter((c) => c.syncMode === "otomatis").length;

  return (
    <div>
      <PageTitle
        title="Kanal & Sinkronisasi"
        sub="Dua opsi untuk setiap kanal: otomatis dan manual. Tahap 1 ini semua kanal berjalan manual / impor — tidak ada API platform yang tersambung, dan halaman ini tidak pura-pura tersambung."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Kanal terdaftar" value={channels.length} sub="Data master — kanal baru bisa ditambah di Pengaturan" />
        <StatCard tone="orange" label="Otomatis tersambung" value={autoCount} sub="Masuk Tahap 2 — belum ada di Tahap 1" />
        <StatCard tone="green" label="Manual / impor aktif" value={channels.length - autoCount} sub="Jalan utama di Tahap 1" />
        <StatCard tone="blue" label="Log impor tercatat" value={logs.length} sub="Setiap impor menyimpan siapa, kapan, dan hasilnya" />
      </div>

      <Card className="mb-4">
        <h2 className="mb-2 text-lg font-bold">Kenapa Tahap 1 manual dulu?</h2>
        <p className="text-sm text-slate-600">
          Tidak semua platform bisa disambungkan otomatis, dan tidak semua perusahaan mau menyambungkan
          semuanya. Karena itu setiap kanal disiapkan dengan dua jalan masuk, dan perusahaan memilih sendiri
          per kanal. Ketersediaan jalur otomatis bergantung pada aturan resmi tiap platform dan bisa berubah
          mengikuti kebijakan mereka — jadi jalan manual dan impor file bukan cadangan darurat, melainkan
          fitur utama yang sama kuatnya. Aplikasi tetap berjalan penuh walau satu platform menutup jalur
          otomatisnya. (Blueprint hal. 10.)
        </p>
        <p className="mt-2 text-sm text-slate-600">
          <strong>Tahap 2 yang disiapkan:</strong> sinkronisasi otomatis kanal yang dipilih (iklan media sosial,
          Google, website), pencarian prospek Google Maps, broadcast segmen, otomatisasi sambutan dan
          pembagian lead. Tombol &quot;Sinkron sekarang&quot; dan sakelar per kanal akan muncul di halaman ini
          saat Tahap 2 dibangun — bukan sekarang.
        </p>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-3 text-lg font-bold">Semua kanal — status Tahap 1</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-2">Kanal</th>
                <th className="py-2 pr-2">Status sekarang</th>
                <th className="py-2 pr-2">Cara manual (aktif)</th>
                <th className="py-2">Cara otomatis (Tahap 2)</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 last:border-0 align-top">
                  <td className="py-2 pr-2 font-semibold">{c.name}</td>
                  <td className="py-2 pr-2">
                    <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                      Manual saja
                    </span>
                  </td>
                  <td className="py-2 pr-2 text-slate-600">{CHANNEL_MANUAL[c.name] ?? "Input manual dari HP."}</td>
                  <td className="py-2 text-slate-600">{CHANNEL_AUTO[c.name] ?? "Ditarik otomatis bila jalur resmi tersedia."}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Antrean &amp; log impor</h2>
        <p className="mb-3 text-sm text-slate-500">
          Data yang gagal masuk (misalnya nomor WA tidak lengkap) tidak hilang — ia masuk antrean perbaikan
          untuk dilengkapi manual. Di bawah ini log setiap impor yang sudah terjadi.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-2">Tanggal</th>
                <th className="py-2 pr-2">Kanal</th>
                <th className="py-2 pr-2">Sumber</th>
                <th className="py-2 pr-2">Masuk / OK / Ditolak</th>
                <th className="py-2">Catatan</th>
              </tr>
            </thead>
            <tbody>
              {[...logs].reverse().map((l) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-2">{formatDate(l.date)}</td>
                  <td className="py-2 pr-2 font-semibold">{l.channel}</td>
                  <td className="py-2 pr-2">{l.source}</td>
                  <td className="py-2 pr-2">{l.rowsIn} / {l.rowsOk} / {l.rowsRejected}</td>
                  <td className="py-2 text-slate-600">{l.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm">
          <Link href="/lead" className="font-semibold text-blue-800 underline">Impor lead baru dari spreadsheet →</Link>
        </p>
      </Card>
    </div>
  );
}
