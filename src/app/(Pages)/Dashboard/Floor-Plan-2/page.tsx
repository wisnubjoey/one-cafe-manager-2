import { Suspense, type CSSProperties } from "react";
import { connection } from "next/server";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";
import { getFloorAnalyticsData } from "@/modules/floor-plan/actions";
import { listFloorPlan2Designs } from "@/modules/floor-plan-2/actions";
import { FloorPlan2Studio } from "./floor-plan-2-studio";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-pos-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-pos-mono",
  display: "swap",
});

const floorTheme = {
  "--font-sans": "var(--font-pos-sans)",
  "--font-mono": "var(--font-pos-mono)",
} as CSSProperties;

function FloorPlan2Skeleton() {
  return (
    <div className="-m-4 flex flex-1 flex-col bg-[#FAFAFA] md:-m-6">
      <div className="border-b border-[#E5E7EB] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="h-9 w-64 animate-pulse rounded-lg bg-gray-200" />
          <div className="h-9 w-80 animate-pulse rounded-xl bg-gray-100" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl space-y-5 px-6 py-6">
        <div className="h-14 animate-pulse rounded-xl bg-white" />
        <div className="h-[560px] animate-pulse rounded-xl bg-gray-200/70" />
      </div>
    </div>
  );
}

async function FloorPlan2StudioLoader() {
  await connection();
  const [designsRes, analyticsRes] = await Promise.all([
    listFloorPlan2Designs(),
    getFloorAnalyticsData(),
  ]);

  const initialError = !designsRes.success
    ? designsRes.error
    : !analyticsRes.success
      ? analyticsRes.error
      : undefined;

  return (
    <FloorPlan2Studio
      initialDesigns={designsRes.data}
      initialNextVersion={designsRes.nextVersion}
      initialAnalytics={analyticsRes.data}
      initialError={initialError}
    />
  );
}

export default function DashboardFloorPlan2Page() {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col font-sans",
        jakarta.variable,
        jetbrainsMono.variable
      )}
      style={floorTheme}
    >
      <Suspense fallback={<FloorPlan2Skeleton />}>
        <FloorPlan2StudioLoader />
      </Suspense>
    </div>
  );
}
