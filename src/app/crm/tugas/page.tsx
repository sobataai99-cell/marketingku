import Link from "next/link";
import { loadTasks } from "@/lib/data";
import { Card, PageTitle, StatCard } from "@/components/ui";
import { formatDate, todayIso } from "@/lib/format";
import { completeTaskAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function TugasPage() {
  const tasks = await loadTasks();
  const today = todayIso();
  const terbuka = tasks.filter((t) => t.status === "terbuka");
  const terlambat = terbuka.filter((t) => t.overdue);
  const hariIni = terbuka.filter((t) => t.dueDate === today);
  const selesai = tasks.filter((t) => t.status === "selesai");

  return (
    <div>
      <PageTitle
        title="Tugas Follow-Up"
        sub="Setiap interaksi wajib diakhiri dengan satu pertanyaan sederhana: kapan dihubungi lagi? Jawabannya menjadi tugas yang muncul di sini dan di dashboard."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="red" label="Terlambat" value={terlambat.length} sub="Jatuh tempo sudah lewat" />
        <StatCard tone="orange" label="Jatuh tempo hari ini" value={hariIni.length} sub="Kerjakan dulu hari ini" />
        <StatCard tone="blue" label="Tugas terbuka" value={terbuka.length} sub="Belum selesai" />
        <StatCard tone="green" label="Selesai" value={selesai.length} sub="Sudah dikerjakan" />
      </div>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Semua tugas</h2>
        {tasks.length === 0 && <p className="text-sm text-slate-500">Belum ada tugas.</p>}
        <ul className="space-y-2">
          {[...tasks].sort((a, b) => (a.status === b.status ? a.dueDate.localeCompare(b.dueDate) : a.status === "terbuka" ? -1 : 1)).map((t) => (
            <li
              key={t.id}
              className={`flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-sm ${
                t.status === "selesai" ? "bg-emerald-50 text-emerald-900" : t.overdue ? "bg-red-50 text-red-900" : "bg-slate-50 text-slate-800"
              }`}
            >
              <span>
                <Link href={`/lead/${t.leadId}`} className="font-bold hover:underline">
                  {t.contactName}
                </Link>{" "}
                — {t.title}
                <span className="block text-xs">
                  {t.owner} • jatuh tempo {formatDate(t.dueDate)}
                  {t.overdue ? " • TERLAMBAT" : ""}
                  {t.status === "selesai" ? ` • selesai ${formatDate(t.doneAt)}` : ""}
                </span>
              </span>
              {t.status === "terbuka" && (
                <form action={completeTaskAction}>
                  <input type="hidden" name="taskId" value={t.id} />
                  <button type="submit" className="shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-bold text-blue-800 shadow-sm">
                    Selesai
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
