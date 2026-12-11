"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { createClient } from "../../lib/supabase/browser";
import { signOut as signOutUser } from "../../services/auth.service";

const navigation = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/session", label: "Session" },
  { href: "/planner", label: "Planner" },
  { href: "/goals", label: "Goals" },
  { href: "/analytics", label: "Analytics" },
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" }
];

type AppShellProps = {
  email: string;
  children: ReactNode;
};

export default function AppShell({ email, children }: AppShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  async function signOut() {
    await signOutUser(createClient());
    window.location.assign("/login");
  }

  return (
    <div className="app-frame">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">S</span>
          <div>
            <p className="brand-name">StudyTrack</p>
            <p className="brand-caption">Study with clarity</p>
          </div>
        </div>

        <nav className="side-nav" aria-label="Application">
          <p className="nav-label">Workspace</p>
          {navigation.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                className={`nav-item ${active ? "nav-item-active" : ""}`}
                href={item.href}
                key={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <span className="nav-dot" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="profile-chip">
            <span className="avatar" aria-hidden="true">{email.slice(0, 1).toUpperCase()}</span>
            <span className="profile-email" title={email}>{email}</span>
          </div>
          <button className="quiet-button" type="button" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      {menuOpen ? <button className="scrim" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} /> : null}

      <div className="app-content">
        <header className="mobile-header">
          <button className="menu-button" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
            <span aria-hidden="true">☰</span>
            <span className="sr-only">Toggle navigation</span>
          </button>
          <p className="mobile-brand">StudyTrack</p>
          <span className="mobile-status" aria-hidden="true" />
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
