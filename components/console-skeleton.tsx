"use client";

export function ConsoleSkeleton({ variant = "staff" }: { variant?: "owner" | "staff" }) {
  const accentBorder =
    variant === "owner" ? "border-[#f3d59b]/25" : "border-emerald-400/20";

  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-hidden px-4 pt-6 pb-20 text-white sm:px-8 sm:py-10">
      <div className="relative mx-auto max-w-6xl space-y-6 animate-pulse">
        {/* Header skeleton */}
        <div className={`liquid-glass rounded-3xl p-5 sm:p-6 ${accentBorder}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-white/10" />
              <div className="space-y-2">
                <div className="h-3 w-36 rounded-full bg-white/15" />
                <div className="h-6 w-52 rounded-xl bg-white/10" />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-9 w-24 rounded-xl bg-white/10" />
              <div className="h-9 w-24 rounded-xl bg-white/10" />
            </div>
          </div>
        </div>

        {/* 4 KPI cards skeleton */}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 sm:gap-5">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="liquid-glass rounded-2xl p-5 space-y-3">
              <div className="h-3 w-20 rounded-full bg-white/10" />
              <div className="h-7 w-24 rounded-xl bg-white/15" />
              <div className="h-2.5 w-16 rounded-full bg-white/5" />
            </div>
          ))}
        </div>

        {/* Content cards skeleton */}
        <div className="grid gap-5 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div key={idx} className={`liquid-glass rounded-[2rem] p-7 space-y-4 ${accentBorder}`}>
              <div className="h-4 w-32 rounded-full bg-white/10" />
              <div className="h-8 w-44 rounded-xl bg-white/15" />
              <div className="h-3 w-full rounded-full bg-white/5" />
              <div className="h-3 w-3/4 rounded-full bg-white/5" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
