import { sqlClient } from "./index";

/**
 * Migrasi aditif standar pembalikan (audit log, dokumen koreksi biaya,
 * snapshot nilai penawaran) diterapkan idempoten saat aplikasi jalan —
 * pola yang sama dengan ButikKu — karena DATABASE_URL live hanya ada di
 * Vercel. File migrasi drizzle yang setara tetap disimpan di repo
 * (drizzle/0001_*.sql) untuk riwayat skema.
 * Hanya menambah tabel/kolom; tidak mengubah atau menghapus data lama.
 */
let ready: Promise<void> | null = null;

export function ensureReversalSchema(): Promise<void> {
  if (!sqlClient) return Promise.resolve();
  if (!ready) {
    const sql = sqlClient;
    ready = (async () => {
      await sql`ALTER TABLE campaign_expenses ADD COLUMN IF NOT EXISTS correction_of_id integer`;
      await sql`ALTER TABLE campaign_expenses ADD COLUMN IF NOT EXISTS snapshot_amount integer`;
      await sql`ALTER TABLE quotes ADD COLUMN IF NOT EXISTS prev_value integer`;
      await sql`CREATE TABLE IF NOT EXISTS audit_logs (
        id serial PRIMARY KEY,
        entity text NOT NULL,
        entity_id integer NOT NULL,
        action text NOT NULL,
        from_value text NOT NULL DEFAULT '',
        to_value text NOT NULL DEFAULT '',
        amount integer NOT NULL DEFAULT 0,
        reason text NOT NULL DEFAULT '',
        actor text NOT NULL DEFAULT '',
        detail text NOT NULL DEFAULT '',
        idempotency_key text,
        created_at timestamp NOT NULL DEFAULT now()
      )`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS audit_logs_idempotency_key_idx
        ON audit_logs (idempotency_key) WHERE idempotency_key IS NOT NULL`;
    })().catch((e) => {
      // Gagal DDL tidak boleh menjatuhkan halaman lama; fitur koreksi akan
      // melaporkan errornya sendiri saat dipakai. Reset supaya bisa dicoba lagi.
      console.error("ensureReversalSchema gagal:", e);
      ready = null;
    });
  }
  return ready;
}
