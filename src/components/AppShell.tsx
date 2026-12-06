"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Command,
  Compass,
  LayoutDashboard,
  PanelLeftClose,
  Search,
  Settings2,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  getOutreachSnapshot,
  getProfileSnapshot,
  getServerOutreachSnapshot,
  getServerProfileSnapshot,
  OUTREACH_STORAGE_UNAVAILABLE,
  parseProfile,
  PROFILE_STORAGE_UNAVAILABLE,
  subscribeOutreach,
  subscribeProfile,
} from "@/lib/storage";

const navigation = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "My profile", href: "/profile", icon: UserRound },
  { label: "Discover startups", href: "/discover", icon: Compass },
  { label: "Lead enrichment", href: "/enrichment", icon: Search },
  { label: "Email generator", href: "/generator", icon: Sparkles },
  { label: "Outreach tracker", href: "/tracker", icon: Target },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const profileSnapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const outreachSnapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const profile = useMemo(() => parseProfile(profileSnapshot), [profileSnapshot]);
  const profileName = profile.name.trim() || "Your profile";
  const companyName = profile.company.trim() || "Your workspace";
  const userInitials = getInitials(profile.name);
  const companyInitial = profile.company.trim().charAt(0).toUpperCase() || "O";
  const storageUnavailable = profileSnapshot === PROFILE_STORAGE_UNAVAILABLE
    || outreachSnapshot === OUTREACH_STORAGE_UNAVAILABLE;
  const title =
    navigation.find((item) => item.href === pathname)?.label ??
    (pathname.startsWith("/startups/") ? "Startup profile" : "Dashboard");

  return (
    <div className={`app-frame ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="OutreachIQ dashboard">
          <span className="brand-mark"><Command size={19} strokeWidth={2.6} /></span>
          <span className="brand-name">outreach<span>iq</span></span>
          <span className="brand-tag">BETA</span>
        </Link>
        <div className="workspace-summary">
          <span className="workspace-avatar">{companyInitial}</span>
          <span className="workspace-copy"><strong>{companyName}</strong><small>Local workspace</small></span>
        </div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
            return (
              <Link className={`nav-link ${active ? "active" : ""}`} href={href} key={href} aria-label={label}>
                <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-tip">
          <div className="tip-icon"><Sparkles size={16} /></div>
          <strong>Make every intro count</strong>
          <p>Build thoughtful introductions with personalized context.</p>
          <Link href="/generator">Try the email generator <ArrowUpRight size={14} /></Link>
        </div>
        <Link className="nav-link settings-link" href="/profile">
          <Settings2 size={17} strokeWidth={1.8} /><span>Settings</span>
        </Link>
        <div className="user-summary">
          <span className="user-avatar" aria-hidden="true">{userInitials}</span>
          <span className="workspace-copy"><strong>{profileName}</strong><small>{profile.role.trim() || "Complete your profile"}</small></span>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button sidebar-toggle" aria-label="Toggle sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}>
              <PanelLeftClose size={18} />
            </button>
            <span className="topbar-title">{title}</span>
            <span className="topbar-divider">/</span>
            <span className="topbar-context">Workspace</span>
          </div>
          <div className="topbar-actions">
            <Link href="/discover" className="search-shortcut" aria-label="Discover startups"><Search size={15} /><span>Discover startups</span></Link>
            <span className="topbar-avatar" aria-hidden="true">{userInitials}</span>
          </div>
        </header>
        {storageUnavailable && <p className="storage-warning" role="alert">Browser local storage is unavailable. Your profile and outreach data cannot be loaded or saved; enable local storage and refresh.</p>}
        <div className="page-content">{children}</div>
        <footer className="app-footer"><span>OutreachIQ</span><span>Built for ambitious founders in India <span className="footer-dot">·</span> v1.0</span></footer>
      </main>
    </div>
  );
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "OI";
}
