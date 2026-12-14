import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";
import { OrderHistoryTable } from "../POS/order-history-table";
import { getOrderHistory, getOrderHistoryMeta } from "../POS/actions";

export const metadata: Metadata = {
  title: "Order History",
  description: "Riwayat order POS",
};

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

const PAGE_SIZE = 10;

function parsePage(value: string | string[] | undefined, totalPages: number) {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? "1", 10);
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(Math.max(1, parsed), totalPages);
}

function OrderHistorySkeleton() {
  return (
    <div className="space-y-6">
      <section
        aria-label="Memuat ringkasan order"
        className="grid grid-cols-1 gap-5 md:grid-cols-3"
      >
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className={cn(cardCrisp, "p-6")}>
            <div className="h-3 w-24 animate-pulse rounded bg-gray-200" />
            <div className="mt-4 h-8 w-20 animate-pulse rounded bg-gray-200" />
            <div className="mt-3 h-3 w-36 animate-pulse rounded bg-gray-100" />
          </div>
        ))}
      </section>

      <section
        aria-label="Memuat order history"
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
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />
          ))}
        </div>
      </section>
    </div>
  );
}

async function OrderHistoryContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const meta = await getOrderHistoryMeta();
  const totalPages = Math.max(1, Math.ceil(meta.totalOrders / PAGE_SIZE));
  const currentPage = parsePage(params.page, totalPages);
  const result = await getOrderHistory(PAGE_SIZE, {
    offset: (currentPage - 1) * PAGE_SIZE,
  });
  const orders = result.data;

  const totalOrders = meta.totalOrders;
  const totalItems = meta.totalItems;
  const paidOrders = meta.paidOrders;

  return (
    <div className="space-y-6">
      <section
        aria-label="Ringkasan Order"
        className="grid grid-cols-1 gap-5 md:grid-cols-3"
      >
        <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
              Total Order
            </span>
            <span className="h-2 w-2 rounded-full bg-[#111111]" />
          </div>
          <div className="mt-4 mb-2">
            <p className="font-mono text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
              {totalOrders}
            </p>
          </div>
          <p className="text-xs text-gray-500">
            Jumlah order yang tercatat
          </p>
        </div>

        <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
              Total Item
            </span>
            <span className="h-2 w-2 rounded-full bg-gray-400" />
          </div>
          <div className="mt-4 mb-2">
            <p className="font-mono text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
              {totalItems}
            </p>
          </div>
          <p className="text-xs text-gray-500">
            Akumulasi qty item dari seluruh order
          </p>
        </div>

        <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
              Order Lunas
            </span>
            <span className="h-2 w-2 rounded-full bg-[#14532D]" />
          </div>
          <div className="mt-4 mb-2">
            <p className="font-mono text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
              {paidOrders}
            </p>
          </div>
          <p className="text-xs text-gray-500">
            Order dengan status lunas (PAID)
          </p>
        </div>
      </section>

      <OrderHistoryTable
        orders={orders}
        error={result.success ? undefined : result.error}
        live={false}
        page={currentPage}
        pageSize={PAGE_SIZE}
        total={totalOrders}
      />
    </div>
  );
}

export default function DashboardOrderHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <div
      className={cn(
        "-m-4 flex flex-1 flex-col bg-[#FAFAFA] font-sans text-[#111111] md:-m-6",
        jakarta.variable,
        jetbrainsMono.variable
      )}
      style={posTheme}
    >
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-4 sm:px-6">
          <h1 className="text-lg leading-tight font-extrabold tracking-tight text-[#111111]">
            Order History
          </h1>
          <p className="text-xs font-medium text-gray-500">
            Riwayat order dari POS
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <Suspense fallback={<OrderHistorySkeleton />}>
          <OrderHistoryContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
