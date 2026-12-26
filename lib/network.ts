import os from "os";
import { NextRequest } from "next/server";

export function getLanOrigin(req: NextRequest): string | null {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  const nets = os.networkInterfaces();
  const candidates: string[] = [];

  for (const [iface, list] of Object.entries(nets)) {
    for (const net of list ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        if (iface === "en0" || iface === "en1") {
          candidates.unshift(net.address);
        } else {
          candidates.push(net.address);
        }
      }
    }
  }

  const ip = candidates[0];
  if (!ip) return null;

  const port = req.nextUrl.port || "3000";
  return `http://${ip}${port === "80" ? "" : `:${port}`}`;
}
