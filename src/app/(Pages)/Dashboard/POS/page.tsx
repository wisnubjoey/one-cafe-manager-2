import type { CSSProperties } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { cn } from "@/lib/utils";
import { PosConnectionBadge } from "./pos-connection-badge";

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

const transactions = [
  {
    id: "#TRX-048",
    time: "12:28",
    method: "QRIS",
    total: "Rp 81.000",
    badgeClassName:
      "border border-[#14532D]/25 bg-[#14532D]/10 text-[#14532D]",
  },
  {
    id: "#TRX-047",
    time: "12:21",
    method: "Tunai",
    total: "Rp 60.000",
    badgeClassName: "bg-[#111111] text-white",
  },
  {
    id: "#TRX-046",
    time: "12:14",
    method: "QRIS",
    total: "Rp 56.000",
    badgeClassName:
      "border border-[#14532D]/25 bg-[#14532D]/10 text-[#14532D]",
  },
  {
    id: "#TRX-045",
    time: "12:05",
    method: "Debit",
    total: "Rp 114.000",
    badgeClassName:
      "border border-[#E5E7EB] bg-[#FAFAFA] text-[#111111]",
  },
  {
    id: "#TRX-044",
    time: "11:53",
    method: "Tunai",
    total: "Rp 53.000",
    badgeClassName: "bg-[#111111] text-white",
  },
  {
    id: "#TRX-043",
    time: "11:42",
    method: "QRIS",
    total: "Rp 84.000",
    badgeClassName:
      "border border-[#14532D]/25 bg-[#14532D]/10 text-[#14532D]",
  },
] as const;

const receiptItems = [
  {
    name: "Es Kopi Susu Gula Aren",
    quantity: "2 x Rp 28.000",
    total: "Rp 56.000",
  },
  {
    name: "Butter Croissant",
    quantity: "1 x Rp 25.000",
    total: "Rp 25.000",
  },
] as const;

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
          <div className={cn(cardCrisp, "flex flex-col justify-between p-6")}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-gray-500 uppercase">
                Total Omzet
              </span>
              <span className="h-2 w-2 rounded-full bg-[#14532D]" />
            </div>
            <div className="mt-4 mb-2">
              <p className="font-mono text-3xl font-bold tracking-tight text-[#111111] sm:text-4xl">
                Rp 2.485.000
              </p>
            </div>
            <p className="text-xs text-gray-500">
              Akumulasi penjualan aktif pada terminal ini
            </p>
          </div>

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

        {/* Latest transactions */}
        <section
          aria-label="Transaksi Terbaru"
          className={cn(cardCrisp, "overflow-hidden")}
        >
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-[#111111]">
                Transaksi Terbaru
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Klik baris transaksi untuk melihat rincian struk
              </p>
            </div>
            <span className="font-mono text-xs text-gray-500">6 Terakhir</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] font-bold tracking-wider text-gray-500 uppercase">
                  <th className="px-6 py-3">No. Struk</th>
                  <th className="px-6 py-3">Waktu</th>
                  <th className="px-6 py-3">Metode</th>
                  <th className="px-6 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-xs">
                {transactions.map((transaction) => (
                  <tr
                    key={transaction.id}
                    className="cursor-pointer transition hover:bg-[#FAFAFA]"
                  >
                    <td className="px-6 py-3.5 font-mono font-semibold whitespace-nowrap text-[#111111]">
                      {transaction.id}
                    </td>
                    <td className="px-6 py-3.5 font-mono whitespace-nowrap text-gray-500">
                      {transaction.time}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md px-2.5 py-0.5 font-mono text-[11px] font-semibold",
                          transaction.badgeClassName
                        )}
                      >
                        {transaction.method}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-bold whitespace-nowrap text-[#111111]">
                      {transaction.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Receipt detail modal (static, hidden until wired up) */}
      <div
        id="receiptModal"
        className="fixed inset-0 z-50 hidden bg-black/40 p-4 backdrop-blur-[1px]"
      >
        <div className="flex h-full items-center justify-center">
          <div className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#111111] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#111111] px-5 py-3.5 text-white">
              <span className="font-mono text-xs font-bold tracking-wider uppercase">
                Detail Struk
              </span>
              <button
                type="button"
                className="cursor-pointer p-1 text-gray-300 hover:text-white"
                aria-label="Tutup"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="border-b border-dashed border-[#111111] pb-3 text-center">
                <p className="text-sm font-extrabold text-[#111111]">
                  KOPI KALA &mdash; TERMINAL 01
                </p>
                <p className="mt-1 font-mono text-xs font-bold text-[#14532D]">
                  #TRX-048
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-gray-500">
                  12:28 WITA
                </p>
              </div>

              <div className="space-y-2.5 border-b border-dashed border-[#111111] pb-3 text-xs">
                {receiptItems.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-[#111111]">{item.name}</p>
                      <p className="font-mono text-[11px] text-gray-500">
                        {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#111111]">
                      {item.total}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 font-mono text-xs">
                <div className="flex justify-between text-gray-500">
                  <span>Metode Bayar</span>
                  <span className="font-sans font-semibold text-[#111111]">
                    QRIS
                  </span>
                </div>
                <div className="flex justify-between pt-1 text-sm font-bold text-[#111111]">
                  <span>TOTAL</span>
                  <span>Rp 81.000</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3">
              <button
                type="button"
                className="w-full cursor-pointer rounded-lg bg-[#111111] py-2 text-xs font-semibold text-white transition hover:bg-[#14532D]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
