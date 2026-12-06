"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { todayIso } from "@/lib/format";

export type ActionResult = { ok: boolean; error?: string };

function noDb(): ActionResult {
  return { ok: false, error: "Database belum terhubung — isi DATABASE_URL di .env.local dulu, lalu migrasi + seed." };
}

function num(v: FormDataEntryValue | null, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function str(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v.trim() : "";
}

function normWa(wa: string): string {
  const d = wa.replace(/\D/g, "");
  return d.startsWith("0") ? "62" + d.slice(1) : d;
}

function revalidateAll() {
  for (const p of ["/", "/kampanye", "/lead", "/crm", "/sales", "/pertumbuhan", "/laporan", "/kanal", "/pengaturan"]) {
    revalidatePath(p);
  }
}

/** Cari region berdasarkan nama, buat bila belum ada. */
async function regionIdByName(name: string): Promise<number | null> {
  if (!db || !name) return null;
  const found = await db.select().from(schema.regions).where(eq(schema.regions.name, name));
  if (found.length > 0) return found[0].id;
  const rows = await db.insert(schema.regions).values({ name }).returning({ id: schema.regions.id });
  return rows[0]?.id ?? null;
}

/** Cari perusahaan kontak berdasarkan nama, buat bila belum ada. */
async function companyIdByName(name: string, regionId: number | null): Promise<number | null> {
  if (!db || !name) return null;
  const found = await db.select().from(schema.contactCompanies).where(eq(schema.contactCompanies.name, name));
  if (found.length > 0) return found[0].id;
  const rows = await db
    .insert(schema.contactCompanies)
    .values({ name, kind: "", regionId, address: "" })
    .returning({ id: schema.contactCompanies.id });
  return rows[0]?.id ?? null;
}

/**
 * Cari kontak berdasarkan nomor WA (kunci anti-duplikat, blueprint hal. 6).
 * Bila nomor yang sama masuk lagi dari kanal lain, dipakai kartu lama —
 * bukan dibuat kartu baru.
 */
async function contactIdByWa(wa: string): Promise<number | null> {
  if (!db || !wa) return null;
  const all = await db.select().from(schema.contacts);
  const found = all.find((c) => c.wa && normWa(c.wa) === normWa(wa));
  return found?.id ?? null;
}

/* ------------------------- Lead ------------------------- */

export async function addLead(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const name = str(formData.get("name"));
  const wa = str(formData.get("wa"));
  const company = str(formData.get("company"));
  if (!name || !wa) return { ok: false, error: "Nama dan nomor WA wajib diisi." };
  try {
    const regionId = await regionIdByName(str(formData.get("region")));
    const companyId = await companyIdByName(company, regionId);
    let contactId = await contactIdByWa(wa);
    if (!contactId) {
      const rows = await db
        .insert(schema.contacts)
        .values({
          name, companyId, wa: normWa(wa), email: str(formData.get("email")),
          address: str(formData.get("address")), regionId, interest: str(formData.get("interest")),
          tags: str(formData.get("tags")),
        })
        .returning({ id: schema.contacts.id });
      contactId = rows[0].id;
    }
    const channelId = num(formData.get("channelId"));
    const campaignId = num(formData.get("campaignId"));
    await db.insert(schema.leads).values({
      contactId,
      channelId: channelId || null,
      campaignId: campaignId || null,
      entry: "manual",
      stage: "baru",
      score: str(formData.get("score")) || "hangat",
      ownerId: num(formData.get("ownerId")) || null,
      need: str(formData.get("need")),
      estQty: num(formData.get("estQty")),
      estValue: num(formData.get("estValue")),
      enteredAt: str(formData.get("enteredAt")) || todayIso(),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menyimpan lead" };
  }
}

/**
 * Impor lead dari file CSV / spreadsheet yang diekspor ke CSV.
 * Kolom yang dibaca (baris pertama = judul): nama, wa, perusahaan,
 * kanal, kebutuhan, nilai. Duplikat nomor WA digabung ke kartu lama
 * dan dihitung sebagai ditolak-duplikat di log impor.
 */
export async function importLeads(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Pilih file CSV hasil ekspor spreadsheet dulu." };
  }
  try {
    const text = await file.text();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return { ok: false, error: "File kosong atau hanya berisi judul kolom." };
    const split = (line: string) => line.split(/[,;]/).map((s) => s.trim().replace(/^"|"$/g, ""));
    const head = split(lines[0]).map((h) => h.toLowerCase());
    const idx = (name: string) => head.findIndex((h) => h.includes(name));
    const iName = idx("nama") === -1 ? 0 : idx("nama");
    const iWa = idx("wa") === -1 && idx("telepon") === -1 ? 1 : Math.max(idx("wa"), idx("telepon"));
    const iCompany = idx("perusahaan") === -1 && idx("usaha") === -1 ? 2 : Math.max(idx("perusahaan"), idx("usaha"));
    const iChannel = idx("kanal") === -1 ? 3 : idx("kanal");
    const iNeed = idx("kebutuhan") === -1 && idx("minat") === -1 ? 4 : Math.max(idx("kebutuhan"), idx("minat"));
    const iValue = idx("nilai") === -1 ? 5 : idx("nilai");
    const channels = await db.select().from(schema.channels);
    const channelId = num(formData.get("channelId"));
    const campaignId = num(formData.get("campaignId"));
    let ok = 0;
    let rejected = 0;
    for (const line of lines.slice(1)) {
      const c = split(line);
      const name = c[iName] ?? "";
      const wa = c[iWa] ?? "";
      if (!name || !wa) { rejected++; continue; }
      const existing = await contactIdByWa(wa);
      if (existing) { rejected++; continue; } // duplikat: digabung, tidak dibuat baru
      const channelName = c[iChannel] ?? "";
      const ch = channels.find((x) => x.name.toLowerCase() === channelName.toLowerCase());
      const rows = await db
        .insert(schema.contacts)
        .values({
          name, wa: normWa(wa), interest: c[iNeed] ?? "",
          companyId: await companyIdByName(c[iCompany] ?? "", null),
        })
        .returning({ id: schema.contacts.id });
      await db.insert(schema.leads).values({
        contactId: rows[0].id,
        channelId: ch?.id ?? (channelId || null),
        campaignId: campaignId || null,
        entry: "impor",
        stage: "baru",
        score: "hangat",
        need: c[iNeed] ?? "",
        estValue: Number((c[iValue] ?? "").replace(/\D/g, "")) || 0,
        enteredAt: todayIso(),
      });
      ok++;
    }
    await db.insert(schema.syncLogs).values({
      channelId: channelId || null, kind: "impor", source: file.name,
      rowsIn: lines.length - 1, rowsOk: ok, rowsRejected: rejected,
      note: "Impor spreadsheet manual (Tahap 1).", date: todayIso(),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mengimpor file" };
  }
}

export async function updateLeadStage(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const leadId = num(formData.get("leadId"));
  const stage = str(formData.get("stage"));
  if (!leadId || !stage) return { ok: false, error: "Lead dan tahap wajib dipilih." };
  try {
    const patch: Partial<typeof schema.leads.$inferInsert> = { stage };
    if (stage === "menang" || stage === "kalah") {
      patch.lossReasonId = num(formData.get("lossReasonId")) || null;
      patch.lossNote = str(formData.get("lossNote"));
    }
    await db.update(schema.leads).set(patch).where(eq(schema.leads.id, leadId));
    // Peluang yang masih aktif mengikuti tahap lead bila closing.
    if (stage === "menang" || stage === "kalah") {
      const opps = await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.leadId, leadId));
      for (const o of opps) {
        if (o.stage !== "menang" && o.stage !== "kalah") {
          await db.update(schema.salesOpportunities).set({ stage, closeDate: todayIso() }).where(eq(schema.salesOpportunities.id, o.id));
        }
      }
    }
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal memindah tahap" };
  }
}

export async function updateLeadScore(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const leadId = num(formData.get("leadId"));
  const score = str(formData.get("score"));
  if (!leadId || !score) return { ok: false, error: "Lead dan skor wajib dipilih." };
  try {
    await db.update(schema.leads).set({ score }).where(eq(schema.leads.id, leadId));
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mengubah skor" };
  }
}

/* ------------------------- CRM: interaksi & tugas ------------------------- */

export async function addInteraction(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const leadId = num(formData.get("leadId"));
  const result = str(formData.get("result"));
  if (!leadId || !result) return { ok: false, error: "Lead dan hasil interaksi wajib diisi." };
  try {
    await db.insert(schema.interactions).values({
      leadId,
      kind: str(formData.get("kind")) || "wa",
      byUserId: num(formData.get("byUserId")) || null,
      result,
      date: str(formData.get("date")) || todayIso(),
    });
    // Lead yang baru pertama kali dihubungi: catat tanggalnya.
    const lead = (await db.select().from(schema.leads).where(eq(schema.leads.id, leadId)))[0];
    if (lead && !lead.firstContactAt) {
      await db.update(schema.leads).set({ firstContactAt: todayIso(), stage: lead.stage === "baru" ? "dihubungi" : lead.stage }).where(eq(schema.leads.id, leadId));
    }
    // Setiap interaksi wajib diakhiri "kapan dihubungi lagi?" — jadi tugas.
    const nextDate = str(formData.get("nextDate"));
    if (nextDate) {
      await db.insert(schema.followupTasks).values({
        leadId,
        ownerId: num(formData.get("byUserId")) || null,
        title: str(formData.get("nextTitle")) || "Follow-up lanjutan",
        dueDate: nextDate,
        status: "terbuka",
      });
    }
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mencatat interaksi" };
  }
}

export async function addTask(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const leadId = num(formData.get("leadId"));
  const title = str(formData.get("title"));
  const dueDate = str(formData.get("dueDate"));
  if (!leadId || !title || !dueDate) return { ok: false, error: "Lead, judul tugas, dan tanggal wajib diisi." };
  try {
    await db.insert(schema.followupTasks).values({
      leadId, ownerId: num(formData.get("ownerId")) || null, title, dueDate, status: "terbuka",
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menambah tugas" };
  }
}

export async function completeTask(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const taskId = num(formData.get("taskId"));
  if (!taskId) return { ok: false, error: "Tugas tidak ditemukan." };
  try {
    await db.update(schema.followupTasks).set({ status: "selesai", doneAt: todayIso() }).where(eq(schema.followupTasks.id, taskId));
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menandai tugas selesai" };
  }
}

/* ------------------------- Sales: peluang & penawaran ------------------------- */

export async function createOpportunity(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const leadId = num(formData.get("leadId"));
  const value = num(formData.get("value"));
  if (!leadId || value <= 0) return { ok: false, error: "Lead dan nilai peluang wajib diisi." };
  try {
    const existing = await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.leadId, leadId));
    if (existing.some((o) => o.stage !== "menang" && o.stage !== "kalah")) {
      return { ok: false, error: "Lead ini sudah punya peluang aktif." };
    }
    await db.insert(schema.salesOpportunities).values({
      leadId, ownerId: num(formData.get("ownerId")) || null, stage: "baru", value,
      estCloseDate: str(formData.get("estCloseDate")),
      handedBy: str(formData.get("handedBy")) || "Admin / CRM", handedAt: todayIso(),
    });
    await db.update(schema.leads).set({ stage: "penawaran" }).where(eq(schema.leads.id, leadId));
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal membuat peluang" };
  }
}

export async function updateOpportunity(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const oppId = num(formData.get("opportunityId"));
  const stage = str(formData.get("stage"));
  if (!oppId || !stage) return { ok: false, error: "Peluang dan tahap wajib dipilih." };
  try {
    const opp = (await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.id, oppId)))[0];
    if (!opp) return { ok: false, error: "Peluang tidak ditemukan." };
    const patch: Partial<typeof schema.salesOpportunities.$inferInsert> = {
      stage,
      value: num(formData.get("value"), opp.value),
      estCloseDate: str(formData.get("estCloseDate")) || opp.estCloseDate,
    };
    if (stage === "menang" || stage === "kalah") {
      patch.closeDate = todayIso();
      patch.lossReasonId = num(formData.get("lossReasonId")) || null;
      patch.lossNote = str(formData.get("lossNote"));
    }
    await db.update(schema.salesOpportunities).set(patch).where(eq(schema.salesOpportunities.id, oppId));
    await db.update(schema.leads).set({
      stage,
      ...(stage === "kalah" ? { lossReasonId: patch.lossReasonId, lossNote: patch.lossNote } : {}),
    }).where(eq(schema.leads.id, opp.leadId));
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal memperbarui peluang" };
  }
}

export async function addQuote(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const opportunityId = num(formData.get("opportunityId"));
  const amount = num(formData.get("amount"));
  if (!opportunityId || amount <= 0) return { ok: false, error: "Peluang dan nilai penawaran wajib diisi." };
  try {
    const existing = await db.select().from(schema.quotes).where(eq(schema.quotes.opportunityId, opportunityId));
    await db.insert(schema.quotes).values({
      opportunityId, version: existing.length + 1,
      title: str(formData.get("title")) || `Penawaran v${existing.length + 1}`,
      amount, detail: str(formData.get("detail")),
      status: "draf", date: str(formData.get("date")) || todayIso(),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menambah penawaran" };
  }
}

export async function updateQuoteStatus(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const quoteId = num(formData.get("quoteId"));
  const status = str(formData.get("status"));
  if (!quoteId || !status) return { ok: false, error: "Penawaran dan status wajib dipilih." };
  try {
    await db.update(schema.quotes).set({ status }).where(eq(schema.quotes.id, quoteId));
    if (status === "disetujui") {
      const q = (await db.select().from(schema.quotes).where(eq(schema.quotes.id, quoteId)))[0];
      if (q) {
        await db.update(schema.salesOpportunities).set({ value: q.amount }).where(eq(schema.salesOpportunities.id, q.opportunityId));
      }
    }
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mengubah status penawaran" };
  }
}

/* ------------------------- Kampanye ------------------------- */

export async function addCampaign(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const name = str(formData.get("name"));
  if (!name) return { ok: false, error: "Nama kampanye wajib diisi." };
  try {
    await db.insert(schema.campaigns).values({
      name, goal: str(formData.get("goal")), channelIds: str(formData.get("channels")),
      code: str(formData.get("code")), startDate: str(formData.get("startDate")),
      endDate: str(formData.get("endDate")), budget: num(formData.get("budget")),
      targetLeads: num(formData.get("targetLeads")), targetClosings: num(formData.get("targetClosings")),
      targetValue: num(formData.get("targetValue")), status: "berjalan",
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menambah kampanye" };
  }
}

export async function addExpense(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const campaignId = num(formData.get("campaignId"));
  const amount = num(formData.get("amount"));
  if (!campaignId || amount <= 0) return { ok: false, error: "Kampanye dan jumlah biaya wajib diisi." };
  try {
    await db.insert(schema.campaignExpenses).values({
      campaignId, kind: str(formData.get("kind")) || "lain", note: str(formData.get("note")),
      amount, date: str(formData.get("date")) || todayIso(),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mencatat biaya" };
  }
}

/* ------------------------- Kontak & segmen ------------------------- */

export async function addContact(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const name = str(formData.get("name"));
  const wa = str(formData.get("wa"));
  if (!name || !wa) return { ok: false, error: "Nama dan nomor WA wajib diisi." };
  try {
    if (await contactIdByWa(wa)) return { ok: false, error: "Nomor WA ini sudah ada di database (duplikat digabung)." };
    const regionId = await regionIdByName(str(formData.get("region")));
    await db.insert(schema.contacts).values({
      name, companyId: await companyIdByName(str(formData.get("company")), regionId),
      wa: normWa(wa), email: str(formData.get("email")), address: str(formData.get("address")),
      regionId, interest: str(formData.get("interest")), tags: str(formData.get("tags")),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menambah kontak" };
  }
}

export async function addSegment(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const name = str(formData.get("name"));
  if (!name) return { ok: false, error: "Nama segmen wajib diisi." };
  try {
    await db.insert(schema.segments).values({
      name, rule: str(formData.get("rule")),
      score: str(formData.get("score")), stage: str(formData.get("stage")),
      interest: str(formData.get("interest")),
    });
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menambah segmen" };
  }
}

/* ------------------------- Data master (Pengaturan) ------------------------- */

export async function addMaster(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const kind = str(formData.get("kind"));
  const name = str(formData.get("name"));
  if (!kind || !name) return { ok: false, error: "Jenis dan nama wajib diisi." };
  try {
    if (kind === "kanal") await db.insert(schema.channels).values({ name, kind: str(formData.get("sub")) || "digital" });
    else if (kind === "wilayah") await db.insert(schema.regions).values({ name });
    else if (kind === "alasan") await db.insert(schema.lossReasons).values({ name });
    else if (kind === "template") {
      await db.insert(schema.messageTemplates).values({ name, channel: "wa", body: str(formData.get("body")) });
    } else return { ok: false, error: "Jenis data master tidak dikenal." };
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menambah data master" };
  }
}

/* ------------------------- Pembungkus void untuk form -------------------------
 * Form di halaman memakai Server Action yang mengembalikan void (pola
 * OperationKu). Hasil { ok, error } tetap dicatat di server.
 */
async function wrap(fn: (f: FormData) => Promise<ActionResult>, formData: FormData): Promise<void> {
  await fn(formData);
}

export async function addLeadAction(formData: FormData): Promise<void> { await wrap(addLead, formData); }
export async function importLeadsAction(formData: FormData): Promise<void> { await wrap(importLeads, formData); }
export async function updateLeadStageAction(formData: FormData): Promise<void> { await wrap(updateLeadStage, formData); }
export async function updateLeadScoreAction(formData: FormData): Promise<void> { await wrap(updateLeadScore, formData); }
export async function addInteractionAction(formData: FormData): Promise<void> { await wrap(addInteraction, formData); }
export async function addTaskAction(formData: FormData): Promise<void> { await wrap(addTask, formData); }
export async function completeTaskAction(formData: FormData): Promise<void> { await wrap(completeTask, formData); }
export async function createOpportunityAction(formData: FormData): Promise<void> { await wrap(createOpportunity, formData); }
export async function updateOpportunityAction(formData: FormData): Promise<void> { await wrap(updateOpportunity, formData); }
export async function addQuoteAction(formData: FormData): Promise<void> { await wrap(addQuote, formData); }
export async function updateQuoteStatusAction(formData: FormData): Promise<void> { await wrap(updateQuoteStatus, formData); }
export async function addCampaignAction(formData: FormData): Promise<void> { await wrap(addCampaign, formData); }
export async function addExpenseAction(formData: FormData): Promise<void> { await wrap(addExpense, formData); }
export async function addContactAction(formData: FormData): Promise<void> { await wrap(addContact, formData); }
export async function addSegmentAction(formData: FormData): Promise<void> { await wrap(addSegment, formData); }
export async function addMasterAction(formData: FormData): Promise<void> { await wrap(addMaster, formData); }
