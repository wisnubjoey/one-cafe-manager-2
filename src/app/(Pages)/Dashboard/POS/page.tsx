import { Suspense, type CSSProperties } from "react";
import { connection } from "next/server";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";
import { PosConnectionBadge } from "./pos-connection-badge";
import { OrderHistoryTable } from "./order-history-table";
import { PosFloorPlanSection } from "./pos-floor-plan-section";
import {
  getOrderHistory,
  getPosFloorPlanData,
  getTodayOmzet,
} from "./actions";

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

const posTheme = {
  "--font-sans": "var(--font-pos-sans)",
  "--font-mono": "var(--font-pos-mono)",
} as CSSProperties;

const cardCrisp =
  "rounded-xl border border-[#E5E7EB] bg-white transition-colors duration-150 hover:border-[#111111]";

function formatRupiah(value: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
}

const paymentMethods = [
  {
    label: "QRIS",
    amount: "Rp 1.350.000",
    width: "54.3%",
    barClassName: "bg-[#14532D]",
  },
  {
    label: "Tunai",
    amount: "Rp 835.000",
    width: "33.6%",
    barClassName: "bg-[#111111]",
  },
  {
    label: "Debit / Transfer",
    amount: "Rp 300.000",
    width: "12.1%",
    barClassName: "bg-gray-400",
  },
] as const;

const topMenus = [
  {
    rank: 1,
    name: "Es Kopi Susu Gula Aren",
    quantity: "24x",
    total: "Rp 672.000",
    isTop: true,
  },
  {
    rank: 2,
    name: "Butter Croissant",
    quantity: "18x",
    total: "Rp 450.000",
    isTop: false,
  },
  {
    rank: 3,
    name: "Hot Cappuccino",
    quantity: "15x",
    total: "Rp 420.000",
    isTop: false,
  },
  {
    rank: 4,
    name: "Iced Matcha Latte",
    quantity: "12x",
    total: "Rp 384.000",
    isTop: false,
  },
] as const;

function OrderHistorySkeleton() {
  return (
    <section
      aria-label="Memuat Order History"
      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
    >
      <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
        <div>
          <div className="h-4 w-40 animate-pulse rounded bg-gray-200" />
          <div className="mt-2 h-3 w-56 animate-pulse rounded bg-gray-100" />
        </div>
        <div className="h-3 w-14 animate-pulse rounded bg-gray-100" />
      </div>
      <div className="space-y-3 px-6 py-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />
        ))}
      </div>
    </section>
  );
}

function OmzetCardSkeleton() {
  return (
    <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
          Total Omzet
        </span>
        <span className="h-2 w-2 rounded-full bg-[#14532D]" />
      </div>
      <div className="mt-4 mb-2">
        <div className="h-10 w-44 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="h-3 w-56 animate-pulse rounded bg-gray-100" />
    </div>
  );
}

async function TotalOmzetCard() {
  await connection();
  const omzet = await getTodayOmzet();

  return (
    <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
          Total Omzet
        </span>
        <span className="h-2 w-2 rounded-full bg-[#14532D]" />
      </div>
      <div className="mt-4 mb-2">
        <p className="font-mono text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
          {formatRupiah(omzet.total)}
        </p>
      </div>
      <p className="text-xs text-gray-500">
        {omzet.success
          ? "Akumulasi penjualan aktif pada terminal ini"
          : omzet.error ?? "Gagal mengambil total omzet"}
      </p>
    </div>
  );
}

function FloorPlanSkeleton() {
  return (
    <section
      aria-label="Memuat Floor Plan 3D"
      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
        <div className="space-y-2">
          <div className="h-4 w-48 animate-pulse rounded bg-gray-200" />
          <div className="h-3 w-72 animate-pulse rounded bg-gray-100" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-40 animate-pulse rounded-xl bg-gray-200" />
          <div className="h-9 w-28 animate-pulse rounded-xl bg-gray-100" />
        </div>
      </div>
      <div className="p-4">
        <div className="h-[600px] animate-pulse rounded-xl bg-[#EFECE6]" />
      </div>
    </section>
  );
}

async function PosFloorPlanSectionLoader() {
  await connection();
  const floorPlan = await getPosFloorPlanData();
  return (
    <PosFloorPlanSection
      initialData={floorPlan.data}
      error={floorPlan.success ? undefined : floorPlan.error}
    />
  );
}

async function OrderHistorySection() {
  await connection();
  const orderHistory = await getOrderHistory(10, { todayOnly: true });
  return (
    <OrderHistoryTable
      orders={orderHistory.data}
      error={orderHistory.success ? undefined : orderHistory.error}
    />
  );
}

export default function DashboardPOSPage() {
  return (
    <div
      className={cn(
        "-m-4 flex flex-1 flex-col bg-[#FAFAFA] font-sans text-[#111111] md:-m-6",
        jakarta.variable,
        jetbrainsMono.variable
      )}
      style={posTheme}
    >
      {/* Top header bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-sm font-extrabold tracking-tight text-white">
              PM
            </div>
            <div>
              <h1 className="text-lg leading-tight font-extrabold tracking-tight text-[#111111]">
                POS Monitor
              </h1>
              <p className="text-xs font-medium text-gray-500">
                Kasir Utama &bull; Terminal 01
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PosConnectionBadge />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {/* Primary KPI cards */}
        <section
          aria-label="Ringkasan Utama"
          className="grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          <Suspense fallback={<OmzetCardSkeleton />}>
            <TotalOmzetCard />
          </Suspense>

          <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
                Estimasi Tunai di Laci
              </span>
              <span className="rounded border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] font-medium text-gray-600">
                CASH DRAWER
              </span>
            </div>
            <div className="mt-4 mb-2">
              <p className="font-mono text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
                Rp 1.135.000
              </p>
            </div>
            <p className="font-mono text-xs text-gray-500">
              Modal Rp 300.000 + Tunai Rp 835.000
            </p>
          </div>
        </section>

        {/* Operational breakdown */}
        <section
          aria-label="Rincian Operasional"
          className="grid grid-cols-1 gap-5 md:grid-cols-2"
        >
          <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#111111]">
                Metode Pembayaran
              </h2>
              <span className="font-mono text-xs text-gray-400">
                Rp 2.485.000
              </span>
            </div>

            <div className="space-y-4">
              {paymentMethods.map((method) => (
                <div key={method.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#111111]">
                      {method.label}
                    </span>
                    <span className="font-mono font-semibold text-[#111111]">
                      {method.amount}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#E5E7EB] bg-[#FAFAFA]">
                    <div
                      className={cn("h-full rounded-full", method.barClassName)}
                      style={{ width: method.width }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#111111]">
                Menu Terlaris
              </h2>
              <span className="font-mono text-xs text-gray-400">TOP 4</span>
            </div>

            <div className="divide-y divide-[#E5E7EB]">
              {topMenus.map((menu) => (
                <div
                  key={menu.rank}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold",
                        menu.isTop
                          ? "bg-[#14532D] text-white"
                          : "border border-[#E5E7EB] bg-[#FAFAFA] text-[#111111]"
                      )}
                    >
                      {menu.rank}
                    </span>
                    <span className="truncate font-semibold text-[#111111]">
                      {menu.name}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 font-mono">
                    <span className="text-gray-500">{menu.quantity}</span>
                    <span className="font-semibold text-[#111111]">
                      {menu.total}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Suspense fallback={<FloorPlanSkeleton />}>
          <PosFloorPlanSectionLoader />
        </Suspense>

        <Suspense fallback={<OrderHistorySkeleton />}>
          <OrderHistorySection />
        </Suspense>
      </main>
    </div>
  );
}
