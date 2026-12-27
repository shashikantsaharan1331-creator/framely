"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Crown,
  MessageCircle,
  Sparkles,
  Wrench,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import { toWhatsAppDigits } from "@/lib/player-info";

const FAQS = [
  {
    q: "How does Locked UPI block underpayment?",
    a: "Exact computed rupees are baked into the QR & deep link so GPay/PhonePe/Paytm cannot edit the amount.",
  },
  {
    q: "How are staff cash & cancellations tracked?",
    a: "Every cancel requires a written reason in your Owner Audit Log, and Shift Handover compares drawer cash to settled frames.",
  },
  {
    q: "Do I need special hardware?",
    a: "No — works in Safari/Chrome on any phone, iPad, or laptop. Print QR standees directly from Staff Console.",
  },
  {
    q: "How do the 7-day trial & ₹1,500 setup work?",
    a: "Try free for 7 days without a card, then pick Starter (₹399/mo) or Pro (₹599/mo) + ₹1,500 one-time club onboarding.",
  },
];

export function PricingView() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [supportWhatsapp, setSupportWhatsapp] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchJson<{ supportWhatsapp?: string | null }>("/api/auth/login", {
      cache: "no-store",
    }).then(({ ok, data }) => {
      if (cancelled || !ok) return;
      if (data.supportWhatsapp !== undefined) {
        setSupportWhatsapp(data.supportWhatsapp);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const supportWaDigits = supportWhatsapp ? toWhatsAppDigits(supportWhatsapp) : "";
  const supportWaHref = supportWaDigits
    ? `https://wa.me/${supportWaDigits}?text=${encodeURIComponent(
        `Hi Framely team! I'm interested in the Pro (${
          billingCycle === "annual" ? "Annual" : "Monthly"
        }) plan for my snooker club.`
      )}`
    : null;

  return (
    <div className="font-pricing space-y-5 sm:space-y-8 animate-fade-up">
      {/* Header & Billing Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
            Pricing &amp; Onboarding
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            7-Day Trial · Simple Plans
          </h1>
        </div>

        <div className="liquid-pill inline-flex items-center rounded-xl p-1 text-[11px] font-medium sm:text-xs">
          <button
            type="button"
            onClick={() => setBillingCycle("monthly")}
            className={`rounded-lg px-3 py-1.5 transition sm:px-4 ${
              billingCycle === "monthly"
                ? "bg-white/15 text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("annual")}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 transition sm:px-4 ${
              billingCycle === "annual"
                ? "bg-gradient-to-r from-[#d4af37] to-[#e5c158] font-semibold text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Annual
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9px] sm:text-[10px] ${
                billingCycle === "annual"
                  ? "bg-black/20 text-zinc-950"
                  : "bg-emerald-500/20 text-emerald-300"
              }`}
            >
              -17%
            </span>
          </button>
        </div>
      </div>

      {/* Side-by-Side Pricing Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-6">
        {/* Starter Plan */}
        <article className="liquid-glass flex h-full min-w-0 flex-col justify-between rounded-2xl border-violet-400/25 p-5 space-y-4 transition-all duration-300 hover:border-violet-400/45 sm:rounded-[2rem] sm:p-7 sm:space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-300">
                Starter
              </p>
              <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
                ≤4 Tables
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                  {billingCycle === "monthly" ? "₹399" : "₹3,999"}
                </span>
                <span className="text-xs text-zinc-400 sm:text-sm">
                  {billingCycle === "monthly" ? "/mo" : "/yr"}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-violet-300/95">
                + ₹1,500 one-time setup
              </p>
            </div>

            <ul className="space-y-2 pt-1 text-xs text-zinc-200">
              {[
                "Up to 4 QR tables with live timers",
                "Loser Pays + Split locked UPI checkout",
                "Player ↔ Staff Payment Verification",
                "Owner Vault & WhatsApp receipts",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href={`/signup?plan=starter&cycle=${billingCycle}`}
            className="liquid-pill flex w-full items-center justify-center gap-1.5 rounded-xl border-violet-400/40 bg-violet-500/20 py-3 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/30 sm:rounded-2xl"
          >
            Start Starter 7-Day Trial
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>

        {/* Pro Plan */}
        <article className="luxury-vault luxury-vault-glow relative flex h-full min-w-0 flex-col justify-between rounded-2xl border-[#f3d59b]/45 p-5 space-y-4 transition-all duration-300 sm:rounded-[2rem] sm:p-7 sm:space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#f3d59b]">
                Pro
              </p>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#f3d59b]/50 bg-[#d4af37]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#f8e6bd]">
                <Crown className="h-3 w-3 text-[#d4af37]" />
                Unlimited
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-3xl font-semibold tracking-tight text-[#fffdf7] sm:text-5xl">
                  {billingCycle === "monthly" ? "₹599" : "₹5,999"}
                </span>
                <span className="text-xs text-zinc-300 sm:text-sm">
                  {billingCycle === "monthly" ? "/mo" : "/yr"}
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[#f3d59b]">
                + ₹1,500 one-time setup
              </p>
            </div>

            <ul className="space-y-2 pt-1 text-xs text-zinc-100">
              {[
                "Unlimited tables + live TV Wall display",
                "Peak pricing rules & Shift cash handover",
                "Day / Weekly / Monthly gross revenue graph",
                "WhatsApp retention broadcasts & leaderboard",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f3d59b]" />
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href={`/signup?plan=pro&cycle=${billingCycle}`}
            className="glass-shimmer flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] py-3 text-xs font-semibold text-zinc-950 shadow-md transition hover:brightness-105 sm:rounded-2xl"
          >
            Start Pro 7-Day Trial
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>
      </section>

      {/* Compact 3-Step Bar + Onboarding Setup */}
      <section className="grid gap-3.5 lg:grid-cols-12">
        <div className="liquid-glass relative overflow-hidden rounded-2xl p-4 space-y-3 sm:rounded-3xl sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-luxury text-lg font-semibold text-white sm:text-xl">
              Go Live in 3 Steps
            </h2>
            <span className="brass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-[#f8e6bd]">
              <Sparkles className="h-3 w-3 text-[#d4af37]" />
              No Card Needed
            </span>
          </div>

          <div
            className="h-[2px] w-full overflow-hidden rounded-full bg-white/10"
            aria-hidden="true"
          >
            <div className="step-beam h-full w-full bg-gradient-to-r from-violet-400 via-[#f0c48d] to-amber-400" />
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              {
                step: "01",
                title: "Register",
                desc: "Set club & PINs",
                tone: "border-violet-400/40 bg-violet-500/20 text-violet-200",
              },
              {
                step: "02",
                title: "Print QRs",
                desc: "Place on tables",
                tone: "border-[#f0c48d]/45 bg-[#eab377]/20 text-[#f7dec0]",
              },
              {
                step: "03",
                title: "Track ₹",
                desc: "Live on phone",
                tone: "border-teal-400/40 bg-teal-500/20 text-teal-200",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="liquid-glass-subtle rounded-xl p-2.5 text-center space-y-1 sm:p-3 sm:text-left"
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold ${item.tone}`}
                >
                  {item.step}
                </span>
                <p className="text-xs font-bold text-white">{item.title}</p>
                <p className="text-[10px] leading-tight text-zinc-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="liquid-glass-subtle flex flex-col justify-between gap-3 rounded-2xl border-[#f3d59b]/25 p-4 sm:rounded-3xl sm:p-6 lg:col-span-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#f3d59b]/35 bg-[#d4af37]/15 text-[#f3d59b]">
              <Wrench className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                Club Onboarding ·{" "}
                <span className="text-amber-200">₹1,500 once</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                We configure your table tariffs, locked UPI QR standees, staff
                PIN vault, and TV wall display so you launch smoothly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {supportWaHref ? (
              <a
                href={supportWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                Book Setup on WhatsApp
              </a>
            ) : (
              <Link
                href="/signup"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#f3d59b]/40 bg-[#d4af37]/15 px-3.5 py-2.5 text-xs font-semibold text-[#f8e6bd] transition hover:bg-[#d4af37]/25"
              >
                Start Free Trial →
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Smooth Quick FAQ Accordion */}
      <section className="liquid-glass rounded-2xl px-4 py-3.5 space-y-1 sm:rounded-3xl sm:p-6">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300 pb-1">
          Quick FAQ
        </p>
        <div className="divide-y divide-white/10">
          {FAQS.map((faq, idx) => {
            const open = openFaqIdx === idx;
            return (
              <div key={faq.q} className="py-2.5 first:pt-0.5 last:pb-0.5">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-white transition hover:text-[#f0c48d] sm:text-sm"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-300 ${
                      open ? "rotate-180 text-[#f0c48d]" : ""
                    }`}
                  />
                </button>
                <div
                  className="accordion-content"
                  data-open={open ? "true" : "false"}
                >
                  <div className="accordion-inner">
                    <p className="mt-1.5 pr-4 text-xs leading-relaxed text-zinc-300">
                      {faq.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
