import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { ensureReversalSchema } from "@/db/ensure";
import { campaignStats, closingValueForLead, correctedTotalFor } from "./reversal";
import * as schema from "@/db/schema";
import * as seed from "./seed-data";
import { daysSince, todayIso } from "./format";
import type { Score, Stage } from "./seed-data";

export const SCORE_STYLE: Record<Score, string> = {
  panas: "bg-red-700 text-white",
  hangat: "bg-amber-100 text-amber-900",
  dingin: "bg-sky-100 text-sky-900",
};

export const STAGE_STYLE: Record<Stage, string> = {
  baru: "bg-sky-100 text-sky-900",
  dihubungi: "bg-amber-100 text-amber-900",
  tertarik: "bg-violet-100 text-violet-900",
  penawaran: "bg-blue-100 text-blue-900",
  negosiasi: "bg-orange-100 text-orange-900",
  menang: "bg-emerald-700 text-white",
  kalah: "bg-slate-200 text-slate-600",
};

export type ContactView = {
  id: number; name: string; company: string; wa: string; email: string;
  address: string; region: string; mapsUrl: string; interest: string;
  tags: string; active: boolean; optOut: boolean;
};

export type ChannelView = { id: number; name: string; kind: string; syncMode: string; active: boolean };
export type UserView = { id: number; name: string; role: string; wa: string; active: boolean };

export type CampaignView = {
  id: number; name: string; goal: string; channels: string; code: string;
  startDate: string; endDate: string; budget: number; targetLeads: number;
  targetClosings: number; targetValue: number; status: string;
  spent: number; leadCount: number; closingCount: number; closingValue: number;
  roas: number; // closingValue / spent (0 bila belum ada biaya)
};

export type ExpenseView = {
  id: number; kind: string; note: string; amount: number; date: string;
  correctionOfId: number | null; snapshotAmount: number | null;
  correctedTotal: number; // untuk baris asal: total koreksi yang sudah tercatat
  remaining: number; // sisa yang masih boleh dikoreksi
};

export type AuditView = {
  id: number; entity: string; entityId: number; action: string;
  fromValue: string; toValue: string; amount: number;
  reason: string; actor: string; detail: string; waktu: string;
};

export type LeadView = {
  id: number; contactId: number; contactName: string; company: string; wa: string;
  email: string; region: string; interest: string; channel: string; campaign: string;
  entry: string; stage: Stage; score: Score; owner: string; ownerId: number;
  need: string; estQty: number; estValue: number; closingValue: number; enteredAt: string;
  lossReasonId: number; lossNote: string;
  firstContactAt: string; daysWaiting: number | null; interactionCount: number;
  lastInteraction: string; hasOpportunity: boolean;
};

export type InteractionView = { id: number; leadId: number; contactName: string; kind: string; by: string; result: string; date: string };
export type TaskView = { id: number; leadId: number; contactName: string; owner: string; title: string; dueDate: string; status: string; doneAt: string; overdue: boolean };
export type OpportunityView = {
  id: number; leadId: number; contactName: string; company: string; owner: string;
  stage: Stage; value: number; estCloseDate: string; closeDate: string;
  lossReasonId: number; lossNote: string;
  handedBy: string; handedAt: string; quoteCount: number; latestQuoteStatus: string;
};
export type QuoteView = { id: number; opportunityId: number; leadContact: string; version: number; title: string; amount: number; detail: string; status: string; date: string };
export type SegmentView = { id: number; name: string; rule: string; region: string; score: string; stage: string; interest: string; memberCount: number };
export type SyncLogView = { id: number; channel: string; kind: string; source: string; rowsIn: number; rowsOk: number; rowsRejected: number; note: string; date: string };
export type MasterView = {
  stages: { id: number; name: string; label: string; seq: number; isWon: boolean; isLost: boolean }[];
  lossReasons: { id: number; name: string }[];
  regions: { id: number; name: string }[];
  templates: { id: number; name: string; channel: string; body: string }[];
};

/* ------------------------- seed fallback ------------------------- */

function seedContacts(): ContactView[] {
  return seed.CONTACTS.map((c, i) => ({
    id: i + 1, name: c.name, company: c.company, wa: c.wa, email: c.email,
    address: c.address, region: c.region, mapsUrl: "", interest: c.interest,
    tags: c.tags, active: true, optOut: false,
  }));
}

function seedChannels(): ChannelView[] {
  return seed.CHANNELS.map((c, i) => ({ id: i + 1, name: c.name, kind: c.kind, syncMode: c.syncMode, active: true }));
}

function seedUsers(): UserView[] {
  return seed.USERS.map((u, i) => ({ id: i + 1, name: u.name, role: u.role, wa: u.wa, active: true }));
}

function seedCampaigns(): CampaignView[] {
  const leads = seedLeads();
  const opps = seedOpportunities();
  return seed.CAMPAIGNS.map((c, i) => {
    const stats = campaignStats(
      i + 1,
      leads.map((l) => ({ id: l.id, stage: l.stage, estValue: l.estValue, campaignId: l.campaign === c.name ? i + 1 : null })),
      opps,
      seed.EXPENSES.filter((e) => e.campaign === c.name),
    );
    return {
      id: i + 1, name: c.name, goal: c.goal, channels: c.channels, code: c.code,
      startDate: c.startDate, endDate: c.endDate, budget: c.budget,
      targetLeads: c.targetLeads, targetClosings: c.targetClosings, targetValue: c.targetValue,
      status: c.status, ...stats,
    };
  });
}

function seedLeads(): LeadView[] {
  const contacts = seedContacts();
  return seed.LEADS.map((l, i) => {
    const c = contacts.find((x) => x.name === l.contact)!;
    const ints = seed.INTERACTIONS.filter((x) => x.leadContact === l.contact);
    const hasOpp = seed.OPPORTUNITIES.some((o) => o.leadContact === l.contact);
    return {
      id: i + 1, contactId: c.id, contactName: c.name, company: c.company, wa: c.wa,
      email: c.email, region: c.region, interest: c.interest, channel: l.channel,
      campaign: l.campaign, entry: l.entry, stage: l.stage, score: l.score,
      owner: l.owner, ownerId: seedUsers().find((u) => u.name === l.owner)?.id ?? 0,
      need: l.need, estQty: l.estQty, estValue: l.estValue,
      closingValue: closingValueForLead(
        { id: i + 1, stage: l.stage, estValue: l.estValue },
        seed.OPPORTUNITIES.map((o) => ({
          leadId: seed.LEADS.findIndex((x) => x.contact === o.leadContact) + 1,
          stage: o.stage, value: o.value,
        })).filter((o) => o.leadId > 0),
      ),
      enteredAt: l.enteredAt,
      firstContactAt: l.firstContactAt,
      daysWaiting: l.firstContactAt ? null : daysSince(l.enteredAt),
      lossReasonId: 0, lossNote: "", interactionCount: ints.length,
      lastInteraction: ints.length ? ints[ints.length - 1].date : "",
      hasOpportunity: hasOpp,
    };
  });
}

function seedInteractions(): InteractionView[] {
  const leads = seedLeads();
  return seed.INTERACTIONS.map((x, i) => ({
    id: i + 1, leadId: leads.find((l) => l.contactName === x.leadContact)?.id ?? 0,
    contactName: x.leadContact, kind: x.kind, by: x.by, result: x.result, date: x.date,
  }));
}

function seedTasks(): TaskView[] {
  const leads = seedLeads();
  const today = todayIso();
  return seed.TASKS.map((t, i) => ({
    id: i + 1, leadId: leads.find((l) => l.contactName === t.leadContact)?.id ?? 0,
    contactName: t.leadContact, owner: t.owner, title: t.title, dueDate: t.dueDate,
    status: t.status, doneAt: t.doneAt, overdue: t.status === "terbuka" && t.dueDate < today,
  }));
}

function seedOpportunities(): OpportunityView[] {
  const leads = seedLeads();
  return seed.OPPORTUNITIES.map((o, i) => {
    const lead = leads.find((l) => l.contactName === o.leadContact)!;
    const quotes = seed.QUOTES.filter((q) => q.leadContact === o.leadContact);
    return {
      id: i + 1, leadId: lead.id, contactName: lead.contactName, company: lead.company,
      owner: o.owner, stage: o.stage, value: o.value, estCloseDate: o.estCloseDate,
      closeDate: o.closeDate, lossReasonId: 0, lossNote: "", handedBy: o.handedBy, handedAt: o.handedAt,
      quoteCount: quotes.length, latestQuoteStatus: quotes.length ? quotes[quotes.length - 1].status : "—",
    };
  });
}

function seedQuotes(): QuoteView[] {
  const opps = seedOpportunities();
  return seed.QUOTES.map((q, i) => ({
    id: i + 1, opportunityId: opps.find((o) => o.contactName === q.leadContact)?.id ?? 0,
    leadContact: q.leadContact, version: q.version, title: q.title, amount: q.amount,
    detail: q.detail, status: q.status, date: q.date,
  }));
}

function seedSegments(): SegmentView[] {
  const leads = seedLeads();
  return seed.SEGMENTS.map((s, i) => ({
    id: i + 1, name: s.name, rule: s.rule, region: s.region, score: s.score,
    stage: s.stage, interest: s.interest,
    memberCount: leads.filter((l) => {
      if (s.region && l.region !== s.region) return false;
      if (s.score && l.score !== s.score) return false;
      if (s.stage && l.stage !== s.stage) return false;
      if (s.interest && !l.interest.toLowerCase().includes(s.interest.toLowerCase().replace("box kemasan ", ""))) return false;
      if (s.name.includes("belum closing") && l.stage === "menang") return false;
      return true;
    }).length,
  }));
}

function seedSyncLogs(): SyncLogView[] {
  return seed.SYNC_LOGS.map((s, i) => ({
    id: i + 1, channel: s.channel, kind: s.kind, source: s.source, rowsIn: s.rowsIn,
    rowsOk: s.rowsOk, rowsRejected: s.rowsRejected, note: s.note, date: s.date,
  }));
}

function seedMasters(): MasterView {
  return {
    stages: seed.PIPELINE_STAGES.map((s, i) => ({ id: i + 1, name: s.name, label: s.label, seq: s.seq, isWon: s.isWon, isLost: s.isLost })),
    lossReasons: seed.LOSS_REASONS.map((r, i) => ({ id: i + 1, name: r.name })),
    regions: seed.REGIONS.map((r, i) => ({ id: i + 1, name: r.name })),
    templates: seed.TEMPLATES.map((t, i) => ({ id: i + 1, name: t.name, channel: t.channel, body: t.body })),
  };
}

/* ------------------------- loaders (DB dulu, seed bila belum ada DB) ------------------------- */

export async function loadContacts(): Promise<ContactView[]> {
  if (!db) return seedContacts();
  const [rows, companies, regions] = await Promise.all([
    db.select().from(schema.contacts).orderBy(asc(schema.contacts.id)),
    db.select().from(schema.contactCompanies),
    db.select().from(schema.regions),
  ]);
  return rows.map((c) => ({
    id: c.id, name: c.name,
    company: companies.find((x) => x.id === c.companyId)?.name ?? "—",
    wa: c.wa, email: c.email, address: c.address,
    region: regions.find((x) => x.id === c.regionId)?.name ?? "—",
    mapsUrl: c.mapsUrl, interest: c.interest, tags: c.tags,
    active: c.active, optOut: c.optOut,
  }));
}

export async function loadChannels(): Promise<ChannelView[]> {
  if (!db) return seedChannels();
  const rows = await db.select().from(schema.channels).orderBy(asc(schema.channels.id));
  return rows.map((c) => ({ id: c.id, name: c.name, kind: c.kind, syncMode: c.syncMode, active: c.active }));
}

export async function loadUsers(): Promise<UserView[]> {
  if (!db) return seedUsers();
  const rows = await db.select().from(schema.users).orderBy(asc(schema.users.id));
  return rows.map((u) => ({ id: u.id, name: u.name, role: u.role, wa: u.wa, active: u.active }));
}

export async function loadCampaigns(): Promise<CampaignView[]> {
  if (!db) return seedCampaigns();
  await ensureReversalSchema();
  const [rows, expenses, leads, opps] = await Promise.all([
    db.select().from(schema.campaigns).orderBy(asc(schema.campaigns.id)),
    db.select().from(schema.campaignExpenses),
    db.select().from(schema.leads),
    db.select().from(schema.salesOpportunities),
  ]);
  return rows.map((c) => ({
    id: c.id, name: c.name, goal: c.goal, channels: c.channelIds, code: c.code,
    startDate: c.startDate, endDate: c.endDate, budget: c.budget,
    targetLeads: c.targetLeads, targetClosings: c.targetClosings, targetValue: c.targetValue,
    status: c.status,
    ...campaignStats(c.id, leads, opps, expenses.filter((e) => e.campaignId === c.id)),
  }));
}

export async function loadCampaignExpenses(campaignId: number): Promise<ExpenseView[]> {
  if (!db) {
    const camp = seed.CAMPAIGNS[campaignId - 1];
    if (!camp) return [];
    return seed.EXPENSES.filter((e) => e.campaign === camp.name).map((e, i) => ({
      id: i + 1, kind: e.kind, note: e.note, amount: e.amount, date: e.date,
      correctionOfId: null, snapshotAmount: null, correctedTotal: 0, remaining: e.amount,
    }));
  }
  await ensureReversalSchema();
  const rows = await db.select().from(schema.campaignExpenses).orderBy(asc(schema.campaignExpenses.id));
  const mine = rows.filter((r) => r.campaignId === campaignId);
  return mine.map((r) => {
    const correctedTotal = r.kind === "koreksi" ? 0 : correctedTotalFor(r.id, mine);
    return {
      id: r.id, kind: r.kind, note: r.note, amount: r.amount, date: r.date,
      correctionOfId: r.correctionOfId, snapshotAmount: r.snapshotAmount,
      correctedTotal,
      remaining: r.kind === "koreksi" ? 0 : r.amount - correctedTotal,
    };
  });
}

export async function loadLeads(): Promise<LeadView[]> {
  if (!db) return seedLeads();
  const [rows, contacts, channels, campaigns, users, interactions, opps] = await Promise.all([
    db.select().from(schema.leads).orderBy(asc(schema.leads.id)),
    loadContacts(),
    loadChannels(),
    loadCampaigns(),
    loadUsers(),
    db.select().from(schema.interactions),
    db.select().from(schema.salesOpportunities),
  ]);
  return rows.map((l) => {
    const c = contacts.find((x) => x.id === l.contactId);
    const ints = interactions.filter((x) => x.leadId === l.id);
    return {
      id: l.id, contactId: l.contactId, contactName: c?.name ?? "—", company: c?.company ?? "—",
      wa: c?.wa ?? "", email: c?.email ?? "", region: c?.region ?? "—", interest: c?.interest ?? "",
      channel: channels.find((x) => x.id === l.channelId)?.name ?? "—",
      campaign: campaigns.find((x) => x.id === l.campaignId)?.name ?? "",
      entry: l.entry, stage: l.stage as Stage, score: l.score as Score,
      owner: users.find((u) => u.id === l.ownerId)?.name ?? "—", ownerId: l.ownerId ?? 0,
      need: l.need, estQty: l.estQty, estValue: l.estValue,
      closingValue: closingValueForLead(l, opps), enteredAt: l.enteredAt,
      lossReasonId: l.lossReasonId ?? 0, lossNote: l.lossNote,
      firstContactAt: l.firstContactAt,
      daysWaiting: l.firstContactAt ? null : daysSince(l.enteredAt),
      interactionCount: ints.length,
      lastInteraction: ints.length ? ints[ints.length - 1].date : "",
      hasOpportunity: opps.some((o) => o.leadId === l.id),
    };
  });
}

export async function loadLeadDetail(id: number) {
  const leads = await loadLeads();
  const lead = leads.find((l) => l.id === id);
  if (!lead) return null;
  const [interactions, tasks, opps, quotes] = await Promise.all([
    loadInteractions(), loadTasks(), loadOpportunities(), loadQuotes(),
  ]);
  return {
    lead,
    interactions: interactions.filter((x) => x.leadId === id),
    tasks: tasks.filter((x) => x.leadId === id),
    opportunities: opps.filter((x) => x.leadId === id),
    quotes: quotes.filter((q) => opps.some((o) => o.leadId === id && o.id === q.opportunityId)),
  };
}

export async function loadInteractions(): Promise<InteractionView[]> {
  if (!db) return seedInteractions();
  const [rows, leads, users] = await Promise.all([
    db.select().from(schema.interactions).orderBy(asc(schema.interactions.date)),
    loadLeads(), loadUsers(),
  ]);
  return rows.map((x) => ({
    id: x.id, leadId: x.leadId,
    contactName: leads.find((l) => l.id === x.leadId)?.contactName ?? "—",
    kind: x.kind, by: users.find((u) => u.id === x.byUserId)?.name ?? "—",
    result: x.result, date: x.date,
  }));
}

export async function loadTasks(): Promise<TaskView[]> {
  if (!db) return seedTasks();
  const [rows, leads, users] = await Promise.all([
    db.select().from(schema.followupTasks).orderBy(asc(schema.followupTasks.dueDate)),
    loadLeads(), loadUsers(),
  ]);
  const today = todayIso();
  return rows.map((t) => ({
    id: t.id, leadId: t.leadId,
    contactName: leads.find((l) => l.id === t.leadId)?.contactName ?? "—",
    owner: users.find((u) => u.id === t.ownerId)?.name ?? "—",
    title: t.title, dueDate: t.dueDate, status: t.status, doneAt: t.doneAt,
    overdue: t.status === "terbuka" && t.dueDate < today,
  }));
}

export async function loadOpportunities(): Promise<OpportunityView[]> {
  if (!db) return seedOpportunities();
  const [rows, leads, users, quotes] = await Promise.all([
    db.select().from(schema.salesOpportunities).orderBy(asc(schema.salesOpportunities.id)),
    loadLeads(), loadUsers(), db.select().from(schema.quotes),
  ]);
  return rows.map((o) => {
    const lead = leads.find((l) => l.id === o.leadId);
    const qs = quotes.filter((q) => q.opportunityId === o.id);
    return {
      id: o.id, leadId: o.leadId, contactName: lead?.contactName ?? "—",
      company: lead?.company ?? "—", owner: users.find((u) => u.id === o.ownerId)?.name ?? "—",
      stage: o.stage as Stage, value: o.value, estCloseDate: o.estCloseDate,
      closeDate: o.closeDate, lossReasonId: o.lossReasonId ?? 0, lossNote: o.lossNote, handedBy: o.handedBy, handedAt: o.handedAt,
      quoteCount: qs.length, latestQuoteStatus: qs.length ? qs[qs.length - 1].status : "—",
    };
  });
}

export async function loadQuotes(): Promise<QuoteView[]> {
  if (!db) return seedQuotes();
  await ensureReversalSchema();
  const [rows, opps, leads] = await Promise.all([
    db.select().from(schema.quotes).orderBy(asc(schema.quotes.id)),
    loadOpportunities(), loadLeads(),
  ]);
  return rows.map((q) => ({
    id: q.id, opportunityId: q.opportunityId,
    leadContact: leads.find((l) => l.id === opps.find((o) => o.id === q.opportunityId)?.leadId)?.contactName ?? "—",
    version: q.version, title: q.title, amount: q.amount, detail: q.detail,
    status: q.status, date: q.date,
  }));
}

export async function loadSegments(): Promise<SegmentView[]> {
  if (!db) return seedSegments();
  const [rows, regions] = await Promise.all([
    db.select().from(schema.segments).orderBy(asc(schema.segments.id)),
    db.select().from(schema.regions),
  ]);
  const leads = await loadLeads();
  return rows.map((s) => {
    const region = regions.find((r) => r.id === s.regionId)?.name ?? "";
    return {
      id: s.id, name: s.name, rule: s.rule, region,
      score: s.score, stage: s.stage, interest: s.interest,
      memberCount: leads.filter((l) => {
        if (region && l.region !== region) return false;
        if (s.score && l.score !== s.score) return false;
        if (s.stage && l.stage !== s.stage) return false;
        // Minat segmen harus benar-benar menyaring: dulu asal terisi apa pun,
        // yang dicari selalu kata "box" — minat lain tidak pernah berpengaruh.
        if (s.interest && !l.interest.toLowerCase().includes(s.interest.toLowerCase())) return false;
        return true;
      }).length,
    };
  });
}

export async function loadSyncLogs(): Promise<SyncLogView[]> {
  if (!db) return seedSyncLogs();
  const [rows, channels] = await Promise.all([
    db.select().from(schema.syncLogs).orderBy(asc(schema.syncLogs.date)),
    loadChannels(),
  ]);
  return rows.map((r) => ({
    id: r.id, channel: channels.find((c) => c.id === r.channelId)?.name ?? "—",
    kind: r.kind, source: r.source, rowsIn: r.rowsIn, rowsOk: r.rowsOk,
    rowsRejected: r.rowsRejected, note: r.note, date: r.date,
  }));
}

export async function loadMasters(): Promise<MasterView> {
  if (!db) return seedMasters();
  const [stages, reasons, regions, templates] = await Promise.all([
    db.select().from(schema.pipelineStages).orderBy(asc(schema.pipelineStages.seq)),
    db.select().from(schema.lossReasons).orderBy(asc(schema.lossReasons.id)),
    db.select().from(schema.regions).orderBy(asc(schema.regions.id)),
    db.select().from(schema.messageTemplates).orderBy(asc(schema.messageTemplates.id)),
  ]);
  return {
    stages: stages.map((s) => ({ id: s.id, name: s.name, label: s.label, seq: s.seq, isWon: s.isWon, isLost: s.isLost })),
    lossReasons: reasons.map((r) => ({ id: r.id, name: r.name })),
    regions: regions.map((r) => ({ id: r.id, name: r.name })),
    templates: templates.map((t) => ({ id: t.id, name: t.name, channel: t.channel, body: t.body })),
  };
}

/** Audit log perubahan tahap & pembalikan/koreksi, terbaru dulu. */
export async function loadAuditLogs(): Promise<AuditView[]> {
  if (!db) return [];
  await ensureReversalSchema();
  try {
    const rows = await db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.id)).limit(300);
    return rows.map((r) => ({
      id: r.id, entity: r.entity, entityId: r.entityId, action: r.action,
      fromValue: r.fromValue, toValue: r.toValue, amount: r.amount,
      reason: r.reason, actor: r.actor, detail: r.detail,
      waktu: r.createdAt
        ? new Date(r.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })
        : "",
    }));
  } catch {
    return [];
  }
}

/** Corong konversi bulan berjalan (untuk dashboard & laporan). */
export function funnel(leads: LeadView[]) {
  const at = (stages: Stage[]) => leads.filter((l) => stages.includes(l.stage)).length;
  const masuk = leads.length;
  const dihubungi = at(["dihubungi", "tertarik", "penawaran", "negosiasi", "menang"]);
  const tertarik = at(["tertarik", "penawaran", "negosiasi", "menang"]);
  const penawaran = at(["penawaran", "negosiasi", "menang"]);
  const menang = at(["menang"]);
  const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
  return [
    { label: "Lead masuk", count: masuk, pct: 100 },
    { label: "Dihubungi", count: dihubungi, pct: pct(dihubungi, masuk) },
    { label: "Tertarik", count: tertarik, pct: pct(tertarik, masuk) },
    { label: "Penawaran", count: penawaran, pct: pct(penawaran, masuk) },
    { label: "Closing menang", count: menang, pct: pct(menang, masuk) },
  ];
}
