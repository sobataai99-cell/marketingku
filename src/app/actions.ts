"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ensureReversalSchema } from "@/db/ensure";
import * as schema from "@/db/schema";
import { todayIso } from "@/lib/format";
import {
  checkExpenseCorrection,
  closingValueForLead,
  correctedTotalFor,
  isClosedStage,
  isStageReversal,
  leadStageForOppStage,
  oppStageForLeadStage,
  oppValueAfterQuoteRejected,
} from "@/lib/reversal";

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

/* ---- Audit log & anti dobel klik (standar pembalikan) ---- */

type AuditValues = typeof schema.auditLogs.$inferInsert;

function auditInsert(values: AuditValues) {
  return db!.insert(schema.auditLogs).values(values);
}

/** Klik dobel / kirim ulang dengan kunci sama = sudah diproses, jangan ulangi. */
async function alreadyProcessed(idempotencyKey: string): Promise<boolean> {
  if (!db || !idempotencyKey) return false;
  const rows = await db
    .select({ id: schema.auditLogs.id })
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.idempotencyKey, idempotencyKey));
  return rows.length > 0;
}

async function actorName(formData: FormData, fallbackUserId?: number | null): Promise<string> {
  const actor = str(formData.get("actor"));
  if (actor) return actor;
  if (db && fallbackUserId) {
    const u = (await db.select().from(schema.users).where(eq(schema.users.id, fallbackUserId)))[0];
    if (u) return u.name;
  }
  return "";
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
    if (contactId) {
      // Nomor sama = kartu lama dipakai lagi (anti-duplikat), TAPI isian
      // kontak yang baru diketik tidak boleh hilang diam-diam: yang terisi
      // memperbarui kartu lama, yang kosong tidak menimpa data lama.
      const patch: Partial<typeof schema.contacts.$inferInsert> = { name };
      if (companyId) patch.companyId = companyId;
      if (str(formData.get("email"))) patch.email = str(formData.get("email"));
      if (regionId) patch.regionId = regionId;
      if (str(formData.get("interest"))) patch.interest = str(formData.get("interest"));
      if (str(formData.get("address"))) patch.address = str(formData.get("address"));
      if (str(formData.get("tags"))) patch.tags = str(formData.get("tags"));
      await db.update(schema.contacts).set(patch).where(eq(schema.contacts.id, contactId));
    }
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
    // Pemisah ditentukan dari baris judul (; khas Excel Indonesia, atau ,).
    // Nilai dalam tanda kutip boleh mengandung pemisah, mis. "PT Maju, Jaya"
    // — dulu terpotong dan menggeser semua kolom sesudahnya.
    const delim = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
    const split = (line: string) => {
      const out: string[] = [];
      let cur = "";
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quoted) {
          if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
          else if (ch === '"') quoted = false;
          else cur += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === delim) { out.push(cur.trim()); cur = ""; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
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
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const lead = (await db.select().from(schema.leads).where(eq(schema.leads.id, leadId)))[0];
    if (!lead) return { ok: false, error: "Lead tidak ditemukan." };
    const reversal = isStageReversal(lead.stage, stage);
    const reason = str(formData.get("reason")) || str(formData.get("lossNote"));
    const actor = await actorName(formData, lead.ownerId);
    // Alasan + catatan yang diminta form. Catatan berlaku di tahap apa pun
    // (catatan negosiasi), alasan hanya saat kalah. Form tanpa kolom catatan
    // (pop-up koreksi) tidak menimpa catatan dengan kosong, kecuali membuka
    // lagi lead kalah/menang memang membersihkannya.
    const lossReasonId = stage === "kalah" ? num(formData.get("lossReasonId")) || lead.lossReasonId : null;
    const lossNote = formData.has("lossNote")
      ? str(formData.get("lossNote"))
      : stage === "kalah"
        ? reason || lead.lossNote
        : "";
    if (lead.stage === stage) {
      // Tahap sama bukan berarti tidak ada yang disimpan: mengganti alasan /
      // catatan kalah tanpa mengganti tahap harus tetap tersimpan.
      if (lead.lossReasonId === lossReasonId && lead.lossNote === lossNote) return { ok: true };
      if (stage === "kalah" && !lossReasonId && !lossNote) {
        return { ok: false, error: "Alasan tidak jadi wajib dipilih/diisi bila lead kalah." };
      }
      const sameOpps = await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.leadId, leadId));
      const sameWrites: ReturnType<typeof auditInsert>[] = [
        db.update(schema.leads).set({ lossReasonId, lossNote }).where(eq(schema.leads.id, leadId)) as never,
      ];
      for (const o of sameOpps) {
        if (o.stage === stage && (o.lossReasonId !== lossReasonId || o.lossNote !== lossNote)) {
          sameWrites.push(
            db.update(schema.salesOpportunities).set({ lossReasonId, lossNote }).where(eq(schema.salesOpportunities.id, o.id)) as never,
          );
        }
      }
      sameWrites.push(auditInsert({
        entity: "lead", entityId: leadId, action: "tahap-berubah",
        fromValue: stage, toValue: stage, reason: lossNote, actor,
        detail: "Alasan/catatan diperbarui tanpa mengganti tahap.",
        idempotencyKey: idem || null,
      }));
      await db.batch(sameWrites as never);
      revalidateAll();
      return { ok: true };
    }
    if (reversal && !reason) {
      return { ok: false, error: "Lead sudah menang/kalah — gunakan tombol Koreksi / Buka lagi dan isi alasannya." };
    }
    if (reversal && !actor) return { ok: false, error: "Pelaku wajib dipilih." };
    if (stage === "kalah" && !lossReasonId && !lossNote) {
      return { ok: false, error: "Alasan tidak jadi wajib dipilih/diisi bila lead kalah." };
    }
    const opps = await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.leadId, leadId));
    // Snapshot nilai yang berbalik, dari sumber yang sama dengan laporan.
    const reversedValue = lead.stage === "menang" ? closingValueForLead(lead, opps) : 0;
    const patch: Partial<typeof schema.leads.$inferInsert> = { stage, lossReasonId, lossNote };
    const writes: ReturnType<typeof auditInsert>[] = [
      db.update(schema.leads).set(patch).where(eq(schema.leads.id, leadId)) as never,
    ];
    // Peluang mengikuti tahap lead dua arah — termasuk peluang yang sudah
    // menang/kalah (dulu tertinggal, sehingga laporan sales tetap
    // menghitung closing yang sudah dibatalkan).
    for (const o of opps) {
      if (isClosedStage(stage)) {
        const oppLoss = stage === "kalah"
          ? { lossReasonId: patch.lossReasonId, lossNote: patch.lossNote }
          : { lossReasonId: null, lossNote: patch.lossNote };
        if (o.stage !== stage || o.lossReasonId !== oppLoss.lossReasonId || o.lossNote !== oppLoss.lossNote) {
          writes.push(
            db.update(schema.salesOpportunities)
              .set({ stage, ...(o.stage !== stage ? { closeDate: todayIso() } : {}), ...oppLoss })
              .where(eq(schema.salesOpportunities.id, o.id)) as never,
          );
        }
      } else if (isClosedStage(o.stage)) {
        writes.push(
          db.update(schema.salesOpportunities)
            .set({ stage: oppStageForLeadStage(stage), closeDate: "", lossReasonId: null, lossNote: "" })
            .where(eq(schema.salesOpportunities.id, o.id)) as never,
        );
      }
    }
    writes.push(auditInsert({
      entity: "lead", entityId: leadId,
      action: reversal ? "pembalikan-tahap" : "tahap-berubah",
      fromValue: lead.stage, toValue: stage,
      amount: reversedValue, reason, actor,
      detail: reversal && lead.stage === "menang"
        ? "Counter menang, omzet kampanye, closing sales, target & ROAS berkurang satu kali."
        : "",
      idempotencyKey: idem || null,
    }));
    await db.batch(writes as never);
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
  if (str(formData.get("nextTitle")) && !str(formData.get("nextDate"))) {
    return { ok: false, error: "Judul tugas follow-up terisi tapi tanggalnya kosong — isi tanggal \"kapan dihubungi lagi\" supaya tugasnya tersimpan." };
  }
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
      if (lead.stage === "baru") {
        await ensureReversalSchema();
        await auditInsert({
          entity: "lead", entityId: leadId, action: "tahap-berubah",
          fromValue: "baru", toValue: "dihubungi",
          actor: await actorName(formData, num(formData.get("byUserId")) || null),
          detail: "Otomatis dari interaksi pertama.",
        });
      }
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
    await ensureReversalSchema();
    const lead = (await db.select().from(schema.leads).where(eq(schema.leads.id, leadId)))[0];
    if (!lead) return { ok: false, error: "Lead tidak ditemukan." };
    if (isClosedStage(lead.stage)) {
      return { ok: false, error: "Lead sudah menang/kalah — buka lagi lewat tombol Koreksi / Buka lagi dulu." };
    }
    const existing = await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.leadId, leadId));
    if (existing.some((o) => o.stage !== "menang" && o.stage !== "kalah")) {
      return { ok: false, error: "Lead ini sudah punya peluang aktif." };
    }
    await db.insert(schema.salesOpportunities).values({
      leadId, ownerId: num(formData.get("ownerId")) || null, stage: "baru", value,
      estCloseDate: str(formData.get("estCloseDate")),
      handedBy: str(formData.get("handedBy")) && str(formData.get("handedBy")) !== "—" ? str(formData.get("handedBy")) : "Admin / CRM", handedAt: todayIso(),
    });
    await db.update(schema.leads).set({ stage: "penawaran" }).where(eq(schema.leads.id, leadId));
    await auditInsert({
      entity: "lead", entityId: leadId, action: "tahap-berubah",
      fromValue: lead.stage, toValue: "penawaran", amount: value,
      actor: str(formData.get("handedBy")) && str(formData.get("handedBy")) !== "—" ? str(formData.get("handedBy")) : "Admin / CRM",
      detail: "Diserahkan ke sales menjadi peluang.",
    });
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
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const opp = (await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.id, oppId)))[0];
    if (!opp) return { ok: false, error: "Peluang tidak ditemukan." };
    const value = formData.has("value") ? num(formData.get("value"), opp.value) : opp.value;
    // Kolom tanggal yang dikosongkan memang harus kosong tersimpan; hanya
    // form tanpa kolom itu (pop-up koreksi) yang mempertahankan nilai lama.
    const estCloseDate = formData.has("estCloseDate") ? str(formData.get("estCloseDate")) : opp.estCloseDate;
    const reversal = isStageReversal(opp.stage, stage);
    const reason = str(formData.get("reason")) || str(formData.get("lossNote"));
    const actor = await actorName(formData, opp.ownerId);
    // Catatan berlaku di tahap apa pun (catatan negosiasi), alasan hanya
    // saat kalah. Dulu catatan di luar tahap kalah dibuang diam-diam.
    const lossReasonId = stage === "kalah" ? num(formData.get("lossReasonId")) || opp.lossReasonId : null;
    const lossNote = formData.has("lossNote")
      ? str(formData.get("lossNote"))
      : stage === "kalah"
        ? reason || opp.lossNote
        : "";
    if (
      opp.stage === stage && opp.value === value && opp.estCloseDate === estCloseDate &&
      opp.lossReasonId === lossReasonId && opp.lossNote === lossNote
    ) {
      return { ok: true }; // anti dobel klik — hanya bila benar-benar tidak ada yang berubah
    }
    if (reversal && !reason) {
      return { ok: false, error: "Peluang sudah menang/kalah — gunakan tombol Koreksi / Buka lagi dan isi alasannya." };
    }
    if (reversal && !actor) return { ok: false, error: "Pelaku wajib dipilih." };
    if (opp.stage === "menang" && value !== opp.value && !reason) {
      return { ok: false, error: "Mengubah nilai closing yang sudah menang wajib lewat koreksi beralasan." };
    }
    if (stage === "kalah" && !lossReasonId && !lossNote) {
      return { ok: false, error: "Alasan tidak jadi wajib dipilih/diisi bila peluang kalah." };
    }
    const patch: Partial<typeof schema.salesOpportunities.$inferInsert> = { stage, value, estCloseDate, lossReasonId, lossNote };
    if (isClosedStage(stage)) {
      if (opp.stage !== stage) patch.closeDate = todayIso();
    } else {
      patch.closeDate = "";
    }
    const leadStage = leadStageForOppStage(stage);
    const writes: ReturnType<typeof auditInsert>[] = [
      db.update(schema.salesOpportunities).set(patch).where(eq(schema.salesOpportunities.id, oppId)) as never,
      db.update(schema.leads).set({
        stage: leadStage,
        lossReasonId: patch.lossReasonId,
        lossNote: patch.lossNote,
      }).where(eq(schema.leads.id, opp.leadId)) as never,
      auditInsert({
        entity: "peluang", entityId: oppId,
        action: reversal ? "pembalikan-tahap" : opp.stage === stage ? "koreksi-nilai" : "tahap-berubah",
        fromValue: opp.stage === stage ? String(opp.value) : opp.stage,
        toValue: opp.stage === stage ? String(value) : stage,
        amount: opp.stage === "menang" ? opp.value : value,
        reason, actor,
        detail: reversal && opp.stage === "menang"
          ? "Closing sales, omzet kampanye, counter menang, target & ROAS berkurang satu kali."
          : "",
        idempotencyKey: idem || null,
      }),
    ];
    await db.batch(writes as never);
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
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const q = (await db.select().from(schema.quotes).where(eq(schema.quotes.id, quoteId)))[0];
    if (!q) return { ok: false, error: "Penawaran tidak ditemukan." };
    if (q.status === status) return { ok: true }; // anti dobel klik
    const opp = (await db.select().from(schema.salesOpportunities).where(eq(schema.salesOpportunities.id, q.opportunityId)))[0];
    const lead = opp
      ? (await db.select().from(schema.leads).where(eq(schema.leads.id, opp.leadId)))[0]
      : undefined;
    const reason = str(formData.get("reason"));
    const actor = await actorName(formData, opp?.ownerId);
    const writes: ReturnType<typeof auditInsert>[] = [];
    let auditAmount = q.amount;
    let detail = "";
    if (status === "disetujui" && opp) {
      // Snapshot nilai peluang sebelum ditimpa nilai penawaran.
      writes.push(
        db.update(schema.quotes).set({ status, prevValue: opp.value }).where(eq(schema.quotes.id, quoteId)) as never,
        db.update(schema.salesOpportunities).set({ value: q.amount }).where(eq(schema.salesOpportunities.id, opp.id)) as never,
      );
      detail = `Nilai peluang ${opp.value} → ${q.amount} (snapshot tersimpan).`;
    } else if (q.status === "disetujui" && opp) {
      // Penawaran yang sudah disetujui ditolak/dibatalkan: nilai peluang
      // kembali, konsisten di pipeline, closing, kampanye, dan laporan.
      if (!reason) {
        return { ok: false, error: "Penawaran sudah disetujui — menolaknya wajib lewat tombol Koreksi beralasan." };
      }
      if (!actor) return { ok: false, error: "Pelaku wajib dipilih." };
      const allQuotes = await db.select().from(schema.quotes).where(eq(schema.quotes.opportunityId, opp.id));
      const restored = oppValueAfterQuoteRejected(allQuotes, q, lead?.estValue ?? opp.value);
      auditAmount = opp.value - restored;
      writes.push(
        db.update(schema.quotes).set({ status }).where(eq(schema.quotes.id, quoteId)) as never,
        db.update(schema.salesOpportunities).set({ value: restored }).where(eq(schema.salesOpportunities.id, opp.id)) as never,
      );
      detail = `Nilai peluang kembali ${opp.value} → ${restored}.`;
    } else {
      writes.push(db.update(schema.quotes).set({ status }).where(eq(schema.quotes.id, quoteId)) as never);
    }
    writes.push(auditInsert({
      entity: "penawaran", entityId: quoteId,
      action: q.status === "disetujui" && status !== "disetujui" ? "pembalikan-penawaran" : "status-penawaran",
      fromValue: q.status, toValue: status,
      amount: auditAmount, reason, actor, detail,
      idempotencyKey: idem || null,
    }));
    await db.batch(writes as never);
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
    const camp = (await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)))[0];
    if (!camp) return { ok: false, error: "Kampanye tidak ditemukan." };
    if (camp.status === "dihentikan") {
      return { ok: false, error: "Kampanye sudah dihentikan — biaya baru tidak bisa dicatat. Koreksi biaya lama tetap bisa." };
    }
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

/**
 * Koreksi biaya kampanye lewat dokumen koreksi (standar pembalikan):
 * baris asal tidak diubah/dihapus; baris koreksi bernilai negatif,
 * bertanggal hari ini (periode berjalan), menunjuk baris asal, menyimpan
 * snapshot nilai asal, beralasan + pelaku. Rapot terpakai & ROAS
 * berkurang satu kali; total koreksi tidak boleh melebihi nilai asal.
 */
export async function correctExpense(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const expenseId = num(formData.get("expenseId"));
  const amount = num(formData.get("amount"));
  const reason = str(formData.get("reason"));
  if (!expenseId) return { ok: false, error: "Biaya yang dikoreksi wajib dipilih." };
  if (!reason) return { ok: false, error: "Alasan koreksi wajib diisi." };
  try {
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const actor = await actorName(formData);
    if (!actor) return { ok: false, error: "Pelaku wajib dipilih." };
    const orig = (await db.select().from(schema.campaignExpenses).where(eq(schema.campaignExpenses.id, expenseId)))[0];
    if (!orig) return { ok: false, error: "Biaya asal tidak ditemukan." };
    if (orig.kind === "koreksi" || orig.amount <= 0) {
      return { ok: false, error: "Dokumen koreksi tidak bisa dikoreksi lagi — koreksi baris biaya asalnya." };
    }
    const siblings = await db.select().from(schema.campaignExpenses).where(eq(schema.campaignExpenses.campaignId, orig.campaignId));
    const already = correctedTotalFor(orig.id, siblings);
    const check = checkExpenseCorrection(orig.amount, already, amount);
    if (!check.ok) return { ok: false, error: check.error };
    await db.batch([
      db.insert(schema.campaignExpenses).values({
        campaignId: orig.campaignId, kind: "koreksi",
        note: `Koreksi biaya #${orig.id}: ${reason}`,
        amount: -amount, date: todayIso(),
        correctionOfId: orig.id, snapshotAmount: orig.amount,
      }) as never,
      auditInsert({
        entity: "biaya", entityId: orig.id, action: "koreksi-biaya",
        fromValue: String(orig.amount - already), toValue: String(check.remainingAfter),
        amount, reason, actor,
        detail: `Dokumen koreksi terhubung biaya asal #${orig.id} (snapshot Rp ${orig.amount.toLocaleString("id-ID")}); rapot terpakai & ROAS berkurang satu kali.`,
        idempotencyKey: idem || null,
      }),
    ] as never);
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal mengoreksi biaya" };
  }
}

/** Hentikan kampanye: status berubah, seluruh history tetap terbaca. */
export async function stopCampaign(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const campaignId = num(formData.get("campaignId"));
  const reason = str(formData.get("reason"));
  if (!campaignId) return { ok: false, error: "Kampanye wajib dipilih." };
  if (!reason) return { ok: false, error: "Alasan menghentikan wajib diisi." };
  try {
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const actor = await actorName(formData);
    if (!actor) return { ok: false, error: "Pelaku wajib dipilih." };
    const camp = (await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)))[0];
    if (!camp) return { ok: false, error: "Kampanye tidak ditemukan." };
    if (camp.status === "dihentikan") return { ok: true }; // anti dobel klik
    await db.batch([
      db.update(schema.campaigns).set({ status: "dihentikan" }).where(eq(schema.campaigns.id, campaignId)) as never,
      auditInsert({
        entity: "kampanye", entityId: campaignId, action: "kampanye-dihentikan",
        fromValue: camp.status, toValue: "dihentikan", reason, actor,
        detail: camp.name, idempotencyKey: idem || null,
      }),
    ] as never);
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menghentikan kampanye" };
  }
}

/** Jalankan lagi kampanye yang dihentikan (pembalikan penghentian, berlog). */
export async function resumeCampaign(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const campaignId = num(formData.get("campaignId"));
  const reason = str(formData.get("reason"));
  if (!campaignId) return { ok: false, error: "Kampanye wajib dipilih." };
  if (!reason) return { ok: false, error: "Alasan menjalankan lagi wajib diisi." };
  try {
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const actor = await actorName(formData);
    if (!actor) return { ok: false, error: "Pelaku wajib dipilih." };
    const camp = (await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)))[0];
    if (!camp) return { ok: false, error: "Kampanye tidak ditemukan." };
    if (camp.status === "berjalan") return { ok: true };
    await db.batch([
      db.update(schema.campaigns).set({ status: "berjalan" }).where(eq(schema.campaigns.id, campaignId)) as never,
      auditInsert({
        entity: "kampanye", entityId: campaignId, action: "kampanye-dijalankan-lagi",
        fromValue: camp.status, toValue: "berjalan", reason, actor,
        detail: camp.name, idempotencyKey: idem || null,
      }),
    ] as never);
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menjalankan lagi kampanye" };
  }
}

/**
 * Hapus beneran hanya untuk kampanye yang belum berdampak apa-apa
 * (belum ada lead, belum ada biaya). Yang sudah berdampak hanya bisa
 * dihentikan, history-nya tetap terbaca.
 */
export async function deleteCampaign(formData: FormData): Promise<ActionResult> {
  if (!db) return noDb();
  const campaignId = num(formData.get("campaignId"));
  const reason = str(formData.get("reason"));
  if (!campaignId) return { ok: false, error: "Kampanye wajib dipilih." };
  if (!reason) return { ok: false, error: "Alasan menghapus wajib diisi." };
  try {
    await ensureReversalSchema();
    const idem = str(formData.get("idempotencyKey"));
    if (await alreadyProcessed(idem)) return { ok: true };
    const actor = await actorName(formData);
    if (!actor) return { ok: false, error: "Pelaku wajib dipilih." };
    const camp = (await db.select().from(schema.campaigns).where(eq(schema.campaigns.id, campaignId)))[0];
    if (!camp) return { ok: false, error: "Kampanye tidak ditemukan." };
    const campLeads = await db.select({ id: schema.leads.id }).from(schema.leads).where(eq(schema.leads.campaignId, campaignId));
    const campExpenses = await db.select({ id: schema.campaignExpenses.id }).from(schema.campaignExpenses).where(eq(schema.campaignExpenses.campaignId, campaignId));
    if (campLeads.length > 0 || campExpenses.length > 0) {
      return { ok: false, error: "Kampanye sudah berdampak (ada lead/biaya) — tidak bisa dihapus, gunakan Hentikan." };
    }
    await db.batch([
      auditInsert({
        entity: "kampanye", entityId: campaignId, action: "kampanye-dihapus",
        fromValue: camp.status, toValue: "dihapus", reason, actor,
        detail: `${camp.name} (belum ada lead/biaya)`, idempotencyKey: idem || null,
      }),
      db.delete(schema.campaigns).where(eq(schema.campaigns.id, campaignId)) as never,
    ] as never);
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menghapus kampanye" };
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
    if (kind === "kanal") {
      const ada = await db.select().from(schema.channels).where(eq(schema.channels.name, name));
      if (ada.length) return { ok: false, error: `Kanal "${name}" sudah ada — tidak disimpan dobel.` };
      await db.insert(schema.channels).values({ name, kind: str(formData.get("sub")) || "digital" });
    } else if (kind === "wilayah") {
      const ada = await db.select().from(schema.regions).where(eq(schema.regions.name, name));
      if (ada.length) return { ok: false, error: `Wilayah "${name}" sudah ada — tidak disimpan dobel.` };
      await db.insert(schema.regions).values({ name });
    } else if (kind === "alasan") {
      const ada = await db.select().from(schema.lossReasons).where(eq(schema.lossReasons.name, name));
      if (ada.length) return { ok: false, error: `Alasan "${name}" sudah ada — tidak disimpan dobel.` };
      await db.insert(schema.lossReasons).values({ name });
    } else if (kind === "template") {
      if (!str(formData.get("body"))) {
        return { ok: false, error: "Isi template wajib diisi bila jenis = template pesan WA." };
      }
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
 * OperationKu). Gagal simpan TIDAK boleh ditelan diam-diam (pengguna
 * mengira tersimpan padahal tidak): pengguna dikembalikan ke halaman asal
 * dengan pesan error yang tampil di atas halaman (FormErrorBanner).
 */
async function wrap(fn: (f: FormData) => Promise<ActionResult>, formData: FormData): Promise<void> {
  const res = await fn(formData);
  if (res.ok) return;
  const message = res.error || "Gagal menyimpan — coba lagi.";
  const referer = (await headers()).get("referer");
  if (referer) {
    const url = new URL(referer);
    url.searchParams.set("formError", message);
    redirect(url.pathname + url.search);
  }
  throw new Error(message);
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
