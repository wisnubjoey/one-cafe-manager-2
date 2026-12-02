"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type ConnectionStatus = "checking" | "online" | "offline";

type PosStatusResponse = {
  success?: boolean;
  shiftLogs?: Array<{ status?: string }>;
};

const POLL_INTERVAL_MS = 5_000;

export function PosConnectionBadge() {
  const [status, setStatus] = useState<ConnectionStatus>("checking");

  useEffect(() => {
    let active = true;

    async function checkStatus() {
      try {
        const response = await fetch("/api/pos/status?timeout=12", {
          cache: "no-store",
        });
        const data: PosStatusResponse = await response.json();
        const isOnline =
          response.ok &&
          data.success === true &&
          data.shiftLogs?.[0]?.status === "ONLINE";

        if (active) {
          setStatus(isOnline ? "online" : "offline");
        }
      } catch {
        if (active) {
          setStatus("offline");
        }
      }
    }

    checkStatus();
    const intervalId = setInterval(checkStatus, POLL_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, []);

  const isChecking = status === "checking";
  const isOnline = status === "online";

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs",
        isChecking && "border-[#E5E7EB] bg-[#FAFAFA] text-gray-500",
        isOnline && "border-[#14532D]/30 bg-[#14532D]/5 text-[#14532D]",
        status === "offline" &&
        "border-[#B91C1C]/30 bg-[#B91C1C]/5 text-[#B91C1C]"
      )}
    >
      <span className="relative flex h-2.5 w-2.5">
        {isOnline && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#14532D] opacity-75 [animation-duration:1.8s]" />
        )}
        <span
          className={cn(
            "relative inline-flex h-2.5 w-2.5 rounded-full",
            isChecking && "bg-gray-400",
            isOnline && "bg-[#14532D]",
            status === "offline" && "bg-[#B91C1C]"
          )}
        />
      </span>
      <span className="font-mono font-semibold">
        {isChecking ? "Memeriksa..." : isOnline ? "Online" : "Offline"}
      </span>
    </div>
  );
}
