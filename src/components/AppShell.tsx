"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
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
import { useState } from "react";

const navigation = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "My profile", href: "/profile", icon: UserRound },
  { label: "Discover startups", href: "/discover", icon: Compass },
  { label: "Email generator", href: "/generator", icon: Sparkles },
  { label: "Outreach tracker", href: "/tracker", icon: Target },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const title =
    navigation.find((item) => item.href === pathname)?.label ??
    (pathname.startsWith("/startups/") ? "Startup profile" : "Dashboard");

  return (
    <div className={`app-frame ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark"><Command size={19} strokeWidth={2.6} /></span>
          <span className="brand-name">outreach<span>iq</span></span>
          <span className="brand-tag">BETA</span>
        </Link>
        <div className="workspace-switch">
          <span className="workspace-avatar">N</span>
          <span className="workspace-copy"><strong>Northstar Labs</strong><small>Free workspace</small></span>
          <ChevronDown size={15} />
        </div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
            return (
              <Link className={`nav-link ${active ? "active" : ""}`} href={href} key={href}>
                <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
                {label === "Outreach tracker" && <span className="nav-count">3</span>}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-tip">
          <div className="tip-icon"><Sparkles size={16} /></div>
          <strong>Make every intro count</strong>
          <p>Personalized outreach gets 3× more replies.</p>
          <Link href="/generator">Try the AI writer <ArrowUpRight size={14} /></Link>
        </div>
        <Link className="nav-link settings-link" href="/profile">
          <Settings2 size={17} strokeWidth={1.8} /><span>Settings</span>
        </Link>
        <div className="user-switch">
          <span className="user-avatar">AM</span>
          <span className="workspace-copy"><strong>Aarav Mehta</strong><small>Founder</small></span>
          <ChevronDown size={15} />
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button sidebar-toggle" aria-label="Toggle sidebar" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <PanelLeftClose size={18} />
            </button>
            <span className="topbar-title">{title}</span>
            <span className="topbar-divider">/</span>
            <span className="topbar-context">Workspace</span>
          </div>
          <div className="topbar-actions">
            <Link href="/discover" className="search-shortcut"><Search size={15} /><span>Search startups...</span><kbd>⌘ K</kbd></Link>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <span className="topbar-avatar">AM</span>
          </div>
        </header>
        <div className="page-content">{children}</div>
        <footer className="app-footer"><span>OutreachIQ</span><span>Built for ambitious founders in India <span className="footer-dot">·</span> v1.0</span></footer>
      </main>
    </div>
  );
}
