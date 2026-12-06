/**
 * Data contoh awal MarketingKu Tahap 1.
 *
 * Dipakai dua arah:
 * 1. Sebagai fallback halaman bila DATABASE_URL belum diisi,
 *    supaya `npm run build` berhasil tanpa Neon.
 * 2. Sebagai isi `src/db/seed.ts` untuk mengisi database Neon.
 *
 * SEMUA data di sini contoh awal dari blueprint, BUKAN data nyata klien.
 * Contoh alur blueprint hal. 2: toko roti melihat iklan Instagram, klik
 * tombol WhatsApp (lead dari kampanye "Promo Box Lebaran"), bertanya harga
 * box kemasan, dikirimi katalog, dua kali di-follow-up, diserahkan ke sales,
 * penawaran, negosiasi sekali, closing. Enam minggu kemudian sistem
 * mengingatkan untuk menawarkan repeat order.
 *
 * Hari ini (untuk seed): 2026-12-06.
 */

export type Score = "panas" | "hangat" | "dingin";
export type Stage = "baru" | "dihubungi" | "tertarik" | "penawaran" | "negosiasi" | "menang" | "kalah";

export const STAGE_LABEL: Record<Stage, string> = {
  baru: "Baru masuk",
  dihubungi: "Dihubungi",
  tertarik: "Tertarik",
  penawaran: "Penawaran",
  negosiasi: "Negosiasi",
  menang: "Closing — Menang",
  kalah: "Closing — Kalah",
};

export const SCORE_LABEL: Record<Score, string> = {
  panas: "Panas",
  hangat: "Hangat",
  dingin: "Dingin",
};

export type ChannelSeed = { name: string; kind: string; syncMode: string };
export type RegionSeed = { name: string };
export type PipelineStageSeed = { name: Stage; label: string; seq: number; isWon: boolean; isLost: boolean };
export type LossReasonSeed = { name: string };
export type TemplateSeed = { name: string; channel: string; body: string };
export type UserSeed = { name: string; role: string; wa: string };
export type CompanySeed = { name: string; kind: string; region: string; address: string };
export type ContactSeed = {
  name: string;
  company: string;
  wa: string;
  email: string;
  address: string;
  region: string;
  interest: string;
  tags: string;
};
export type CampaignSeed = {
  name: string;
  goal: string;
  channels: string;
  code: string;
  startDate: string;
  endDate: string;
  budget: number;
  targetLeads: number;
  targetClosings: number;
  targetValue: number;
  status: string;
};
export type ExpenseSeed = { campaign: string; kind: string; note: string; amount: number; date: string };
export type LeadSeed = {
  contact: string;
  channel: string;
  campaign: string;
  entry: string;
  stage: Stage;
  score: Score;
  owner: string;
  need: string;
  estQty: number;
  estValue: number;
  enteredAt: string;
  firstContactAt: string;
};
export type InteractionSeed = { leadContact: string; kind: string; by: string; result: string; date: string };
export type TaskSeed = { leadContact: string; owner: string; title: string; dueDate: string; status: string; doneAt: string };
export type OpportunitySeed = {
  leadContact: string;
  owner: string;
  stage: Stage;
  value: number;
  estCloseDate: string;
  closeDate: string;
  handedBy: string;
  handedAt: string;
};
export type QuoteSeed = { leadContact: string; version: number; title: string; amount: number; detail: string; status: string; date: string };
export type SegmentSeed = { name: string; rule: string; region: string; score: string; stage: string; interest: string };
export type SyncLogSeed = { channel: string; kind: string; source: string; rowsIn: number; rowsOk: number; rowsRejected: number; note: string; date: string };

export const CHANNELS: ChannelSeed[] = [
  { name: "Instagram", kind: "digital", syncMode: "manual" },
  { name: "WhatsApp", kind: "digital", syncMode: "manual" },
  { name: "Google Maps", kind: "digital", syncMode: "manual" },
  { name: "Pameran", kind: "offline", syncMode: "manual" },
  { name: "Website", kind: "digital", syncMode: "manual" },
  { name: "Marketplace", kind: "digital", syncMode: "manual" },
  { name: "TikTok", kind: "digital", syncMode: "manual" },
  { name: "Email", kind: "digital", syncMode: "manual" },
  { name: "Media Cetak", kind: "cetak", syncMode: "manual" },
  { name: "Referral", kind: "kemitraan", syncMode: "manual" },
];

export const REGIONS: RegionSeed[] = [
  { name: "Surabaya" },
  { name: "Sidoarjo" },
  { name: "Malang" },
  { name: "Jakarta" },
  { name: "Bandung" },
  { name: "Gresik" },
];

export const PIPELINE_STAGES: PipelineStageSeed[] = [
  { name: "baru", label: "Baru masuk", seq: 1, isWon: false, isLost: false },
  { name: "dihubungi", label: "Dihubungi", seq: 2, isWon: false, isLost: false },
  { name: "tertarik", label: "Tertarik", seq: 3, isWon: false, isLost: false },
  { name: "penawaran", label: "Penawaran", seq: 4, isWon: false, isLost: false },
  { name: "negosiasi", label: "Negosiasi", seq: 5, isWon: false, isLost: false },
  { name: "menang", label: "Closing — Menang", seq: 6, isWon: true, isLost: false },
  { name: "kalah", label: "Closing — Kalah", seq: 7, isWon: false, isLost: true },
];

export const LOSS_REASONS: LossReasonSeed[] = [
  { name: "Harga terlalu tinggi" },
  { name: "Waktu belum tepat" },
  { name: "Pilih pesaing" },
  { name: "Belum butuh" },
  { name: "Tidak merespons" },
  { name: "Lainnya" },
];

export const TEMPLATES: TemplateSeed[] = [
  {
    name: "Sapaan lead baru",
    channel: "wa",
    body: "Halo, terima kasih sudah menghubungi kami. Boleh tahu kebutuhan box kemasannya seperti apa? Saya bantu hitungkan harganya.",
  },
  {
    name: "Pengingat penawaran",
    channel: "wa",
    body: "Halo, mengingatkan penawaran box kemasan yang kemarin saya kirim. Ada yang mau ditanyakan atau direvisi?",
  },
  {
    name: "Promo Box Lebaran",
    channel: "wa",
    body: "Promo Box Lebaran: pesan box kemasan sekarang, gratis desain dan ongkir untuk wilayah Surabaya. Berlaku sampai akhir Desember.",
  },
  {
    name: "Follow-up ramah",
    channel: "wa",
    body: "Halo, apa kabar? Stok box kemasannya masih cukup? Kalau mau pesan ulang, saya siapkan penawaran yang sama seperti kemarin.",
  },
];

export const USERS: UserSeed[] = [
  { name: "Sari", role: "Pemilik", wa: "628111111111" },
  { name: "Dewi", role: "Manager Marketing", wa: "628122222222" },
  { name: "Andi", role: "Admin / CRM", wa: "628133333333" },
  { name: "Budi", role: "Sales", wa: "628144444444" },
  { name: "Rian", role: "Tim Lapangan", wa: "628155555555" },
];

export const COMPANIES: CompanySeed[] = [
  { name: "Toko Roti Sari Rasa", kind: "Toko roti", region: "Surabaya", address: "Jl. Raya Rungkut No. 12, Surabaya" },
  { name: "Toko Roti Manis Jaya", kind: "Toko roti", region: "Sidoarjo", address: "Jl. Pahlawan No. 8, Sidoarjo" },
  { name: "Bakery Kopi Pagi", kind: "Bakery & kopi", region: "Malang", address: "Jl. Ijen No. 45, Malang" },
  { name: "Toko Kue Lestari", kind: "Toko kue", region: "Surabaya", address: "Jl. Dharmahusada No. 30, Surabaya" },
  { name: "Roti Bakar Sejahtera", kind: "Toko roti", region: "Gresik", address: "Jl. Veteran No. 5, Gresik" },
  { name: "Kue Basah Ibu Ratna", kind: "Kue basah", region: "Jakarta", address: "Jl. Kebon Jeruk No. 21, Jakarta" },
  { name: "Toko Roti Amanda", kind: "Toko roti", region: "Bandung", address: "Jl. Braga No. 17, Bandung" },
  { name: "Warung Kopi & Roti Dina", kind: "Warung kopi", region: "Surabaya", address: "Jl. Tunjungan No. 9, Surabaya" },
  { name: "Toko Roti Harum", kind: "Toko roti", region: "Surabaya", address: "Jl. Wonokromo No. 3, Surabaya" },
  { name: "Bakery Pelangi", kind: "Bakery", region: "Sidoarjo", address: "Jl. Raya Waru No. 60, Sidoarjo" },
];

export const CONTACTS: ContactSeed[] = [
  { name: "Ibu Sari", company: "Toko Roti Sari Rasa", wa: "6281234567890", email: "sari.rasa@example.id", address: "Jl. Raya Rungkut No. 12, Surabaya", region: "Surabaya", interest: "Box kemasan roti", tags: "lebaran,repeat" },
  { name: "Bapak Jaya", company: "Toko Roti Manis Jaya", wa: "6281234567891", email: "manis.jaya@example.id", address: "Jl. Pahlawan No. 8, Sidoarjo", region: "Sidoarjo", interest: "Box kemasan roti", tags: "" },
  { name: "Mas Pagi", company: "Bakery Kopi Pagi", wa: "6281234567892", email: "kopi.pagi@example.id", address: "Jl. Ijen No. 45, Malang", region: "Malang", interest: "Box kemasan kue", tags: "maps" },
  { name: "Ibu Lestari", company: "Toko Kue Lestari", wa: "6281234567893", email: "lestari@example.id", address: "Jl. Dharmahusada No. 30, Surabaya", region: "Surabaya", interest: "Box kemasan kue", tags: "pameran" },
  { name: "Bapak Sejahtera", company: "Roti Bakar Sejahtera", wa: "6281234567894", email: "", address: "Jl. Veteran No. 5, Gresik", region: "Gresik", interest: "Box kemasan roti bakar", tags: "" },
  { name: "Ibu Ratna", company: "Kue Basah Ibu Ratna", wa: "6281234567895", email: "ratna@example.id", address: "Jl. Kebon Jeruk No. 21, Jakarta", region: "Jakarta", interest: "Box kemasan kue basah", tags: "" },
  { name: "Ibu Amanda", company: "Toko Roti Amanda", wa: "6281234567896", email: "amanda@example.id", address: "Jl. Braga No. 17, Bandung", region: "Bandung", interest: "Box kemasan roti premium", tags: "" },
  { name: "Mbak Dina", company: "Warung Kopi & Roti Dina", wa: "6281234567897", email: "", address: "Jl. Tunjungan No. 9, Surabaya", region: "Surabaya", interest: "Box kemasan roti", tags: "marketplace" },
  { name: "Bapak Harum", company: "Toko Roti Harum", wa: "6281234567898", email: "", address: "Jl. Wonokromo No. 3, Surabaya", region: "Surabaya", interest: "Box kemasan roti", tags: "brosur" },
  { name: "Ibu Pelangi", company: "Bakery Pelangi", wa: "6281234567899", email: "pelangi@example.id", address: "Jl. Raya Waru No. 60, Sidoarjo", region: "Sidoarjo", interest: "Box kemasan bakery", tags: "referral" },
];

export const CAMPAIGNS: CampaignSeed[] = [
  {
    name: "Promo Box Lebaran",
    goal: "Cari 200 lead toko roti di Jawa Timur",
    channels: "Instagram, WhatsApp",
    code: "LEBARAN26",
    startDate: "2026-11-01",
    endDate: "2026-12-31",
    budget: 5000000,
    targetLeads: 200,
    targetClosings: 20,
    targetValue: 150000000,
    status: "berjalan",
  },
  {
    name: "Pameran Food Expo Surabaya",
    goal: "Kumpulkan lead dari stan pameran",
    channels: "Pameran, Media Cetak",
    code: "EXPO26",
    startDate: "2026-11-20",
    endDate: "2026-11-22",
    budget: 3500000,
    targetLeads: 50,
    targetClosings: 5,
    targetValue: 40000000,
    status: "selesai",
  },
  {
    name: "Katalog Box Premium",
    goal: "Tawarkan box premium ke toko roti kelas atas",
    channels: "TikTok, WhatsApp",
    code: "PREMIUM26",
    startDate: "2026-12-01",
    endDate: "2027-01-31",
    budget: 1500000,
    targetLeads: 40,
    targetClosings: 4,
    targetValue: 50000000,
    status: "berjalan",
  },
];

export const EXPENSES: ExpenseSeed[] = [
  { campaign: "Promo Box Lebaran", kind: "iklan", note: "Iklan Instagram", amount: 2500000, date: "2026-11-05" },
  { campaign: "Promo Box Lebaran", kind: "iklan", note: "Iklan TikTok", amount: 1000000, date: "2026-11-12" },
  { campaign: "Pameran Food Expo Surabaya", kind: "event", note: "Sewa stan pameran", amount: 3000000, date: "2026-11-18" },
  { campaign: "Pameran Food Expo Surabaya", kind: "cetak", note: "Cetak brosur + QR EXPO26", amount: 400000, date: "2026-11-18" },
  { campaign: "Katalog Box Premium", kind: "lain", note: "Desain katalog", amount: 500000, date: "2026-12-01" },
];

export const LEADS: LeadSeed[] = [
  { contact: "Ibu Sari", channel: "Instagram", campaign: "Promo Box Lebaran", entry: "manual", stage: "menang", score: "panas", owner: "Budi", need: "Box kemasan roti 500 pcs/bulan", estQty: 500, estValue: 12500000, enteredAt: "2026-11-02", firstContactAt: "2026-11-02" },
  { contact: "Bapak Jaya", channel: "WhatsApp", campaign: "Promo Box Lebaran", entry: "manual", stage: "penawaran", score: "panas", owner: "Budi", need: "Box kemasan roti 400 pcs/bulan", estQty: 400, estValue: 8000000, enteredAt: "2026-11-05", firstContactAt: "2026-11-05" },
  { contact: "Mas Pagi", channel: "Google Maps", campaign: "Katalog Box Premium", entry: "manual", stage: "dihubungi", score: "hangat", owner: "Rian", need: "Box kemasan kue 250 pcs", estQty: 250, estValue: 5000000, enteredAt: "2026-11-10", firstContactAt: "2026-11-11" },
  { contact: "Ibu Lestari", channel: "Pameran", campaign: "Pameran Food Expo Surabaya", entry: "impor", stage: "tertarik", score: "hangat", owner: "Budi", need: "Box kemasan kue 300 pcs/bulan", estQty: 300, estValue: 6500000, enteredAt: "2026-11-21", firstContactAt: "2026-11-22" },
  { contact: "Bapak Sejahtera", channel: "Instagram", campaign: "Promo Box Lebaran", entry: "manual", stage: "baru", score: "dingin", owner: "Andi", need: "Box kemasan roti bakar — baru tanya harga", estQty: 200, estValue: 3000000, enteredAt: "2026-12-05", firstContactAt: "" },
  { contact: "Ibu Ratna", channel: "WhatsApp", campaign: "", entry: "manual", stage: "baru", score: "dingin", owner: "Andi", need: "Box kemasan kue basah — baru tanya", estQty: 150, estValue: 2500000, enteredAt: "2026-12-04", firstContactAt: "" },
  { contact: "Ibu Amanda", channel: "TikTok", campaign: "Katalog Box Premium", entry: "manual", stage: "negosiasi", score: "panas", owner: "Budi", need: "Box premium 300 pcs/bulan", estQty: 300, estValue: 9000000, enteredAt: "2026-12-01", firstContactAt: "2026-12-01" },
  { contact: "Mbak Dina", channel: "Marketplace", campaign: "", entry: "manual", stage: "dihubungi", score: "hangat", owner: "Andi", need: "Box kemasan roti 200 pcs", estQty: 200, estValue: 4000000, enteredAt: "2026-11-28", firstContactAt: "2026-11-29" },
  { contact: "Bapak Harum", channel: "Media Cetak", campaign: "Promo Box Lebaran", entry: "manual", stage: "baru", score: "dingin", owner: "Rian", need: "Menyebut kode LEBARAN26 dari brosur", estQty: 200, estValue: 3500000, enteredAt: "2026-12-03", firstContactAt: "" },
  { contact: "Ibu Pelangi", channel: "Referral", campaign: "", entry: "manual", stage: "tertarik", score: "hangat", owner: "Budi", need: "Direkomendasikan Ibu Sari — box bakery 350 pcs", estQty: 350, estValue: 7500000, enteredAt: "2026-12-02", firstContactAt: "2026-12-03" },
];

export const INTERACTIONS: InteractionSeed[] = [
  { leadContact: "Ibu Sari", kind: "wa", by: "Andi", result: "Tanya harga box kemasan roti. Dikirim katalog dan daftar harga.", date: "2026-11-02" },
  { leadContact: "Ibu Sari", kind: "wa", by: "Andi", result: "Follow-up pertama: minta ukuran box dan jumlah per bulan.", date: "2026-11-04" },
  { leadContact: "Ibu Sari", kind: "telepon", by: "Budi", result: "Diserahkan ke sales. Negosiasi harga sekali, sepakat 500 pcs/bulan.", date: "2026-11-20" },
  { leadContact: "Ibu Sari", kind: "wa", by: "Budi", result: "Closing: order pertama dikirim. Diingatkan repeat order 6 minggu lagi.", date: "2026-12-04" },
  { leadContact: "Bapak Jaya", kind: "wa", by: "Andi", result: "Tanya harga, dikirim katalog. Minta penawaran tertulis.", date: "2026-11-05" },
  { leadContact: "Bapak Jaya", kind: "katalog", by: "Budi", result: "Penawaran dikirim. Menunggu keputusan pemilik toko.", date: "2026-11-25" },
  { leadContact: "Mas Pagi", kind: "kunjungan", by: "Rian", result: "Kunjungan dari hasil penelusuran Google Maps. Bertemu pemilik, minta contoh box.", date: "2026-11-11" },
  { leadContact: "Ibu Lestari", kind: "wa", by: "Andi", result: "Bertemu di stan pameran. Tertarik box kue, minta sampel.", date: "2026-11-22" },
  { leadContact: "Ibu Amanda", kind: "wa", by: "Budi", result: "Penawaran premium dikirim, minta revisi harga.", date: "2026-12-02" },
  { leadContact: "Ibu Amanda", kind: "telepon", by: "Budi", result: "Negosiasi: harga turun sedikit, jumlah naik. Menunggu jawaban akhir.", date: "2026-12-05" },
  { leadContact: "Ibu Pelangi", kind: "wa", by: "Andi", result: "Direkomendasikan Ibu Sari. Tertarik, minta katalog.", date: "2026-12-03" },
  { leadContact: "Mbak Dina", kind: "wa", by: "Andi", result: "Chat dari marketplace dilanjutkan ke WA. Tanya stok box ukuran kecil.", date: "2026-11-29" },
];

export const TASKS: TaskSeed[] = [
  { leadContact: "Ibu Sari", owner: "Budi", title: "Ingatkan repeat order — 6 minggu setelah closing", dueDate: "2027-01-15", status: "terbuka", doneAt: "" },
  { leadContact: "Bapak Jaya", owner: "Budi", title: "Follow-up penawaran — tanya keputusan", dueDate: "2026-12-07", status: "terbuka", doneAt: "" },
  { leadContact: "Bapak Sejahtera", owner: "Andi", title: "Hubungi pertama kali — lead baru belum dihubungi", dueDate: "2026-12-06", status: "terbuka", doneAt: "" },
  { leadContact: "Ibu Ratna", owner: "Andi", title: "Hubungi pertama kali — lead baru belum dihubungi", dueDate: "2026-12-05", status: "terbuka", doneAt: "" },
  { leadContact: "Mas Pagi", owner: "Rian", title: "Kirim contoh box ke Bakery Kopi Pagi", dueDate: "2026-12-07", status: "terbuka", doneAt: "" },
  { leadContact: "Ibu Amanda", owner: "Budi", title: "Kirim revisi penawaran premium", dueDate: "2026-12-06", status: "terbuka", doneAt: "" },
  { leadContact: "Ibu Lestari", owner: "Budi", title: "Kirim sampel box kue", dueDate: "2026-11-28", status: "selesai", doneAt: "2026-11-27" },
  { leadContact: "Bapak Harum", owner: "Rian", title: "Hubungi pertama kali — kode brosur LEBARAN26", dueDate: "2026-12-06", status: "terbuka", doneAt: "" },
];

export const OPPORTUNITIES: OpportunitySeed[] = [
  { leadContact: "Ibu Sari", owner: "Budi", stage: "menang", value: 12500000, estCloseDate: "2026-12-10", closeDate: "2026-12-04", handedBy: "Andi", handedAt: "2026-11-20" },
  { leadContact: "Ibu Amanda", owner: "Budi", stage: "negosiasi", value: 9000000, estCloseDate: "2026-12-12", closeDate: "", handedBy: "Andi", handedAt: "2026-12-02" },
  { leadContact: "Bapak Jaya", owner: "Budi", stage: "penawaran", value: 8000000, estCloseDate: "2026-12-15", closeDate: "", handedBy: "Andi", handedAt: "2026-11-25" },
  { leadContact: "Ibu Lestari", owner: "Budi", stage: "penawaran", value: 6500000, estCloseDate: "2026-12-20", closeDate: "", handedBy: "Andi", handedAt: "2026-11-28" },
  { leadContact: "Mas Pagi", owner: "Rian", stage: "baru", value: 5000000, estCloseDate: "2026-12-25", closeDate: "", handedBy: "Andi", handedAt: "2026-12-01" },
];

export const QUOTES: QuoteSeed[] = [
  { leadContact: "Ibu Sari", version: 1, title: "Penawaran box kemasan roti — 500 pcs/bulan", amount: 12500000, detail: "Box kemasan roti ukuran standar, cetak 1 warna, 500 pcs per bulan.", status: "disetujui", date: "2026-11-25" },
  { leadContact: "Ibu Amanda", version: 1, title: "Penawaran box premium — 300 pcs/bulan", amount: 9000000, detail: "Box premium laminasi doff, 300 pcs per bulan.", status: "dikirim", date: "2026-12-02" },
  { leadContact: "Ibu Amanda", version: 2, title: "Revisi penawaran box premium — 350 pcs/bulan", amount: 8500000, detail: "Revisi: harga per pcs turun, jumlah naik jadi 350 pcs.", status: "draf", date: "2026-12-05" },
  { leadContact: "Bapak Jaya", version: 1, title: "Penawaran box kemasan roti — 400 pcs/bulan", amount: 8000000, detail: "Box kemasan roti ukuran standar, 400 pcs per bulan.", status: "dikirim", date: "2026-11-25" },
  { leadContact: "Ibu Lestari", version: 1, title: "Penawaran box kemasan kue — 300 pcs/bulan", amount: 6500000, detail: "Box kemasan kue dengan jendela mika, 300 pcs per bulan.", status: "dikirim", date: "2026-11-28" },
];

export const SEGMENTS: SegmentSeed[] = [
  { name: "Toko roti Surabaya belum closing", rule: "Wilayah Surabaya, tahap belum menang, minat box kemasan", region: "Surabaya", score: "", stage: "", interest: "Box kemasan roti" },
  { name: "Lead panas minggu ini", rule: "Skor panas, masuk 7 hari terakhir", region: "", score: "panas", stage: "", interest: "" },
  { name: "Kolam rawat — lead dingin", rule: "Skor dingin, belum closing, siap dihubungi lagi saat ada promo", region: "", score: "dingin", stage: "", interest: "" },
];

export const SYNC_LOGS: SyncLogSeed[] = [
  { channel: "Pameran", kind: "impor", source: "daftar-hadir-food-expo.xlsx", rowsIn: 13, rowsOk: 12, rowsRejected: 1, note: "1 baris ditolak: nomor WA sudah ada (duplikat digabung).", date: "2026-11-22" },
  { channel: "Google Maps", kind: "impor", source: "prospek-maps-surabaya.xlsx", rowsIn: 8, rowsOk: 8, rowsRejected: 0, note: "Hasil penelusuran peta manual, diimpor sekaligus.", date: "2026-11-25" },
  { channel: "Instagram", kind: "manual", source: "Input manual dari DM", rowsIn: 3, rowsOk: 3, rowsRejected: 0, note: "Tahap 1: kanal ini manual saja. Sinkron otomatis masuk Tahap 2.", date: "2026-12-03" },
  { channel: "WhatsApp", kind: "manual", source: "Input manual dari chat masuk", rowsIn: 2, rowsOk: 2, rowsRejected: 0, note: "Tahap 1: kanal ini manual saja. Sinkron otomatis masuk Tahap 2.", date: "2026-12-04" },
];
