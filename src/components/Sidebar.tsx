"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Simbol menu (aturan tetap 2026-12-14): tiap menu bersimbol yang mewakili
 * maknanya, bukan ubin huruf singkatan — saat menu diciutkan hanya simbol
 * yang tampil, jadi harus tetap dikenali (+ title/tooltip nama menu).
 * lucide-react belum jadi dependensi, jadi dipakai SVG inline gaya Lucide
 * (viewBox 24, stroke 2, round caps/joins), set yang sama antar aplikasi
 * Rancang Alur. Pemetaan: Dashboard=LayoutDashboard, Kampanye=Megaphone,
 * Lead=UserPlus, CRM=Users, Sales=ShoppingCart, Database
 * Pertumbuhan=TrendingUp, Laporan=BarChart3, Kanal & Sinkronisasi=RefreshCw,
 * Pengaturan=Settings (roda gigi).
 */
const ICON_PATHS: Record<string, React.ReactNode> = {
  LayoutDashboard: (
    <>
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </>
  ),
  Megaphone: (
    <>
      <path d="m3 11 18-5v12L3 14v-3z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </>
  ),
  UserPlus: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="8.5" cy="7" r="4" />
      <line x1="20" x2="20" y1="8" y2="14" />
      <line x1="23" x2="17" y1="11" y2="11" />
    </>
  ),
  Users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  ShoppingCart: (
    <>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </>
  ),
  TrendingUp: (
    <>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </>
  ),
  BarChart3: (
    <>
      <path d="M3 3v18h18" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </>
  ),
  RefreshCw: (
    <>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </>
  ),
  Settings: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  MessagesSquare: (
    <>
      <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
      <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
    </>
  ),
  CheckCircle2: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  Filter: <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />,
  FileText: (
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </>
  ),
  UserCog: (
    <>
      <circle cx="9" cy="7" r="4" />
      <path d="M2 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 3.03 1.4" />
      <circle cx="18" cy="18" r="3" />
      <path d="M18 13.5v1.5M18 21v1.5M13.5 18H15M21 18h1.5M14.8 14.8l1.1 1.1M20.1 20.1l1.1 1.1M21.2 14.8l-1.1 1.1M15.9 20.1l-1.1 1.1" />
    </>
  ),
  Database: (
    <>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14a9 3 0 0 0 18 0V5" />
      <path d="M3 12a9 3 0 0 0 18 0" />
    </>
  ),
  Share2: (
    <>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
      <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
    </>
  ),
  History: (
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </>
  ),
  CirclePlus: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </>
  ),
};

function MenuIcon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      data-menu-icon={name}
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

type NavChild = { href: string; label: string; icon: string };
type NavItem = { href: string; label: string; icon: string; children?: NavChild[] };

const NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/kampanye", label: "Kampanye", icon: "Megaphone" },
  { href: "/lead", label: "Lead", icon: "UserPlus" },
  {
    href: "/crm",
    label: "CRM",
    icon: "Users",
    children: [
      { href: "/crm", label: "Kontak & Interaksi", icon: "MessagesSquare" },
      { href: "/crm/tugas", label: "Tugas Follow-Up", icon: "CheckCircle2" },
    ],
  },
  {
    href: "/sales",
    label: "Sales",
    icon: "ShoppingCart",
    children: [
      { href: "/sales", label: "Pipeline", icon: "Filter" },
      { href: "/sales/penawaran", label: "Penawaran", icon: "FileText" },
    ],
  },
  { href: "/pertumbuhan", label: "Database Pertumbuhan", icon: "TrendingUp" },
  { href: "/laporan", label: "Laporan", icon: "BarChart3" },
  { href: "/kanal", label: "Kanal & Sinkronisasi", icon: "RefreshCw" },
  {
    // Pengaturan = menu berpanah + sub-menu (aturan tetap 2026-12-14), bukan
    // label bagian yang selalu terbuka. Halaman landing /pengaturan menjadi
    // item pertama sub-menu "Ringkasan"; bagian-bagian halamannya menjadi
    // sub-menu jangkar. Belum ada login/role di MarketingKu, jadi tidak ada
    // penyaringan visibilitas per role yang berubah.
    href: "/pengaturan",
    label: "Pengaturan",
    icon: "Settings",
    children: [
      { href: "/pengaturan", label: "Ringkasan", icon: "LayoutDashboard" },
      { href: "/pengaturan#pengguna", label: "Pengguna & Hak Akses", icon: "UserCog" },
      { href: "/pengaturan#data-master", label: "Data Master", icon: "Database" },
      { href: "/pengaturan#kanal-template", label: "Kanal & Template WA", icon: "Share2" },
      { href: "/pengaturan#tambah-master", label: "Tambah Data Master", icon: "CirclePlus" },
      { href: "/pengaturan#audit-log", label: "Audit Log", icon: "History" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export default function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hash, setHash] = useState("");
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);
  // Menu berpanah: seluruh baris = tombol buka/tutup. Default: menu yang
  // memuat halaman aktif terbuka; klik manual menang sampai pindah halaman.
  const [openOverride, setOpenOverride] = useState<Record<string, boolean>>({});
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setOpenOverride({});
  }

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 pt-5 pb-4">
        <img
          src="/logo-marketingku.png"
          alt="Logo MarketingKu"
          className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-1"
        />
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-white">MarketingKu</p>
            <p className="truncate text-xs text-blue-200">Marketing, Lead &amp; Sales</p>
          </div>
        )}
      </div>
      {!collapsed && (
        <div className="px-4 pb-3">
          <p className="rounded-xl border border-blue-800/60 bg-blue-950/70 px-3 py-2 text-xs font-semibold text-blue-100">
            Masuk sebagai: Manager Marketing
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-blue-200/80">Tahap 1 — lead masuk manual &amp; impor. Otomatisasi kanal masuk Tahap 2.</p>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Menu utama">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          const linkCls = `mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
            active ? "bg-blue-800 text-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]" : "text-blue-100 hover:bg-blue-900/60 hover:text-white"
          }`;
          if (!n.children) {
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMobileOpen(false)}
                className={linkCls}
                title={collapsed ? n.label : undefined}
                aria-label={collapsed ? n.label : undefined}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                  <MenuIcon name={n.icon} />
                </span>
                {!collapsed && <span className="min-w-0 flex-1 truncate">{n.label}</span>}
              </Link>
            );
          }
          const expanded = openOverride[n.href] ?? active;
          if (collapsed) {
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMobileOpen(false)}
                className={linkCls}
                title={n.label}
                aria-label={n.label}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                  <MenuIcon name={n.icon} />
                </span>
              </Link>
            );
          }
          return (
            <div key={n.href}>
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={expanded ? `Tutup sub-menu ${n.label}` : `Buka sub-menu ${n.label}`}
                onClick={() => setOpenOverride((prev) => ({ ...prev, [n.href]: !expanded }))}
                className={`mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition hover:bg-blue-900/60 ${
                  active ? "text-white" : "text-blue-100 hover:text-white"
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                  <MenuIcon name={n.icon} />
                </span>
                <span className="min-w-0 flex-1 truncate">{n.label}</span>
                <span className="shrink-0 px-1 text-xs font-bold">{expanded ? "▾" : "▸"}</span>
              </button>
              {expanded && (
                <div className="ml-6 border-l border-blue-800/60 pl-2">
                  {n.children.map((c) => {
                    const [childPath, childHash] = c.href.split("#");
                    const childActive =
                      pathname === childPath && (childHash ? hash === `#${childHash}` : hash === "");
                    return (
                      <Link
                        key={c.href}
                        href={c.href}
                        onClick={() => {
                          setMobileOpen(false);
                          setHash(childHash ? `#${childHash}` : "");
                        }}
                        className={`mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                          childActive ? "bg-blue-800 text-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]" : "text-blue-100 hover:bg-blue-900/60 hover:text-white"
                        }`}
                      >
                        <MenuIcon name={c.icon} className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{c.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="hidden border-t border-blue-900/60 p-3 lg:block">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Bentangkan menu" : undefined}
          aria-label={collapsed ? "Bentangkan menu" : "Ciutkan menu"}
          className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-blue-200 hover:bg-blue-900/60 hover:text-white"
        >
          {collapsed ? "»" : "« Ciutkan menu"}
        </button>
      </div>
      {!collapsed && (
        <div className="border-t border-blue-900/60 px-4 pt-2 pb-4 text-center">
          <p className="text-[11px] font-semibold leading-tight tracking-wide text-blue-200">by</p>
          <div className="mx-auto mt-1 w-[70px] rounded-xl bg-white p-1">
            <img src="/logo-rancang-alur.png" alt="Rancang Alur" className="h-auto w-full" />
          </div>
          <p className="mt-1.5 text-[10px] font-medium leading-tight text-blue-200">Rancang Sistem Sesuai Alurmu</p>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka menu"
          className="rounded-xl border border-slate-200 px-3 py-2 text-base font-bold text-slate-700"
        >
          ☰
        </button>
        <img src="/logo-marketingku.png" alt="Logo MarketingKu" className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold tracking-tight text-slate-900">MarketingKu</p>
          <p className="truncate text-xs text-slate-500">Marketing, Lead &amp; Sales</p>
        </div>
        <span className="shrink-0 rounded-full bg-blue-800 px-3 py-1 text-xs font-semibold text-white">Manager</span>
      </div>

      <aside className={`fixed inset-y-0 left-0 z-40 hidden bg-gradient-to-b from-[#0a0f38] to-[#141a52] transition-all lg:block ${collapsed ? "w-20" : "w-64"}`} aria-label="Sidebar">
        {nav}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-[#0a0f38]/60" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-gradient-to-b from-[#0a0f38] to-[#141a52] shadow-2xl">
            <div className="flex justify-end p-2">
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Tutup" className="rounded-lg px-3 py-2 text-lg text-blue-200 hover:text-white">
                ✕
              </button>
            </div>
            <div className="h-[calc(100%-3rem)]">{nav}</div>
          </aside>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" aria-label="Navigasi cepat">
        {[
          { href: "/", label: "Dashboard", icon: "LayoutDashboard" },
          { href: "/lead", label: "Lead", icon: "UserPlus" },
          { href: "/crm", label: "CRM", icon: "Users" },
          { href: "/sales", label: "Sales", icon: "ShoppingCart" },
          { href: "/laporan", label: "Laporan", icon: "BarChart3" },
        ].map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex flex-1 flex-col items-center gap-0.5 px-1 py-2 text-center text-[11px] font-semibold ${isActive(pathname, n.href) ? "text-blue-800" : "text-slate-400"}`}
          >
            <MenuIcon name={n.icon} className="h-5 w-5" />
            {n.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
