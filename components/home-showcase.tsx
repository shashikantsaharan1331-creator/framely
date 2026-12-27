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
import { AadantBlueprintShowcase } from "@/components/aadant-blueprint-showcase";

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

const FEATURES = [
  {
    icon: QrCode,
    title: "Table QR Timers",
    desc: "Scan & start frame. Zero app install.",
    accent: "text-violet-300 border-violet-400/25 bg-violet-500/15",
  },
  {
    icon: IndianRupee,
    title: "Loser Pays & Split",
    desc: "Exact ₹ UPI QR + loser or split tags.",
    accent: "text-[#f7dec0] border-[#f0c48d]/30 bg-[#eab377]/15",
  },
  {
    icon: ShieldCheck,
    title: "Anti-Skim Vault",
    desc: "Live Cash vs UPI & cancel audit logs.",
    accent: "text-amber-300 border-amber-400/25 bg-amber-500/15",
  },
  {
    icon: Timer,
    title: "1-Tap Rematch",
    desc: "Next frame starts with same players.",
    accent: "text-rose-300 border-rose-400/25 bg-rose-500/15",
  },
  {
    icon: ClipboardCheck,
    title: "Shift Handover",
    desc: "Cash drawer check in one tap.",
    accent: "text-teal-300 border-teal-400/25 bg-teal-500/15",
  },
  {
    icon: Tv,
    title: "TV Wall & Ranks",
    desc: "Live floor screen + player leaderboard.",
    accent: "text-fuchsia-300 border-fuchsia-400/25 bg-fuchsia-500/15",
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
      { threshold: 0.01, rootMargin: "0px 0px 100px 0px" }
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
      {/* Interactive Blueprint Board & Loser Pays Preview */}
      <RevealBlock>
        <AadantBlueprintShowcase />
      </RevealBlock>

      {/* Compact 2-Column Mobile Bento Highlights */}
      <section className="space-y-3.5 sm:space-y-6">
        <RevealBlock className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300">
              Key Highlights
            </p>
            <h2 className="font-luxury text-xl font-semibold text-white sm:text-3xl">
              Built for Modern Clubs
            </h2>
          </div>
          <Link
            href="/t"
            className="liquid-pill inline-flex items-center gap-1.5 rounded-full border-[#f0c48d]/25 px-3 py-1.5 text-[11px] font-semibold text-[#f0c48d] transition hover:bg-white/10 sm:text-xs"
          >
            <Split className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            Table View →
          </Link>
        </RevealBlock>

        <RevealBlock className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article
                key={f.title}
                className="liquid-glass group flex h-full flex-col justify-between rounded-2xl p-3.5 space-y-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#f3d59b]/35 sm:rounded-[1.75rem] sm:p-6 sm:space-y-3"
              >
                <div className="space-y-2">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border sm:h-10 sm:w-10 ${f.accent}`}
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                  <h3 className="text-xs font-bold leading-snug tracking-tight text-white sm:text-base">
                    {f.title}
                  </h3>
                </div>
                <p className="text-[11px] leading-snug text-zinc-300/90 sm:text-xs">
                  {f.desc}
                </p>
              </article>
            );
          })}
        </RevealBlock>
      </section>

      {/* Compact Side-by-Side Pricing Cards */}
      <section id="pricing" className="font-pricing scroll-mt-6 space-y-3.5 sm:space-y-6">
        <RevealBlock className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
              Pricing
            </p>
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-3xl">
              7-Day Trial · Simple Plans
            </h2>
          </div>

          <div className="liquid-pill inline-flex items-center rounded-xl p-1 text-[11px] font-medium sm:text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-lg px-2.5 py-1.5 transition sm:px-4 ${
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
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition sm:px-4 ${
                billingCycle === "annual"
                  ? "bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-zinc-950 font-semibold"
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
        </RevealBlock>

        <RevealBlock className="grid grid-cols-2 gap-2.5 sm:gap-6">
          {/* Starter Plan */}
          <article className="liquid-glass flex h-full min-w-0 flex-col justify-between rounded-2xl border-violet-400/25 p-3.5 space-y-3 transition-all duration-300 hover:border-violet-400/45 sm:rounded-[2rem] sm:p-7 sm:space-y-5">
            <div className="space-y-2 sm:space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-violet-300 sm:text-xs">
                  Starter
                </p>
                <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[9px] font-medium text-violet-200 sm:text-[11px]">
                  ≤4 Tables
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline gap-1">
                  <span className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                    {billingCycle === "monthly" ? "₹399" : "₹3,999"}
                  </span>
                  <span className="text-[11px] text-zinc-400 sm:text-sm">
                    {billingCycle === "monthly" ? "/mo" : "/yr"}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] font-medium text-violet-300/95 sm:text-xs">
                  + ₹1,500 setup
                </p>
              </div>

              <ul className="space-y-1.5 pt-1 text-[11px] text-zinc-200 sm:space-y-2 sm:text-xs">
                {[
                  "Up to 4 QR tables",
                  "Loser Pays + Split UPI",
                  "Owner Vault & WhatsApp",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-violet-400 sm:h-3.5 sm:w-3.5" />
                    <span className="leading-tight">{item}</span>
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
              className="liquid-pill flex w-full items-center justify-center gap-1 rounded-xl border-violet-400/40 bg-violet-500/20 py-2 text-[11px] font-semibold text-violet-100 transition hover:bg-violet-500/30 sm:rounded-2xl sm:py-3 sm:text-xs"
            >
              Start Starter
              <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </a>
          </article>

          {/* Pro Plan */}
          <article className="luxury-vault luxury-vault-glow relative flex h-full min-w-0 flex-col justify-between rounded-2xl border-[#f3d59b]/45 p-3.5 space-y-3 transition-all duration-300 sm:rounded-[2rem] sm:p-7 sm:space-y-5">
            <div className="space-y-2 sm:space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#f3d59b] sm:text-xs">
                  Pro
                </p>
                <span className="inline-flex items-center gap-0.5 rounded-full border border-[#f3d59b]/50 bg-[#d4af37]/25 px-2 py-0.5 text-[9px] font-semibold text-[#f8e6bd] sm:text-[11px]">
                  <Crown className="h-2.5 w-2.5 text-[#d4af37] sm:h-3 sm:w-3" />
                  Unlimited
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline gap-1">
                  <span className="text-2xl font-semibold tracking-tight text-[#fffdf7] sm:text-4xl">
                    {billingCycle === "monthly" ? "₹599" : "₹5,999"}
                  </span>
                  <span className="text-[11px] text-zinc-300 sm:text-sm">
                    {billingCycle === "monthly" ? "/mo" : "/yr"}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] font-medium text-[#f3d59b] sm:text-xs">
                  + ₹1,500 setup
                </p>
              </div>

              <ul className="space-y-1.5 pt-1 text-[11px] text-zinc-100 sm:space-y-2 sm:text-xs">
                {[
                  "Unlimited tables + TV Wall",
                  "Peak pricing & Shift cash",
                  "WhatsApp broadcasts",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#f3d59b] sm:h-3.5 sm:w-3.5" />
                    <span className="leading-tight">{item}</span>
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
              className="glass-shimmer flex w-full items-center justify-center gap-1 rounded-xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] py-2 text-[11px] font-semibold text-zinc-950 shadow-md transition hover:brightness-105 sm:rounded-2xl sm:py-3 sm:text-xs"
            >
              Start Pro
              <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </a>
          </article>
        </RevealBlock>

        {/* Compact Onboarding Setup Bar + FAQ */}
        <RevealBlock className="space-y-3">
          <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-[#f3d59b]/25 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#f3d59b]/35 bg-[#d4af37]/15 text-[#f3d59b]">
                <Wrench className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  Club Onboarding ·{" "}
                  <span className="text-amber-200">₹1,500 once</span>
                </p>
                <p className="truncate text-[11px] text-zinc-400">
                  Table rates, locked UPI QR &amp; staff setup
                </p>
              </div>
            </div>

            {supportWaHref ? (
              <a
                href={supportWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                Book Setup
              </a>
            ) : (
              <a
                href="#register"
                className="inline-flex items-center gap-1 rounded-xl border border-[#f3d59b]/40 bg-[#d4af37]/15 px-3 py-1.5 text-[11px] font-semibold text-[#f8e6bd]"
              >
                Free Trial →
              </a>
            )}
          </div>

          {/* Smooth CSS Height FAQ Accordion */}
          <div className="liquid-glass rounded-2xl px-4 py-3 space-y-1 sm:rounded-3xl sm:p-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300 pb-1">
              Quick FAQ
            </p>
            <div className="divide-y divide-white/10">
              {FAQS.map((faq, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={faq.q} className="py-2 first:pt-0.5 last:pb-0.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-white transition hover:text-[#f0c48d]"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform duration-300 ${
                          open ? "rotate-180 text-[#f0c48d]" : ""
                        }`}
                      />
                    </button>
                    <div
                      className="accordion-content"
                      data-open={open ? "true" : "false"}
                    >
                      <div className="accordion-inner">
                        <p className="mt-1.5 pr-4 text-[11px] leading-relaxed text-zinc-300">
                          {faq.a}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </RevealBlock>
      </section>

      {/* Compact 3-Step Strip + Luxury Registration Vault */}
      <section id="register" className="relative scroll-mt-6 space-y-5 sm:space-y-10">
        {/* Compact 3-Step Bar */}
        <RevealBlock className="liquid-glass relative overflow-hidden rounded-2xl p-4 space-y-3 sm:rounded-[2rem] sm:p-7 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-luxury text-lg font-semibold text-white sm:text-2xl">
              Go Live in 3 Steps
            </h2>
            <span className="brass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-[#f8e6bd] sm:px-3 sm:py-1 sm:text-xs">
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

          <div className="grid grid-cols-3 gap-2 sm:gap-4">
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
                className="liquid-glass-subtle rounded-xl p-2.5 text-center space-y-1 sm:rounded-2xl sm:p-4 sm:text-left"
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[10px] font-bold sm:h-8 sm:w-8 sm:text-xs ${item.tone}`}
                >
                  {item.step}
                </span>
                <p className="text-xs font-bold text-white sm:text-sm">
                  {item.title}
                </p>
                <p className="text-[10px] leading-tight text-zinc-400 sm:text-xs">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </RevealBlock>

        {/* Interactive Luxury Registration & Login Vault */}
        <RevealBlock>
          <div className="luxury-vault luxury-vault-glow relative overflow-hidden rounded-[1.75rem] px-4 py-6 sm:rounded-[2.5rem] sm:p-10">
            <div className="mx-auto w-full max-w-2xl space-y-5">
              {/* Compact Header & Live Slug Preview */}
              <div className="space-y-2.5 text-center">
                <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f3d59b]/30 bg-[#d4af37]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f8e6bd]">
                    <Crown className="h-3 w-3 text-[#d4af37]" />
                    Club Vault
                  </span>
                  <span className="font-pricing rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-[10px] font-medium text-violet-200">
                    {selectedPlan === "starter" ? "Starter" : "Pro"} ·{" "}
                    {billingCycle === "annual"
                      ? selectedPlan === "starter"
                        ? "₹3,999/yr"
                        : "₹5,999/yr"
                      : selectedPlan === "starter"
                      ? "₹399/mo"
                      : "₹599/mo"}{" "}
                    + ₹1,500 setup
                  </span>
                </div>

                <h2 className="font-luxury text-2xl font-semibold leading-tight text-[#fffdf7] sm:text-3xl">
                  Launch or Sign In
                </h2>

                {/* Live Compact Slug Preview */}
                <div className="liquid-glass-subtle mx-auto max-w-xl rounded-xl border-[#f0c48d]/25 px-3 py-2 text-center">
                  <p className="truncate font-mono text-[10px] text-[#f0c48d] sm:text-xs">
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
