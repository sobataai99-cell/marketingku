# MarketingKu — Marketing, Lead & Sales (Tahap 1)

Satu alur dari aktivitas marketing di semua kanal, menjadi lead (calon pelanggan),
dirawat lewat CRM, lalu ditarik masuk ke pipeline sales sampai closing — dengan
satu database yang terus bertumbuh.

Blueprint: `~/workspace/goals/marketingku-web-app-marketing-lead-crm-dan-sales/files/marketingku-blueprint/marketingku-blueprint.pdf`
(17 halaman, bahasa awam).

## Tahap 1 — Inti (sudah dibangun)

Dashboard, Kampanye, Lead (input manual + impor CSV), CRM (interaksi, tombol WA,
tugas follow-up), Pipeline Sales (peluang + penawaran versi-berversi), Database
Pertumbuhan dasar, Laporan (kinerja kanal, corong, kinerja sales, ekspor CSV),
hak akses 5 peran, data master.

## Tahap 2 — Sambungan (belum dibangun)

Sinkronisasi otomatis kanal yang dipilih, pencarian prospek Google Maps,
broadcast segmen, otomatisasi sambutan dan pembagian lead. Menu Kanal &
Sinkronisasi di Tahap 1 adalah halaman status yang jujur: semua kanal
"manual saja", tidak ada API yang tersambung.

## Tahap 3 — Penguat (belum dibangun)

Laporan lanjutan (biaya per closing, kecepatan respons, alasan tidak jadi),
pengingat repeat order, laporan mingguan otomatis, jembatan data closing ke
ERP 4 Pilar / aplikasi keuangan perusahaan.

## Stack (cara Zettbos)

Next.js 16 + TypeScript + Tailwind 4 + Drizzle ORM + Neon Postgres
(Singapore). Semua perubahan data lewat Server Action ke database
(bukan localStorage).

## Menjalankan lokal

```bash
npm install
npm run dev        # http://localhost:3000
```

## Database (Neon)

1. Salin `.env.local.example` ke `.env.local` dan isi `DATABASE_URL` dengan
   pooled connection string dari konsol Neon. Jangan commit file ini.
   Selama belum diisi, aplikasi memakai data contoh lokal (cepat).
2. Buat tabel (migrasi bernomor, bukan `push --force`):

```bash
npx drizzle-kit generate   # kalau skema berubah
npx drizzle-kit migrate
```

Catatan: `drizzle-kit migrate` kadang keluar kode 0 tanpa membuat tabel
(driver HTTP). Setelah migrate, periksa tabel benar-benar ada di Neon;
kalau belum, terapkan migrasi manual lewat HTTP driver + baris jurnal.

3. Isi data contoh:

```bash
npm run db:seed
```

## Data contoh

Semua data awal adalah contoh dari blueprint (toko roti yang butuh box
kemasan, kampanye "Promo Box Lebaran", lead dari Instagram / WhatsApp /
pameran, 1 peluang sampai closing), BUKAN data nyata klien.

## Nama & domain

Repo yang direncanakan: `marketingku`. Domain final masih diputuskan —
alamat yang diminta semula sudah dipakai orang lain, jadi kode ini netral
soal domain dan tidak mengklaim alamat apa pun.
