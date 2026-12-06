/**
 * Seed MarketingKu Tahap 1 ke Neon.
 * Jalankan:  npx drizzle-kit migrate && npm run db:seed
 * Membutuhkan DATABASE_URL: lokal dari .env.local, di Vercel dari
 * Environment Variables (langsung jadi process.env, tanpa file).
 * TIDAK memakai drizzle-kit push --force.
 * Catatan: drizzle-kit migrate kadang keluar kode 0 tanpa membuat tabel
 * (driver HTTP). Setelah migrate, periksa tabel benar-benar ada di Neon;
 * kalau belum, terapkan migrasi manual lewat HTTP driver + baris jurnal.
 */
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import { eq } from "drizzle-orm";
import { db } from "./index";
import * as schema from "./schema";
import * as seed from "@/lib/seed-data";

async function main() {
  if (!db) throw new Error("DATABASE_URL belum diisi");

  // Data master: wilayah, tahap pipeline, alasan, template, kanal.
  const regionIds = new Map<string, number>();
  for (const r of seed.REGIONS) {
    const rows = await db.insert(schema.regions).values({ name: r.name }).onConflictDoNothing().returning({ id: schema.regions.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) id = (await db.select().from(schema.regions).where(eq(schema.regions.name, r.name)))[0]?.id;
    if (id) regionIds.set(r.name, id);
  }
  for (const s of seed.PIPELINE_STAGES) {
    await db
      .insert(schema.pipelineStages)
      .values({ name: s.name, label: s.label, seq: s.seq, isWon: s.isWon, isLost: s.isLost })
      .onConflictDoNothing();
  }
  const lossIds = new Map<string, number>();
  for (const r of seed.LOSS_REASONS) {
    const rows = await db.insert(schema.lossReasons).values({ name: r.name }).onConflictDoNothing().returning({ id: schema.lossReasons.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) id = (await db.select().from(schema.lossReasons).where(eq(schema.lossReasons.name, r.name)))[0]?.id;
    if (id) lossIds.set(r.name, id);
  }
  for (const t of seed.TEMPLATES) {
    await db.insert(schema.messageTemplates).values({ name: t.name, channel: t.channel, body: t.body }).onConflictDoNothing();
  }
  const channelIds = new Map<string, number>();
  for (const c of seed.CHANNELS) {
    const rows = await db
      .insert(schema.channels)
      .values({ name: c.name, kind: c.kind, syncMode: c.syncMode })
      .onConflictDoNothing()
      .returning({ id: schema.channels.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) id = (await db.select().from(schema.channels).where(eq(schema.channels.name, c.name)))[0]?.id;
    if (id) channelIds.set(c.name, id);
  }

  // Pengguna (5 peran).
  const userIds = new Map<string, number>();
  for (const u of seed.USERS) {
    const rows = await db
      .insert(schema.users)
      .values({ name: u.name, role: u.role, wa: u.wa, isExample: true })
      .returning({ id: schema.users.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) id = (await db.select().from(schema.users).where(eq(schema.users.name, u.name)))[0]?.id;
    if (id) userIds.set(u.name, id);
  }

  // Perusahaan kontak.
  const companyIds = new Map<string, number>();
  for (const c of seed.COMPANIES) {
    const rows = await db
      .insert(schema.contactCompanies)
      .values({ name: c.name, kind: c.kind, regionId: regionIds.get(c.region) ?? null, address: c.address, isExample: true })
      .onConflictDoNothing()
      .returning({ id: schema.contactCompanies.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) id = (await db.select().from(schema.contactCompanies).where(eq(schema.contactCompanies.name, c.name)))[0]?.id;
    if (id) companyIds.set(c.name, id);
  }

  // Kontak.
  const contactIds = new Map<string, number>();
  for (const c of seed.CONTACTS) {
    const rows = await db
      .insert(schema.contacts)
      .values({
        name: c.name, companyId: companyIds.get(c.company) ?? null, wa: c.wa, email: c.email,
        address: c.address, regionId: regionIds.get(c.region) ?? null, interest: c.interest,
        tags: c.tags, isExample: true,
      })
      .returning({ id: schema.contacts.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) {
      const all = await db.select().from(schema.contacts);
      id = all.find((x) => x.wa === c.wa)?.id;
    }
    if (id) contactIds.set(c.name, id);
  }

  // Kampanye + pengeluaran.
  const campaignIds = new Map<string, number>();
  for (const c of seed.CAMPAIGNS) {
    const rows = await db
      .insert(schema.campaigns)
      .values({
        name: c.name, goal: c.goal, channelIds: c.channels, code: c.code,
        startDate: c.startDate, endDate: c.endDate, budget: c.budget,
        targetLeads: c.targetLeads, targetClosings: c.targetClosings,
        targetValue: c.targetValue, status: c.status, isExample: true,
      })
      .returning({ id: schema.campaigns.id });
    let id: number | undefined = rows[0]?.id;
    if (!id) id = (await db.select().from(schema.campaigns).where(eq(schema.campaigns.name, c.name)))[0]?.id;
    if (id) campaignIds.set(c.name, id);
  }
  for (const e of seed.EXPENSES) {
    const cid = campaignIds.get(e.campaign);
    if (!cid) continue;
    await db.insert(schema.campaignExpenses).values({ campaignId: cid, kind: e.kind, note: e.note, amount: e.amount, date: e.date });
  }

  // Lead.
  const leadIds = new Map<string, number>();
  for (const l of seed.LEADS) {
    const contactId = contactIds.get(l.contact);
    if (!contactId) continue;
    const rows = await db
      .insert(schema.leads)
      .values({
        contactId, channelId: channelIds.get(l.channel) ?? null,
        campaignId: l.campaign ? campaignIds.get(l.campaign) ?? null : null,
        entry: l.entry, stage: l.stage, score: l.score,
        ownerId: userIds.get(l.owner) ?? null, need: l.need, estQty: l.estQty,
        estValue: l.estValue, enteredAt: l.enteredAt, firstContactAt: l.firstContactAt,
        isExample: true,
      })
      .returning({ id: schema.leads.id });
    if (rows[0]) leadIds.set(l.contact, rows[0].id);
  }

  // Interaksi.
  for (const x of seed.INTERACTIONS) {
    const leadId = leadIds.get(x.leadContact);
    if (!leadId) continue;
    await db.insert(schema.interactions).values({
      leadId, kind: x.kind, byUserId: userIds.get(x.by) ?? null, result: x.result, date: x.date,
    });
  }

  // Tugas follow-up.
  for (const t of seed.TASKS) {
    const leadId = leadIds.get(t.leadContact);
    if (!leadId) continue;
    await db.insert(schema.followupTasks).values({
      leadId, ownerId: userIds.get(t.owner) ?? null, title: t.title,
      dueDate: t.dueDate, status: t.status, doneAt: t.doneAt,
    });
  }

  // Peluang + penawaran.
  const oppIds = new Map<string, number>();
  for (const o of seed.OPPORTUNITIES) {
    const leadId = leadIds.get(o.leadContact);
    if (!leadId) continue;
    const rows = await db
      .insert(schema.salesOpportunities)
      .values({
        leadId, ownerId: userIds.get(o.owner) ?? null, stage: o.stage, value: o.value,
        estCloseDate: o.estCloseDate, closeDate: o.closeDate,
        handedBy: o.handedBy, handedAt: o.handedAt, isExample: true,
      })
      .returning({ id: schema.salesOpportunities.id });
    if (rows[0]) oppIds.set(o.leadContact, rows[0].id);
  }
  for (const q of seed.QUOTES) {
    const oppId = oppIds.get(q.leadContact);
    if (!oppId) continue;
    await db.insert(schema.quotes).values({
      opportunityId: oppId, version: q.version, title: q.title, amount: q.amount,
      detail: q.detail, status: q.status, date: q.date,
    });
  }

  // Segmen + log sinkronisasi/impor.
  for (const s of seed.SEGMENTS) {
    await db.insert(schema.segments).values({
      name: s.name, rule: s.rule, regionId: s.region ? regionIds.get(s.region) ?? null : null,
      score: s.score, stage: s.stage, interest: s.interest, isExample: true,
    });
  }
  for (const s of seed.SYNC_LOGS) {
    await db.insert(schema.syncLogs).values({
      channelId: channelIds.get(s.channel) ?? null, kind: s.kind, source: s.source,
      rowsIn: s.rowsIn, rowsOk: s.rowsOk, rowsRejected: s.rowsRejected,
      note: s.note, date: s.date,
    });
  }

  console.log("Seed MarketingKu selesai:");
  console.log(`  wilayah ${regionIds.size}, kanal ${channelIds.size}, pengguna ${userIds.size}`);
  console.log(`  perusahaan ${companyIds.size}, kontak ${contactIds.size}, kampanye ${campaignIds.size}`);
  console.log(`  lead ${leadIds.size}, peluang ${oppIds.size}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
