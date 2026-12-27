"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Crown,
  IndianRupee,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Split,
  Timer,
  Tv,
  Users,
  Wrench,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import { toWhatsAppDigits } from "@/lib/player-info";

const FAQS = [
  {
    q: "How does Locked UPI stop players from paying less?",
    a: "When a table stops, Framely embeds the exact computed rupee amount (am=...) directly into your club's UPI QR and deep link. Payment apps like GPay, PhonePe, and Paytm lock that amount so players cannot edit it down.",
  },
  {
    q: "What if counter staff cancel a frame or undercount cash?",
    a: "Every cancellation requires a written reason and is permanently stamped with elapsed time in your Owner Audit Log. Shift Handover also compares actual drawer cash against cash frames settled during that shift.",
  },
  {
    q: "Do I need special billing hardware or tablets?",
    a: "No. Framely runs directly in Safari or Chrome on any phone, iPad, Android tablet, or counter laptop. You simply print your table QR cards from the Staff Console and place them beside each table.",
  },
  {
    q: "How do the 7-day free trial and ₹1,500 one-time setup work?",
    a: "You can launch your club immediately with all features unlocked for 7 days without entering a card. Afterwards, pick Starter (₹399/mo or ₹3,999/yr) or Pro (₹599/mo or ₹5,999/yr), plus ₹1,500 one-time done-for-you club setup.",
  },
];

const FEATURES = [
  {
    icon: QrCode,
    title: "Table-Side QR Timers",
    desc: "Players scan a printed table QR, enter their name, and start their frame in seconds—no app download needed.",
    accent: "text-emerald-300 border-emerald-400/25 bg-emerald-500/15",
  },
  {
    icon: IndianRupee,
    title: "Locked-Amount UPI & Split Pay",
    desc: "Generates exact-rupee UPI QRs when a frame stops—no underpayment—plus fair split billing across players.",
    accent: "text-[#f8e6bd] border-[#f3d59b]/30 bg-[#d4af37]/15",
  },
  {
    icon: ShieldCheck,
    title: "Anti-Skimming Owner Vault",
    desc: "Track live Cash vs. UPI collections, every paused break, mandatory cancel reasons, and full audit history.",
    accent: "text-amber-300 border-amber-400/25 bg-amber-500/15",
  },
  {
    icon: Timer,
    title: "Staff Command & Pause Approvals",
    desc: "Counter staff control tables with a 4-digit PIN, approve player pause requests, and send WhatsApp bill receipts.",
    accent: "text-sky-300 border-sky-400/25 bg-sky-500/15",
  },
  {
    icon: ClipboardCheck,
    title: "Shift Cash-in-Drawer Handover",
    desc: "Reconcile outgoing staff shifts against expected cash totals (with optional drawer count) in one tap.",
    accent: "text-teal-300 border-teal-400/25 bg-teal-500/15",
  },
  {
    icon: Tv,
    title: "TV Lounge Display & Leaderboard",
    desc: "Cast live table occupancy on your club TV wall and keep regulars coming back with player leaderboards.",
    accent: "text-purple-300 border-purple-400/25 bg-purple-500/15",
  },
];

function RevealBlock({
  children,
  className = "",
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const t = setTimeout(() => setVisible(true), 0);
      return () => clearTimeout(t);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px 40px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-visible={visible ? "true" : "false"}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`reveal-card ${className}`}
    >
      {children}
    </div>
  );
}

type SignupResult = {
  club: { id: string; name: string; slug: string };
  trialEndsAt: string;
  routes: {
    lobby: string;
    staff: string;
    owner: string;
    tv: string;
    leaderboard: string;
  };
};

function slugPreview(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "royal-cue-club"
  );
}

export function HomeShowcase() {
  const router = useRouter();
  const [authTab, setAuthTab] = useState<"signup" | "owner-login" | "staff-login">("signup");

  // Platform settings
  const [allowPublicSignup, setAllowPublicSignup] = useState(true);
  const [requiresInviteCode, setRequiresInviteCode] = useState(false);
  const [supportWhatsapp, setSupportWhatsapp] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");
  const [selectedPlan, setSelectedPlan] = useState<"starter" | "pro">("pro");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Signup state
  const [clubName, setClubName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerContact, setOwnerContact] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [upiId, setUpiId] = useState("");
  const [workerPin, setWorkerPin] = useState("");
  const [ownerPin, setOwnerPin] = useState("");
  const [tableCount, setTableCount] = useState("4");
  const [hourlyRate, setHourlyRate] = useState("150");
  const [signupBusy, setSignupBusy] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signupResult, setSignupResult] = useState<SignupResult | null>(null);

  // Owner login state
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Staff login state (empty until staff enters club name)
  const [staffClubSlug, setStaffClubSlug] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [staffLocked, setStaffLocked] = useState(false);
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffError, setStaffError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetchJson<{
      allowPublicSignup?: boolean;
      requiresInviteCode?: boolean;
      supportWhatsapp?: string | null;
      supportEmail?: string | null;
    }>("/api/auth/login", { cache: "no-store" }).then(({ ok, data }) => {
      if (cancelled || !ok) return;
      if (typeof data.allowPublicSignup === "boolean") {
        setAllowPublicSignup(data.allowPublicSignup);
      }
      if (typeof data.requiresInviteCode === "boolean") {
        setRequiresInviteCode(data.requiresInviteCode);
      }
      if (data.supportWhatsapp !== undefined) {
        setSupportWhatsapp(data.supportWhatsapp);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSignupBusy(true);
    setSignupError("");
    try {
      const { ok, data } = await fetchJson<SignupResult>("/api/clubs/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clubName,
          ownerName,
          ownerContact,
          password,
          inviteCode,
          upiId,
          workerPin,
          ownerPin,
          tableCount: Number(tableCount),
          hourlyRate: Number(hourlyRate),
        }),
      });
      if (!ok) {
        setSignupError(data.error || "Failed to create club");
        return;
      }
      setSignupResult(data);
    } catch (err: unknown) {
      setSignupError(
        err instanceof Error ? err.message : "Failed to create club"
      );
    } finally {
      setSignupBusy(false);
    }
  }

  async function handleOwnerLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const { ok, data } = await fetchJson<{
        clubs?: Array<{
          slug: string;
          ownerToken: string;
          ownerRoute: string;
        }>;
      }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "owner",
          identifier: loginIdentifier.trim(),
          password: loginPassword,
        }),
      });
      if (!ok || !data.clubs?.length) {
        setLoginError(data.error || "Sign in failed");
        return;
      }
      for (const c of data.clubs) {
        sessionStorage.setItem(`framely_owner_token_${c.slug}`, c.ownerToken);
      }
      router.push(data.clubs[0].ownerRoute);
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleStaffLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedClub = staffClubSlug.trim();
    const cleaned = staffPin.replace(/\D/g, "").slice(0, 4);
    if (!cleanedClub) {
      setStaffError("Enter your club name first.");
      return;
    }
    if (cleaned.length !== 4) {
      setStaffError(
        staffLocked
          ? "Enter the 4-digit Owner PIN to unlock the Staff Vault."
          : "Enter your 4-digit Staff PIN."
      );
      return;
    }
    setStaffBusy(true);
    setStaffError("");
    try {
      const { ok, status, data } = await fetchJson<{
        club?: { slug: string };
        route?: string;
        staffLocked?: boolean;
      }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "staff",
          clubKey: cleanedClub,
          pin: cleaned,
        }),
      });
      if (!ok || !data.club) {
        setStaffPin("");
        if (status === 423 || data.staffLocked) {
          setStaffLocked(true);
        }
        setStaffError(data.error || "Wrong PIN");
        return;
      }
      setStaffLocked(false);
      sessionStorage.setItem(`framely_staff_pin_${data.club.slug}`, cleaned);
      router.push(data.route || `/c/${data.club.slug}/staff`);
    } catch (err: unknown) {
      setStaffError(err instanceof Error ? err.message : "Staff sign in failed");
    } finally {
      setStaffBusy(false);
    }
  }

  const supportWaDigits = supportWhatsapp ? toWhatsAppDigits(supportWhatsapp) : "";
  const supportWaHref = supportWaDigits
    ? `https://wa.me/${supportWaDigits}?text=${encodeURIComponent(
        `Hi Framely team! I'm interested in the ${
          selectedPlan === "starter" ? "Starter" : "Pro"
        } (${billingCycle === "annual" ? "Annual" : "Monthly"}) plan for my snooker club.`
      )}`
    : null;

  return (
    <>
      {/* Feature Grid with Scroll-Triggered Stagger */}
      <section className="space-y-8">
        <RevealBlock className="flex flex-wrap items-end justify-between gap-4 px-1">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
              Built for Modern Cue Lounges
            </p>
            <h2 className="font-luxury text-3xl font-semibold text-white sm:text-4xl">
              Everything Your Club Needs
            </h2>
          </div>
          <Link
            href="/t"
            className="liquid-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:scale-[1.02] hover:bg-white/10"
          >
            <Split className="h-3.5 w-3.5" />
            Preview Player Table View →
          </Link>
        </RevealBlock>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => {
            const Icon = f.icon;
            return (
              <RevealBlock key={f.title} delayMs={idx * 45}>
                <article className="liquid-glass group h-full rounded-[2rem] p-7 sm:p-8 space-y-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#f3d59b]/35 hover:shadow-[0_24px_50px_-16px_rgba(212,175,55,0.22)]">
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-110 ${f.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-lg font-bold tracking-tight text-white">
                    {f.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-300/95">
                    {f.desc}
                  </p>
                </article>
              </RevealBlock>
            );
          })}
        </div>
      </section>

      {/* Transparent Pricing Tiers (Minimal Brand Typography + ₹1,500 One-Time Setup) */}
      <section id="pricing" className="font-pricing scroll-mt-10 space-y-8">
        <RevealBlock className="flex flex-wrap items-end justify-between gap-4 px-1">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
              Simple Transparent Pricing
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              7-Day Free Trial, Then Pick Your Plan
            </h2>
            <p className="text-xs sm:text-sm font-normal tracking-normal text-zinc-400">
              Start with every feature unlocked for 7 days. Subscription + ₹1,500 one-time club setup.
            </p>
          </div>

          <div className="liquid-pill inline-flex items-center rounded-2xl p-1 text-xs font-medium tracking-normal">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-xl px-4 py-2 transition ${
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
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 transition ${
                billingCycle === "annual"
                  ? "bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Annual
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  billingCycle === "annual"
                    ? "bg-black/20 text-zinc-950"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                ~2 months free
              </span>
            </button>
          </div>
        </RevealBlock>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Starter Plan */}
          <RevealBlock delayMs={35}>
            <article className="liquid-glass flex h-full flex-col justify-between rounded-[2.25rem] p-7 sm:p-9 space-y-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/35">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                      Starter
                    </p>
                    <h3 className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
                      Up to 4 Tables
                    </h3>
                  </div>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-medium tracking-normal text-emerald-200">
                    7-Day Free Trial
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                      {billingCycle === "monthly" ? "₹399" : "₹3,999"}
                    </span>
                    <span className="text-sm font-normal tracking-normal text-zinc-400">
                      {billingCycle === "monthly" ? "/ month" : "/ year (~2 months free)"}
                    </span>
                  </div>
                  <p className="text-xs font-medium tracking-normal text-emerald-300/95">
                    + ₹1,500 one-time club setup
                  </p>
                </div>

                <p className="text-xs font-normal tracking-normal text-zinc-400">
                  {billingCycle === "monthly"
                    ? "Or ₹3,999/yr billed annually (~2 months free)"
                    : "Standard monthly rate: ₹399/mo · Save ₹789/yr on annual"}
                </p>

                <ul className="space-y-2.5 pt-2 text-xs sm:text-sm font-normal tracking-normal text-zinc-200">
                  {[
                    "Up to 4 snooker / pool tables with printable QR standees",
                    "Player mobile timer + Locked exact-rupee UPI checkout",
                    "Staff PIN vault with sound chime alerts & Peak-Hour Waitlist",
                    "Anti-skimming Owner Vault + Cash vs. UPI audit trail",
                    "1-tap WhatsApp EOD summary & bill receipts",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href="#register"
                onClick={() => {
                  setSelectedPlan("starter");
                  setTableCount("4");
                  setAuthTab("signup");
                }}
                className="liquid-pill flex w-full items-center justify-center gap-2 rounded-2xl border-emerald-400/40 bg-emerald-500/20 py-3.5 text-sm font-semibold tracking-normal text-emerald-100 transition hover:bg-emerald-500/30 active:scale-[0.985]"
              >
                Start Starter 7-Day Trial
                <ArrowRight className="h-4 w-4" />
              </a>
            </article>
          </RevealBlock>

          {/* Pro Plan */}
          <RevealBlock delayMs={80}>
            <article className="luxury-vault luxury-vault-glow relative flex h-full flex-col justify-between rounded-[2.25rem] border-[#f3d59b]/45 p-7 sm:p-9 space-y-6 transition-all duration-300 hover:-translate-y-1">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f3d59b]">
                      Pro · Unlimited
                    </p>
                    <h3 className="mt-0.5 text-2xl font-semibold tracking-tight text-white">
                      Unlimited Tables
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#f3d59b]/50 bg-gradient-to-r from-[#d4af37]/30 to-amber-500/20 px-3 py-1 text-[11px] font-semibold tracking-normal text-[#f8e6bd]">
                    <Crown className="h-3 w-3 text-[#d4af37]" />
                    Recommended
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-4xl font-semibold tracking-tight text-[#fffdf7] sm:text-5xl">
                      {billingCycle === "monthly" ? "₹599" : "₹5,999"}
                    </span>
                    <span className="text-sm font-normal tracking-normal text-zinc-300">
                      {billingCycle === "monthly" ? "/ month" : "/ year (~2 months free)"}
                    </span>
                  </div>
                  <p className="text-xs font-medium tracking-normal text-[#f3d59b]">
                    + ₹1,500 one-time club setup
                  </p>
                </div>

                <p className="text-xs font-normal tracking-normal text-[#f3d59b]/85">
                  {billingCycle === "monthly"
                    ? "Or ₹5,999/yr billed annually (~2 months free)"
                    : "Standard monthly rate: ₹599/mo · Save ₹1,189/yr on annual"}
                </p>

                <ul className="space-y-2.5 pt-2 text-xs sm:text-sm font-normal tracking-normal text-zinc-100">
                  {[
                    "Unlimited tables across your entire snooker & pool club",
                    "Everything in Starter + Flexible peak hours & extra-player tariffs",
                    "Live TV Lounge Board & public club Leaderboard",
                    "Multi-shift Cash-in-Drawer handover & discrepancy protection",
                    "WhatsApp retention broadcasts to bring back regulars",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#f3d59b]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href="#register"
                onClick={() => {
                  setSelectedPlan("pro");
                  setAuthTab("signup");
                }}
                className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] py-3.5 text-sm font-semibold tracking-normal text-zinc-950 shadow-lg transition hover:brightness-105 active:scale-[0.985]"
              >
                Start Pro 7-Day Free Trial
                <ArrowRight className="h-4 w-4" />
              </a>
            </article>
          </RevealBlock>
        </div>

        {/* One-Time Setup & Onboarding Card */}
        <RevealBlock delayMs={60}>
          <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-4 rounded-3xl border-[#f3d59b]/25 p-5 sm:px-7">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#f3d59b]/35 bg-[#d4af37]/15 text-[#f3d59b]">
                <Wrench className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-base font-semibold tracking-tight text-white">
                    Club Setup &amp; Onboarding
                  </h3>
                  <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5 text-xs font-semibold tracking-tight text-amber-200">
                    ₹1,500 one-time
                  </span>
                </div>
                <p className="text-xs font-normal tracking-normal text-zinc-300">
                  Full club configuration: custom slug, all table rates &amp; peak-hour rules, locked UPI QR setup, printable table QR standees &amp; staff walkthrough.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {supportWaHref ? (
                <a
                  href={supportWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold tracking-normal text-emerald-100 transition hover:bg-emerald-500/30"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                  Chat on WhatsApp to Book Demo
                </a>
              ) : (
                <a
                  href="#register"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#f3d59b]/40 bg-[#d4af37]/15 px-4 py-2.5 text-xs font-semibold tracking-normal text-[#f8e6bd] transition hover:bg-[#d4af37]/25"
                >
                  Start 7-Day Free Trial →
                </a>
              )}
            </div>
          </div>
        </RevealBlock>

        {/* Compact FAQ Accordion */}
        <RevealBlock delayMs={80} className="pt-2">
          <div className="liquid-glass rounded-[2rem] p-5 sm:p-7 space-y-4">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                Quick Answers
              </p>
              <h3 className="text-xl font-semibold tracking-tight text-white">
                Common Questions from Club Owners
              </h3>
            </div>
            <div className="divide-y divide-white/10">
              {FAQS.map((faq, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={faq.q} className="py-3 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-3 py-1 text-left text-xs sm:text-sm font-medium tracking-normal text-white transition hover:text-[#f8e6bd]"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                          open ? "rotate-180 text-[#f3d59b]" : ""
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="mt-2 pr-6 text-xs leading-relaxed tracking-normal text-zinc-300 animate-fade-up">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </RevealBlock>
      </section>

      {/* Animated 3-Step Journey + Luxury Registration Vault */}
      <section id="register" className="relative scroll-mt-10 space-y-14 sm:space-y-20 pt-4">
        {/* Ambient floating orbs behind the registration section */}
        <div
          className="pointer-events-none absolute -left-16 top-16 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl animate-orb-slow"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-12 bottom-10 h-64 w-64 rounded-full bg-[#d4af37]/15 blur-3xl animate-orb-reverse"
          aria-hidden="true"
        />

        {/* Animated 3-Step Bar */}
        <RevealBlock className="liquid-glass relative overflow-hidden rounded-[2.25rem] p-7 sm:p-11 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300">
                Quick Setup
              </p>
              <h2 className="font-luxury text-3xl font-semibold text-white sm:text-4xl">
                Go Live in 3 Effortless Steps
              </h2>
            </div>
            <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#f8e6bd]">
              <Sparkles className="h-3.5 w-3.5 text-[#d4af37]" />
              No Card Required · 7-Day Free Trial
            </span>
          </div>

          <div className="space-y-6">
            {/* Clean full-width animated progress beam above cards (no text overlap) */}
            <div
              className="h-[2px] w-full overflow-hidden rounded-full bg-white/10"
              aria-hidden="true"
            >
              <div className="step-beam h-full w-full bg-gradient-to-r from-emerald-400 via-[#f3d59b] to-amber-400" />
            </div>

            <div className="relative grid gap-6 sm:grid-cols-3 text-sm">
              {[
                {
                  step: "01",
                  title: "Register Your Club",
                  desc: "Set your club name, UPI ID, owner password, and 4-digit PINs right below in 60 seconds.",
                  tone: "border-emerald-400/40 bg-emerald-500/20 text-emerald-200",
                },
                {
                  step: "02",
                  title: "Print Table QR Codes",
                  desc: "Open your club QR standees page, print one card per table, and place them beside each baize.",
                  tone: "border-[#f3d59b]/45 bg-[#d4af37]/20 text-[#f8e6bd]",
                },
                {
                  step: "03",
                  title: "Monitor Live Revenue",
                  desc: "Sign in anytime from your phone to track live timers, shift handovers, and Cash vs. UPI.",
                  tone: "border-sky-400/40 bg-sky-500/20 text-sky-200",
                },
              ].map((item, idx) => (
                <RevealBlock key={item.step} delayMs={idx * 65}>
                  <div className="liquid-glass-subtle group h-full rounded-2xl p-6 space-y-3.5 transition-all duration-300 hover:-translate-y-1 hover:border-[#f3d59b]/35">
                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-full border font-mono text-xs font-bold shadow-inner transition-transform duration-300 group-hover:scale-110 ${item.tone}`}
                      >
                        {item.step}
                      </span>
                      <h3 className="text-base font-bold text-white">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed text-zinc-300">
                      {item.desc}
                    </p>
                  </div>
                </RevealBlock>
              ))}
            </div>
          </div>
        </RevealBlock>

        {/* Interactive Luxury Registration & Login Vault */}
        <RevealBlock delayMs={40}>
          <div className="luxury-vault luxury-vault-glow relative overflow-hidden rounded-[2.5rem] px-5 py-9 sm:p-14">
            <div className="mx-auto w-full max-w-2xl space-y-8">
              {/* Centered Luxury Header & Live Slug Preview */}
              <div className="space-y-4 text-center">
                <div className="inline-flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#f3d59b]/30 bg-[#d4af37]/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f8e6bd]">
                    <Crown className="h-3.5 w-3.5 text-[#d4af37]" />
                    Club Onboarding Vault
                  </span>
                  <span className="font-pricing rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-medium tracking-normal text-emerald-200">
                    {selectedPlan === "starter" ? "Starter" : "Pro"} ·{" "}
                    {billingCycle === "annual"
                      ? selectedPlan === "starter"
                        ? "₹3,999/yr"
                        : "₹5,999/yr"
                      : selectedPlan === "starter"
                      ? "₹399/mo"
                      : "₹599/mo"}{" "}
                    + ₹1,500 one-time setup
                  </span>
                </div>

                <h2 className="font-luxury text-3xl font-semibold leading-tight text-[#fffdf7] sm:text-4xl">
                  Launch or Access Your Snooker Club
                </h2>

                <p className="mx-auto max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                  Create your club space instantly below—or switch tabs to log
                  into your Owner Vault or Counter Staff console.
                </p>

                {/* Live Animated Slug Preview Card */}
                <div className="liquid-glass-subtle mx-auto max-w-xl rounded-2xl border-[#f3d59b]/20 px-5 py-4 text-center space-y-1.5 transition-all duration-300">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                    Your Dedicated Club URL Preview
                  </p>
                  <p className="break-all font-mono text-xs sm:text-sm text-emerald-300">
                    framely-plum.vercel.app/c/
                    <span className="font-bold text-white">
                      {slugPreview(clubName)}
                    </span>
                    /owner
                  </p>
                </div>
              </div>

              {/* Centered Interactive Form Card */}
              <div className="w-full min-w-0">
                <div className="liquid-glass w-full min-w-0 rounded-[2rem] p-5 sm:p-8 space-y-6">
                  {/* Smooth Pill Tabs */}
                  <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-black/35 p-1 text-[11px] font-semibold sm:text-xs">
                    <button
                      type="button"
                      onClick={() => setAuthTab("signup")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all duration-200 ${
                        authTab === "signup"
                          ? "bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-zinc-950 shadow-md"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      <Crown className="h-3.5 w-3.5" />
                      Sign Up
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab("owner-login")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all duration-200 ${
                        authTab === "owner-login"
                          ? "bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950 shadow-md"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Owner Login
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab("staff-login")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all duration-200 ${
                        authTab === "staff-login"
                          ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-emerald-950 shadow-md"
                          : "text-zinc-300 hover:text-white"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Staff PIN
                    </button>
                  </div>

                  {authTab === "signup" &&
                    (signupResult ? (
                      <div className="space-y-4 py-2 animate-fade-up">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                              Club Activated
                            </p>
                            <h3 className="font-luxury text-xl font-semibold text-white">
                              {signupResult.club.name}
                            </h3>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-300">
                          Your 7-day trial is live. Open your dedicated club
                          links below:
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2 text-xs">
                          {[
                            {
                              label: "Owner Vault",
                              href: signupResult.routes.owner,
                            },
                            {
                              label: "Staff Console",
                              href: signupResult.routes.staff,
                            },
                            {
                              label: "Player Lobby",
                              href: signupResult.routes.lobby,
                            },
                            {
                              label: "TV Display",
                              href: signupResult.routes.tv,
                            },
                          ].map((r) => (
                            <Link
                              key={r.href}
                              href={r.href}
                              className="liquid-glass-subtle flex items-center justify-between rounded-xl px-3.5 py-2.5 font-semibold text-white transition hover:border-emerald-400/50"
                            >
                              <span>{r.label}</span>
                              <span className="text-emerald-300">→</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSignupSubmit}
                        className="space-y-4 text-xs animate-fade-up"
                      >
                        {(!allowPublicSignup || requiresInviteCode) && (
                          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 space-y-1.5">
                            <div className="flex items-center gap-1.5 font-semibold text-amber-200">
                              <Lock className="h-3.5 w-3.5" />
                              {allowPublicSignup
                                ? "Invite Code Required"
                                : "Invite-Only Registration"}
                            </div>
                            <input
                              type="text"
                              required
                              value={inviteCode}
                              onChange={(e) => setInviteCode(e.target.value)}
                              placeholder="Enter Framely invite code"
                              className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-amber-400/60"
                            />
                          </div>
                        )}

                        <div className="grid gap-3.5 sm:grid-cols-2">
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">Club Name</span>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={80}
                              value={clubName}
                              onChange={(e) => setClubName(e.target.value)}
                              placeholder="Royal Cue Lounge"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#f3d59b]/60"
                            />
                          </label>
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">Club UPI ID</span>
                            <input
                              type="text"
                              required
                              value={upiId}
                              onChange={(e) => setUpiId(e.target.value)}
                              placeholder="yourclub@okaxis"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-[#f3d59b]/60"
                            />
                          </label>
                        </div>

                        <div className="grid gap-3.5 sm:grid-cols-2">
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">Owner Name</span>
                            <input
                              type="text"
                              required
                              minLength={2}
                              maxLength={60}
                              value={ownerName}
                              onChange={(e) => setOwnerName(e.target.value)}
                              placeholder="Rahul Sharma"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#f3d59b]/60"
                            />
                          </label>
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">
                              Owner Email or Mobile
                            </span>
                            <input
                              type="text"
                              required
                              value={ownerContact}
                              onChange={(e) => setOwnerContact(e.target.value)}
                              placeholder="owner@club.com / 9876543210"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#f3d59b]/60"
                            />
                          </label>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-3">
                          <label className="block min-w-0 space-y-1 sm:col-span-1">
                            <span className="text-zinc-300">
                              Login Password
                            </span>
                            <input
                              type="password"
                              required
                              minLength={6}
                              maxLength={100}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Min 6 chars"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3 py-2.5 text-sm text-white outline-none transition focus:border-[#f3d59b]/60"
                            />
                          </label>
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">
                              Staff PIN (4d)
                            </span>
                            <input
                              type="password"
                              inputMode="numeric"
                              pattern="\d{4}"
                              maxLength={4}
                              required
                              value={workerPin}
                              onChange={(e) =>
                                setWorkerPin(
                                  e.target.value.replace(/\D/g, "").slice(0, 4)
                                )
                              }
                              placeholder="2728"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3 py-2.5 text-center font-mono text-sm tracking-[0.25em] text-white outline-none"
                            />
                          </label>
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">
                              Owner PIN (4d)
                            </span>
                            <input
                              type="password"
                              inputMode="numeric"
                              pattern="\d{4}"
                              maxLength={4}
                              required
                              value={ownerPin}
                              onChange={(e) =>
                                setOwnerPin(
                                  e.target.value.replace(/\D/g, "").slice(0, 4)
                                )
                              }
                              placeholder="9090"
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3 py-2.5 text-center font-mono text-sm tracking-[0.25em] text-white outline-none"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">
                              Initial Tables
                            </span>
                            <input
                              type="number"
                              min="1"
                              max="20"
                              required
                              value={tableCount}
                              onChange={(e) => setTableCount(e.target.value)}
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3 py-2 text-sm text-white outline-none"
                            />
                          </label>
                          <label className="block min-w-0 space-y-1">
                            <span className="text-zinc-300">
                              Hourly Rate (₹)
                            </span>
                            <input
                              type="number"
                              min="1"
                              required
                              value={hourlyRate}
                              onChange={(e) => setHourlyRate(e.target.value)}
                              className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3 py-2 text-sm text-white outline-none"
                            />
                          </label>
                        </div>

                        {signupError && (
                          <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                            {signupError}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={signupBusy}
                          className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] py-3.5 text-sm font-bold text-zinc-950 shadow-lg transition hover:brightness-105 active:scale-[0.985] disabled:opacity-50"
                        >
                          {signupBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ArrowRight className="h-4 w-4" />
                          )}
                          Launch My Club & Start 7-Day Trial
                        </button>
                      </form>
                    ))}

                  {authTab === "owner-login" && (
                    <form
                      onSubmit={handleOwnerLoginSubmit}
                      className="space-y-3.5 text-xs animate-fade-up"
                    >
                      <label className="block space-y-1">
                        <span className="text-zinc-300">
                          Registered Email, Mobile, or Club Slug
                        </span>
                        <input
                          type="text"
                          required
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="owner@club.com or 9876543210"
                          className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-zinc-300">Owner Password</span>
                        <input
                          type="password"
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                        />
                      </label>
                      {loginError && (
                        <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                          {loginError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={loginBusy}
                        className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/50 bg-gradient-to-r from-[#d4af37] to-[#c99b2e] py-3.5 text-sm font-bold text-zinc-950 disabled:opacity-50"
                      >
                        {loginBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-4 w-4" />
                        )}
                        Sign In to Owner Vault
                      </button>
                    </form>
                  )}

                  {authTab === "staff-login" && (
                    <form
                      onSubmit={handleStaffLoginSubmit}
                      className="space-y-3.5 text-xs animate-fade-up"
                    >
                      <label className="block space-y-1">
                        <span className="text-zinc-300">Club Name or Code</span>
                        <input
                          type="text"
                          required
                          value={staffClubSlug}
                          onChange={(e) => {
                            setStaffClubSlug(e.target.value);
                            setStaffLocked(false);
                            setStaffError("");
                          }}
                          placeholder="Enter club name (e.g. The Snookey Cafe)"
                          className="liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                        />
                      </label>
                      {staffClubSlug.trim().length > 0 && (
                        <div className="space-y-3 animate-fade-up">
                          {staffLocked && (
                            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
                              Staff PIN locked after 10 wrong attempts. Enter the{" "}
                              <strong className="text-white">4-digit Owner PIN</strong>{" "}
                              below to reopen the Staff Vault.
                            </div>
                          )}
                          <label className="block space-y-1">
                            <span className="text-zinc-300">
                              {staffLocked
                                ? "4-Digit Owner PIN (Unlock Override)"
                                : "4-Digit Staff PIN (max 10 attempts)"}
                            </span>
                            <input
                              type="password"
                              inputMode="numeric"
                              pattern="\d{4}"
                              maxLength={4}
                              required
                              value={staffPin}
                              onChange={(e) =>
                                setStaffPin(
                                  e.target.value.replace(/\D/g, "").slice(0, 4)
                                )
                              }
                              placeholder="••••"
                              className={`liquid-glass-subtle w-full min-w-0 box-border rounded-xl px-4 py-3 text-center font-mono text-xl tracking-[0.5em] text-white outline-none ${
                                staffLocked
                                  ? "border-amber-400/50 focus:border-amber-400"
                                  : "focus:border-emerald-400/60"
                              }`}
                            />
                          </label>
                        </div>
                      )}
                      {staffError && (
                        <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                          {staffError}
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={staffBusy || !staffClubSlug.trim()}
                        className={`glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border py-3.5 text-sm font-bold disabled:opacity-50 ${
                          staffLocked
                            ? "border-amber-300/50 bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950"
                            : "border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 text-emerald-950"
                        }`}
                      >
                        {staffBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <KeyRound className="h-4 w-4" />
                        )}
                        {staffLocked
                          ? "Unlock Staff Vault with Owner PIN"
                          : "Open Staff Console"}
                      </button>
                    </form>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-zinc-400">
                  <Link href="/signup" className="text-[#f3d59b] hover:underline">
                    Open full-page Sign Up →
                  </Link>
                  <Link href="/login" className="text-emerald-300 hover:underline">
                    Open full-page Login →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </RevealBlock>
      </section>
    </>
  );
}
