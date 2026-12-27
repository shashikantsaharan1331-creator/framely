import Link from "next/link";
import { ArrowLeft, Crown } from "lucide-react";
import { ProductDemoReel } from "@/components/product-demo-reel";

export default function DemoPage() {
  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-x-clip px-5 py-8 text-white sm:px-8 sm:py-12">
      <div className="mx-auto max-w-6xl space-y-6 animate-fade-up">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Framely Home
          </Link>
          <Link
            href="/#register"
            className="glass-shimmer inline-flex items-center gap-1.5 rounded-full border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] to-[#e5c158] px-4 py-2 text-xs font-bold text-zinc-950 shadow transition hover:brightness-105"
          >
            <Crown className="h-3.5 w-3.5" />
            Start 7-Day Free Trial
          </Link>
        </div>

        <ProductDemoReel />
      </div>
    </main>
  );
}
