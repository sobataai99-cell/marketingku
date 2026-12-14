# MarketingKu — Checklist Deploy

- Repo GitHub: `sobataai99-cell/marketingku`, branch `main` (snapshot push file teks UTF-8 saja; file biner logo tidak ikut snapshot).
- Vercel: proyek `marketing-ku`, live https://marketing-ku.vercel.app (auto-deploy dari push ke `main`).
- Database: Neon lewat `DATABASE_URL` di environment Vercel — nilainya tidak pernah ditulis di repo/laporan.
- Sebelum push: `npx tsc --noEmit` bersih, `npm run build` bersih, uji HTTP sidebar lokal, cek head remote vs sync record (`marketingku.muse-github-snapshot-sync.json` di folder induk, tidak ikut push).
- Kartu persetujuan push GitHub hanya "Allow" sekali (±30 menit); gabungkan perubahan jadi satu push.
- Setelah push: tunggu deployment Vercel READY, verifikasi live (route utama 200 — MarketingKu Tahap 1 belum ada login, jadi tidak ada redirect ke /login), tanpa membuat data uji live.

## Catatan perubahan

- 2026-12-14: Pengaturan menjadi menu berpanah + sub-menu (Ringkasan, Pengguna & Hak Akses, Data Master, Kanal & Template WA, Tambah Data Master — jangkar bagian halaman /pengaturan); semua menu & sub-menu bersimbol SVG gaya Lucide (bukan glif/huruf), mode ciut menampilkan simbol + tooltip nama menu.
