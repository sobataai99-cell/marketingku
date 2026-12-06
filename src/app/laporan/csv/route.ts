import { loadLeads } from "@/lib/data";

export const dynamic = "force-dynamic";

/** Ekspor seluruh database lead sebagai CSV (data milik perusahaan). */
export async function GET() {
  const leads = await loadLeads();
  const head = "nama,usaha,wa,email,wilayah,minat,kanal,kampanye,cara_masuk,skor,tahap,penanggung_jawab,kebutuhan,perkiraan_jumlah,perkiraan_nilai,tanggal_masuk,pertama_dihubungi\n";
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = leads
    .map((l) =>
      [
        esc(l.contactName), esc(l.company), esc(l.wa), esc(l.email), esc(l.region),
        esc(l.interest), esc(l.channel), esc(l.campaign), esc(l.entry), esc(l.score),
        esc(l.stage), esc(l.owner), esc(l.need), l.estQty, l.estValue,
        esc(l.enteredAt), esc(l.firstContactAt),
      ].join(","),
    )
    .join("\n");
  return new Response(head + rows, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=marketingku-lead.csv",
    },
  });
}
