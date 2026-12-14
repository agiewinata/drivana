import * as React from "react"
import { cn } from "@/lib/utils"

const STATUS_TONE = {
  Active: "ok", Verified: "ok", Released: "ok", Resolved: "ok",
  Pending: "warn", Held: "warn",
  Approved: "info", Confirmed: "info",
  Declined: "err", Rejected: "err", Failed: "err", Open: "err",
  Completed: "neutral", Cancelled: "neutral", Unavailable: "neutral", Unverified: "neutral", Closed: "neutral",
};

export function StatusPill({ status, className }) {
  const tone = STATUS_TONE[status] || "neutral";
  return (
    <span className={cn("pill", `pill-${tone}`, className)}>
      {status}
    </span>
  );
}

