/**
 * Logika pembalikan/koreksi MarketingKu (standar pembalikan transaksi
 * Rancang Alur, 29 Des 2026). Fungsi murni di sini dipakai server action
 * dan loader laporan, supaya angka yang berbalik dihitung dari satu sumber
 * yang sama di semua laporan (kampanye, sales, laporan, dashboard).
 *
 * Prinsip: tidak ada counter yang disimpan. Counter menang, omzet
 * kampanye, closing sales, target, dan ROAS semuanya diturunkan dari
 * tahap lead/peluang saat ini — jadi membuka lagi lead yang menang
 * membalik semuanya tepat satu kali, dan mengulang aksi yang sama
 * (klik dobel) tidak mengubah angka lagi.
 */

export const CLOSED_STAGES = ["menang", "kalah"] as const;

export function isClosedStage(stage: string): boolean {
  return stage === "menang" || stage === "kalah";
}

/**
 * Perpindahan tahap yang termasuk pembalikan: keluar dari menang/kalah
 * (dibuka lagi), atau menang berubah jadi kalah (closing dibatalkan).
 * Wajib alasan + pelaku dan tercatat audit log.
 */
export function isStageReversal(from: string, to: string): boolean {
  if (from === to) return false;
  return isClosedStage(from);
}

/** Tahap peluang yang mengikuti tahap lead saat lead dibuka lagi. */
export function oppStageForLeadStage(leadStage: string): string {
  if (leadStage === "menang" || leadStage === "kalah") return leadStage;
  if (leadStage === "penawaran" || leadStage === "negosiasi") return leadStage;
  // Lead dibuka lagi ke tahap awal (baru/dihubungi/tertarik): peluang yang
  // sudah pernah ada kembali ke negosiasi, bukan hilang dari pipeline.
  return "negosiasi";
}

/** Tahap lead yang mengikuti tahap peluang. */
export function leadStageForOppStage(oppStage: string): string {
  // Peluang "baru diterima" berarti lead sudah di tahap penawaran,
  // bukan kembali jadi lead baru.
  if (oppStage === "baru") return "penawaran";
  return oppStage;
}

export type OppLike = { leadId: number; stage: string; value: number };
export type LeadLike = { id: number; stage: string; estValue: number; campaignId?: number | null };
export type ExpenseLike = { amount: number; kind?: string; correctionOfId?: number | null };

/**
 * Nilai closing satu lead: nilai peluang yang menang (sumber yang sama
 * dengan laporan sales). Bila lead menang tanpa peluang, pakai perkiraan
 * nilai lead. Lead yang tidak menang nilainya 0 di semua laporan.
 */
export function closingValueForLead(lead: LeadLike, opps: OppLike[]): number {
  if (lead.stage !== "menang") return 0;
  const won = opps.find((o) => o.leadId === lead.id && o.stage === "menang");
  return won ? won.value : lead.estValue;
}

export type CampaignStats = {
  spent: number;
  leadCount: number;
  closingCount: number;
  closingValue: number;
  /** closingValue / spent; 0 bila belum ada biaya. */
  roas: number;
};

/**
 * Rapot kampanye dari satu sumber: biaya = jumlah semua baris biaya
 * (dokumen koreksi bernilai negatif ikut mengurangi), closing = lead
 * kampanye ini yang tahapnya menang saat ini.
 */
export function campaignStats(
  campaignId: number,
  leads: LeadLike[],
  opps: OppLike[],
  expenses: ExpenseLike[],
): CampaignStats {
  const campLeads = leads.filter((l) => l.campaignId === campaignId);
  const won = campLeads.filter((l) => l.stage === "menang");
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  const closingValue = won.reduce((s, l) => s + closingValueForLead(l, opps), 0);
  return {
    spent,
    leadCount: campLeads.length,
    closingCount: won.length,
    closingValue,
    roas: spent > 0 ? closingValue / spent : 0,
  };
}

/** Total koreksi yang sudah tercatat untuk satu baris biaya asal. */
export function correctedTotalFor(expenseId: number, expenses: (ExpenseLike & { id?: number })[]): number {
  return expenses
    .filter((e) => e.correctionOfId === expenseId)
    .reduce((s, e) => s + Math.abs(e.amount), 0);
}

export type CorrectionCheck =
  | { ok: true; remainingAfter: number }
  | { ok: false; error: string };

/**
 * Batas kumulatif koreksi biaya: total koreksi tidak boleh melebihi
 * nilai dokumen asal. Mengembalikan sisa yang masih boleh dikoreksi.
 */
export function checkExpenseCorrection(
  originalAmount: number,
  alreadyCorrected: number,
  correctionAmount: number,
): CorrectionCheck {
  if (!Number.isFinite(correctionAmount) || correctionAmount <= 0) {
    return { ok: false, error: "Jumlah koreksi wajib lebih dari Rp 0." };
  }
  const remaining = originalAmount - alreadyCorrected;
  if (correctionAmount > remaining) {
    return {
      ok: false,
      error: `Koreksi melebihi nilai asal. Biaya asal Rp ${originalAmount.toLocaleString("id-ID")}, sudah dikoreksi Rp ${alreadyCorrected.toLocaleString("id-ID")}, sisa yang boleh dikoreksi Rp ${Math.max(remaining, 0).toLocaleString("id-ID")}.`,
    };
  }
  return { ok: true, remainingAfter: remaining - correctionAmount };
}

export type QuoteLike = {
  id: number;
  opportunityId: number;
  amount: number;
  status: string;
  prevValue?: number | null;
};

/**
 * Nilai peluang sesudah penawaran yang disetujui ditolak/dibatalkan:
 * kembali ke penawaran disetujui lain yang masih berlaku, atau ke nilai
 * peluang sebelum penawaran itu disetujui (snapshot prevValue), atau —
 * untuk data lama sebelum snapshot ada — perkiraan nilai lead.
 */
export function oppValueAfterQuoteRejected(
  quotes: QuoteLike[],
  rejected: QuoteLike,
  fallbackValue: number,
): number {
  const otherApproved = quotes
    .filter((q) => q.opportunityId === rejected.opportunityId && q.id !== rejected.id && q.status === "disetujui")
    .sort((a, b) => b.id - a.id)[0];
  if (otherApproved) return otherApproved.amount;
  if (rejected.prevValue != null) return rejected.prevValue;
  return fallbackValue;
}
