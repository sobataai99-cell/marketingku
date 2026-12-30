import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/**
 * MarketingKu Tahap 1 — skema Postgres (Neon, region Singapore).
 * Sumber: blueprint MarketingKu hal. 15 — 12 tabel inti + pengguna +
 * data master (tahap pipeline, alasan tidak jadi, wilayah, template pesan).
 * Total 17 tabel.
 *
 * Uang disimpan sebagai integer rupiah. Tanggal disimpan sebagai teks
 * YYYY-MM-DD supaya gampang diisi dari formulir dan dihitung selisih harinya.
 *
 * Skor lead: panas | hangat | dingin (blueprint hal. 6).
 * Tahap lead/pipeline (blueprint hal. 8): baru | dihubungi | tertarik |
 * penawaran | negosiasi | menang | kalah.
 * Cara masuk lead: otomatis | manual | impor (otomatis baru aktif Tahap 2;
 * Tahap 1 semua lead masuk lewat manual / impor — lihat /kanal).
 * Status tugas: terbuka | selesai. Status peluang: aktif | menang | kalah.
 * Status penawaran: draf | dikirim | disetujui | ditolak.
 * Peran (blueprint hal. 15): Pemilik | Manager Marketing | Admin / CRM |
 * Sales | Tim Lapangan.
 */

/** Satu orang = satu kartu kontak. Lead, interaksi, peluang menempel di sini. */
export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  companyId: integer("company_id").references(() => contactCompanies.id),
  wa: text("wa").notNull().default(""), // nomor WhatsApp — kunci anti-duplikat
  email: text("email").notNull().default(""), // kunci anti-duplikat kedua
  address: text("address").notNull().default(""),
  regionId: integer("region_id").references(() => regions.id),
  mapsUrl: text("maps_url").notNull().default(""), // tautan lokasi Google Maps
  interest: text("interest").notNull().default(""), // produk/layanan yang diminati
  tags: text("tags").notNull().default(""), // label, dipisah koma
  active: boolean("active").notNull().default(true), // false = ditandai nonaktif, bukan dihapus
  optOut: boolean("opt_out").notNull().default(false), // berhenti dari broadcast
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Perusahaan / usaha si kontak (toko roti, warung, bengkel, dst.). */
export const contactCompanies = pgTable("contact_companies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  kind: text("kind").notNull().default(""), // mis. "Toko roti"
  regionId: integer("region_id").references(() => regions.id),
  address: text("address").notNull().default(""),
  mapsUrl: text("maps_url").notNull().default(""),
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Kanal / sumber lead — data master, bisa ditambah tanpa ubah program. */
export const channels = pgTable("channels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // mis. "Instagram"
  kind: text("kind").notNull().default(""), // digital | cetak | offline | kemitraan
  /** Tahap 1: semua "manual". Otomatis baru disiapkan Tahap 2. */
  syncMode: text("sync_mode").notNull().default("manual"), // manual | otomatis
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Kampanye — wadah penghubung antara uang yang dikeluarkan dan lead masuk. */
export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  goal: text("goal").notNull().default(""),
  channelIds: text("channel_ids").notNull().default(""), // nama kanal, dipisah koma
  code: text("code").notNull().default(""), // kode unik / QR untuk cetak & offline
  startDate: text("start_date").notNull().default(""),
  endDate: text("end_date").notNull().default(""),
  budget: integer("budget").notNull().default(0), // rupiah
  targetLeads: integer("target_leads").notNull().default(0),
  targetClosings: integer("target_closings").notNull().default(0),
  targetValue: integer("target_value").notNull().default(0), // rupiah
  status: text("status").notNull().default("berjalan"), // berjalan | selesai | draf | dihentikan (history tetap terbaca)
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Pengeluaran kampanye — dicatat per pengeluaran, bukan hanya total akhir. */
export const campaignExpenses = pgTable("campaign_expenses", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id")
    .notNull()
    .references(() => campaigns.id),
  kind: text("kind").notNull(), // iklan | cetak | event | lain
  note: text("note").notNull().default(""),
  amount: integer("amount").notNull(), // rupiah; dokumen koreksi bernilai negatif
  date: text("date").notNull().default(""), // YYYY-MM-DD
  // Dokumen koreksi biaya (standar pembalikan): baris koreksi menunjuk
  // baris asal dan menyimpan snapshot nilai asal saat dikoreksi, supaya
  // batas kumulatif tetap terbaca walau data lain berubah.
  correctionOfId: integer("correction_of_id"),
  snapshotAmount: integer("snapshot_amount"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Lead — satu kartu per calon pelanggan, menempel ke satu kontak. */
export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  contactId: integer("contact_id")
    .notNull()
    .references(() => contacts.id),
  channelId: integer("channel_id").references(() => channels.id),
  campaignId: integer("campaign_id").references(() => campaigns.id),
  entry: text("entry").notNull().default("manual"), // otomatis | manual | impor
  stage: text("stage").notNull().default("baru"), // baru | dihubungi | tertarik | penawaran | negosiasi | menang | kalah
  score: text("score").notNull().default("hangat"), // panas | hangat | dingin
  ownerId: integer("owner_id").references(() => users.id), // penanggung jawab
  need: text("need").notNull().default(""), // kebutuhan awal
  estQty: integer("est_qty").notNull().default(0),
  estValue: integer("est_value").notNull().default(0), // perkiraan nilai peluang (rupiah)
  lossReasonId: integer("loss_reason_id").references(() => lossReasons.id),
  lossNote: text("loss_note").notNull().default(""),
  enteredAt: text("entered_at").notNull().default(""), // YYYY-MM-DD
  firstContactAt: text("first_contact_at").notNull().default(""), // kapan pertama dihubungi
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Interaksi CRM — chat WA, telepon, kunjungan, kirim katalog, dst. */
export const interactions = pgTable("interactions", {
  id: serial("id").primaryKey(),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  kind: text("kind").notNull(), // wa | telepon | kunjungan | email | katalog | lain
  byUserId: integer("by_user_id").references(() => users.id),
  result: text("result").notNull().default(""), // hasil + langkah berikutnya
  date: text("date").notNull().default(""), // YYYY-MM-DD
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Tugas follow-up — setiap interaksi wajib diakhiri "kapan dihubungi lagi?" */
export const followupTasks = pgTable("followup_tasks", {
  id: serial("id").primaryKey(),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  ownerId: integer("owner_id").references(() => users.id),
  title: text("title").notNull(),
  dueDate: text("due_date").notNull().default(""), // YYYY-MM-DD
  status: text("status").notNull().default("terbuka"), // terbuka | selesai
  doneAt: text("done_at").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Peluang sales — lead yang siap beli, ditarik ke pipeline. */
export const salesOpportunities = pgTable("sales_opportunities", {
  id: serial("id").primaryKey(),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  ownerId: integer("owner_id").references(() => users.id),
  stage: text("stage").notNull().default("baru"), // baru | penawaran | negosiasi | menang | kalah
  value: integer("value").notNull().default(0), // rupiah
  estCloseDate: text("est_close_date").notNull().default(""), // YYYY-MM-DD
  closeDate: text("close_date").notNull().default(""),
  lossReasonId: integer("loss_reason_id").references(() => lossReasons.id),
  lossNote: text("loss_note").notNull().default(""),
  handedBy: text("handed_by").notNull().default(""), // siapa menyerahkan dari CRM
  handedAt: text("handed_at").notNull().default(""),
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Penawaran — versi-berversi; yang disetujui ditandai jelas. */
export const quotes = pgTable("quotes", {
  id: serial("id").primaryKey(),
  opportunityId: integer("opportunity_id")
    .notNull()
    .references(() => salesOpportunities.id),
  version: integer("version").notNull().default(1),
  title: text("title").notNull().default(""),
  amount: integer("amount").notNull().default(0), // rupiah
  detail: text("detail").notNull().default(""),
  status: text("status").notNull().default("draf"), // draf | dikirim | disetujui | ditolak
  // Snapshot nilai peluang sebelum penawaran ini disetujui. Bila penawaran
  // yang sudah disetujui kemudian ditolak, nilai peluang kembali ke sini.
  prevValue: integer("prev_value"),
  date: text("date").notNull().default(""), // YYYY-MM-DD
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Segmen — kelompok kontak siap pakai untuk broadcast / kampanye berikutnya. */
export const segments = pgTable("segments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  rule: text("rule").notNull().default(""), // aturan segmen dalam bahasa awam
  regionId: integer("region_id").references(() => regions.id),
  score: text("score").notNull().default(""), // panas | hangat | dingin | (kosong = semua)
  stage: text("stage").notNull().default(""), // tahap lead | (kosong = semua)
  interest: text("interest").notNull().default(""),
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * Catatan sinkronisasi / impor — setiap impor menyimpan siapa, kapan,
 * dari file apa, berapa baris masuk / ditolak. Tahap 1: semua baris
 * di sini berasal dari impor manual / input manual; tidak ada API tersambung.
 */
export const syncLogs = pgTable("sync_logs", {
  id: serial("id").primaryKey(),
  channelId: integer("channel_id").references(() => channels.id),
  kind: text("kind").notNull(), // impor | manual | otomatis
  source: text("source").notNull().default(""), // nama file / kanal
  rowsIn: integer("rows_in").notNull().default(0),
  rowsOk: integer("rows_ok").notNull().default(0),
  rowsRejected: integer("rows_rejected").notNull().default(0),
  note: text("note").notNull().default(""),
  date: text("date").notNull().default(""), // YYYY-MM-DD
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Pengguna — satu akun per orang, supaya jejak audit bermakna. */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull(), // Pemilik | Manager Marketing | Admin / CRM | Sales | Tim Lapangan
  wa: text("wa").notNull().default(""),
  active: boolean("active").notNull().default(true),
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Data master: tahap pipeline. */
export const pipelineStages = pgTable("pipeline_stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // baru | dihubungi | tertarik | penawaran | negosiasi | menang | kalah
  label: text("label").notNull(),
  seq: integer("seq").notNull().default(0),
  isWon: boolean("is_won").notNull().default(false),
  isLost: boolean("is_lost").notNull().default(false),
  active: boolean("active").notNull().default(true),
});

/** Data master: alasan tidak jadi (wajib dipilih saat kalah). */
export const lossReasons = pgTable("loss_reasons", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  active: boolean("active").notNull().default(true),
});

/** Data master: wilayah & kota. */
export const regions = pgTable("regions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(), // mis. "Surabaya"
  active: boolean("active").notNull().default(true),
});

/** Data master: template pesan WA & email. */
export const messageTemplates = pgTable("message_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  channel: text("channel").notNull().default("wa"), // wa | email
  body: text("body").notNull(),
  active: boolean("active").notNull().default(true),
});

/**
 * Audit log perubahan tahap & pembalikan/koreksi (standar pembalikan
 * transaksi): siapa, kapan sampai jam, alasan, dari → ke, nilai yang
 * dibalik (snapshot). idempotencyKey mencegah klik dobel membuat dua
 * dokumen pembalik.
 */
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  entity: text("entity").notNull(), // lead | peluang | penawaran | kampanye | biaya
  entityId: integer("entity_id").notNull(),
  action: text("action").notNull(), // tahap-berubah | pembalikan-tahap | koreksi-biaya | kampanye-dihentikan | ...
  fromValue: text("from_value").notNull().default(""),
  toValue: text("to_value").notNull().default(""),
  amount: integer("amount").notNull().default(0), // nilai yang dibalik/dikoreksi (snapshot, rupiah)
  reason: text("reason").notNull().default(""),
  actor: text("actor").notNull().default(""), // nama pelaku (snapshot; belum ada login)
  detail: text("detail").notNull().default(""),
  idempotencyKey: text("idempotency_key"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
