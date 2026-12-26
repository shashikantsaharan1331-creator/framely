"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { PlayerLobbyView } from "@/components/player-lobby-view";
import { StaffConsoleView } from "@/components/staff-console";
import { OwnerConsoleView } from "@/components/owner-console";
import { TvLobbyView } from "@/components/tv-lobby-view";
import { LeaderboardView } from "@/components/leaderboard-view";
import { PrintableQrView } from "@/components/printable-qr-view";

type Kind = "t" | "staff" | "owner" | "tv" | "leaderboard" | "qr";

function ClubRouteInner({ kind }: { kind: Kind }) {
  const { clubSlug } = useParams<{ clubSlug: string }>();
  const clubKey = decodeURIComponent(clubSlug);

  if (kind === "t") return <PlayerLobbyView clubKey={clubKey} />;
  if (kind === "staff") return <StaffConsoleView clubKey={clubKey} />;
  if (kind === "owner") return <OwnerConsoleView clubKey={clubKey} />;
  if (kind === "tv") return <TvLobbyView clubKey={clubKey} />;
  if (kind === "leaderboard") return <LeaderboardView clubKey={clubKey} />;
  return <PrintableQrView clubKey={clubKey} />;
}

export function ClubRouteView({ kind }: { kind: Kind }) {
  return (
    <Suspense
      fallback={
        <main className="snooker-baize-bg flex min-h-screen items-center justify-center text-sm text-zinc-300">
          Loading club view…
        </main>
      }
    >
      <ClubRouteInner kind={kind} />
    </Suspense>
  );
}
