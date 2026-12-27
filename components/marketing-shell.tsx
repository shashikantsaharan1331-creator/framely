"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown, LogIn } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/demo", label: "Demo" },
];

export function MarketingShell({
  children,
  maxWidth = "max-w-6xl",
  contentClassName = "",
}: {
  children: React.ReactNode;
  maxWidth?: string;
  contentClassName?: string;
}) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <main className="snooker-baize-bg relative flex min-h-screen flex-col overflow-x-clip px-3.5 py-3.5 text-white sm:px-8 sm:py-6">
      <div className={`mx-auto flex w-full flex-1 flex-col ${maxWidth} gap-5 sm:gap-8`}>
        {/* Shared Single-Frame Navigation Header */}
        <header className="liquid-glass rounded-2xl px-3.5 py-2.5 sm:rounded-3xl sm:px-6 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            {/* Brand */}
            <Link href="/" className="flex items-center gap-2.5 min-w-0">
              <span
                className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#f0c48d]/50 bg-gradient-to-br from-[#eab377] via-[#9b5923] to-[#1a101d] shadow-md sm:h-9 sm:w-9"
                aria-hidden="true"
              >
                <span className="h-3 w-3 rounded-full bg-white/95 text-[8px] font-black leading-[12px] text-[#1a101d] text-center sm:h-3.5 sm:w-3.5 sm:text-[9px] sm:leading-[14px]">
                  8
                </span>
              </span>
              <div className="min-w-0">
                <p className="font-luxury truncate text-base font-semibold tracking-wide text-white leading-none sm:text-lg">
                  Framely
                </p>
                <p className="mt-0.5 truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-[#f0c48d] sm:text-[10px] sm:tracking-[0.2em]">
                  Club OS
                </p>
              </div>
            </Link>

            {/* Desktop Center Page Tabs */}
            <nav
              aria-label="Primary"
              className="hidden md:flex items-center gap-1 rounded-full border border-white/10 bg-black/25 p-1"
            >
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-gradient-to-r from-[#eab377]/25 to-violet-500/25 text-[#f7dec0] border border-[#f0c48d]/35 shadow-sm"
                        : "border border-transparent text-zinc-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Auth CTAs */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                href="/login"
                className={`liquid-pill inline-flex items-center justify-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition sm:px-4 sm:py-2 sm:text-xs ${
                  isActive("/login")
                    ? "border-violet-400/50 bg-violet-500/20 text-white"
                    : "text-zinc-100 hover:bg-white/15"
                }`}
              >
                <LogIn className="h-3 w-3 text-violet-300 sm:h-3.5 sm:w-3.5" />
                Login
              </Link>
              <Link
                href="/signup"
                className={`glass-shimmer inline-flex items-center justify-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow transition hover:brightness-105 sm:px-4 sm:py-2 sm:text-xs ${
                  isActive("/signup")
                    ? "border-[#f8e6bd]/80 bg-gradient-to-r from-[#f3d1a4] to-[#eab377] text-[#140e09]"
                    : "border-[#f0c48d]/55 bg-gradient-to-r from-[#eab377] to-[#d4944e] text-[#140e09]"
                }`}
              >
                <Crown className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                Try Free
              </Link>
            </div>
          </div>

          {/* Mobile Compact 4-Tab Page Switcher (zero overflow, one-tap page navigation) */}
          <nav
            aria-label="Mobile pages"
            className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/30 p-1 md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-center rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? "border border-[#f0c48d]/35 bg-gradient-to-r from-[#eab377]/25 to-violet-500/25 text-[#f7dec0] shadow-sm"
                      : "border border-transparent text-zinc-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>

        {/* Main Page Content */}
        <div className={`flex-1 ${contentClassName}`}>{children}</div>

        {/* Compact Shared Footer */}
        <footer className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-[11px] text-zinc-400">
          <span className="font-medium text-zinc-300">Framely Club OS</span>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <Link href="/features" className="hover:text-white">
              Features
            </Link>
            <Link href="/pricing" className="hover:text-white">
              Pricing
            </Link>
            <Link href="/demo" className="hover:text-white">
              Demo
            </Link>
            <Link href="/login" className="hover:text-white">
              Login
            </Link>
            <Link href="/signup" className="hover:text-white">
              Sign Up
            </Link>
            <Link href="/t" className="hover:text-white">
              Table View
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
