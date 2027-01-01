"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type { OrderHistoryDTO } from "./actions";

function formatTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Makassar",
  }).format(date);
}

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Makassar",
  }).format(date) + " WITA";
}

function statusLabel(status: string) {
  switch (status) {
    case "PAID":
      return "Lunas";
    case "OPEN":
      return "Open";
    case "WAITING_VERIFICATION":
      return "Menunggu Verifikasi";
    case "CANCELLED":
      return "Dibatalkan";
    default:
      return status;
  }
}

function statusBadgeClass(status: string) {
  switch (status) {
    case "PAID":
      return "border border-[#14532D]/25 bg-[#14532D]/10 text-[#14532D]";
    case "OPEN":
      return "bg-[#111111] text-white";
    case "WAITING_VERIFICATION":
      return "border border-amber-300 bg-amber-50 text-amber-800";
    case "CANCELLED":
      return "border border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C]";
    default:
      return "border border-[#E5E7EB] bg-[#FAFAFA] text-[#111111]";
  }
}

function formatRupiah(value: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
}

const POLL_INTERVAL_MS = 5_000;

export function OrderHistoryTable({
  orders,
  error,
  live = true,
  page,
  pageSize,
  total,
  basePath = "/Dashboard/Order-History",
}: {
  orders: OrderHistoryDTO[];
  error?: string;
  live?: boolean;
  page?: number;
  pageSize?: number;
  total?: number;
  basePath?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<OrderHistoryDTO | null>(null);

  useEffect(() => {
    if (!live) return;
    const intervalId = setInterval(() => {
      router.refresh();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [router, live]);

  const hasPagination = total !== undefined && pageSize !== undefined;
  const currentPage = page ?? 1;
  const totalPages = hasPagination ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const rangeStart =
    hasPagination && total > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const rangeEnd = hasPagination ? Math.min(currentPage * pageSize, total) : 0;

  function pageHref(target: number) {
    return target <= 1 ? basePath : `${basePath}?page=${target}`;
  }

  return (
    <>
      <section
        aria-label="Order History Terbaru"
        className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-colors duration-150 hover:border-[#111111]"
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#111111]">
              Order History Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Klik baris order untuk melihat rincian item
            </p>
          </div>
          <span className="font-mono text-xs text-gray-500">
            {total ?? orders.length} Data
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] font-bold tracking-wider text-gray-500 uppercase">
                <th className="px-6 py-3">No. Order</th>
                <th className="px-6 py-3">Waktu</th>
                <th className="px-6 py-3">Meja</th>
                <th className="px-6 py-3">Grand Total</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-xs">
              {orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-10 text-center font-mono text-sm text-gray-400"
                  >
                    no data
                    {error ? (
                      <div className="mt-2 font-sans text-xs text-[#B91C1C]">
                        {error}
                      </div>
                    ) : null}
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.orderId}
                    className="cursor-pointer transition hover:bg-[#FAFAFA]"
                    onClick={() => setSelected(order)}
                  >
                    <td className="px-6 py-3.5 font-mono font-semibold whitespace-nowrap text-[#111111]">
                      #{order.orderNumber}
                    </td>
                    <td className="px-6 py-3.5 font-mono whitespace-nowrap text-gray-500">
                      {formatTime(order.orderedAt)}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap text-[#111111]">
                      <div>{order.tableName}</div>
                      {order.tableLabelSnapshot ? (
                        <div className="mt-0.5 font-mono text-[10px] text-gray-500">
                          {order.tableLabelSnapshot}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-6 py-3.5 font-mono whitespace-nowrap text-[#111111]">
                      {formatRupiah(order.grandTotal)}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md px-2.5 py-0.5 font-mono text-[11px] font-semibold",
                          statusBadgeClass(order.status)
                        )}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {hasPagination ? (
          <div className="flex flex-col gap-3 border-t border-[#E5E7EB] px-6 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-gray-500">
              Menampilkan {rangeStart}–{rangeEnd} dari {total} order
            </span>
            <div className="flex items-center gap-2">
              {currentPage > 1 ? (
                <Link
                  href={pageHref(currentPage - 1)}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 font-semibold text-[#111111] transition hover:border-[#111111] hover:bg-[#FAFAFA]"
                >
                  ← Sebelumnya
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="cursor-not-allowed rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 font-semibold text-gray-300"
                >
                  ← Sebelumnya
                </span>
              )}
              <span className="font-mono text-gray-500">
                Halaman {currentPage} dari {totalPages}
              </span>
              {currentPage < totalPages ? (
                <Link
                  href={pageHref(currentPage + 1)}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 font-semibold text-[#111111] transition hover:border-[#111111] hover:bg-[#FAFAFA]"
                >
                  Berikutnya →
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="cursor-not-allowed rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 font-semibold text-gray-300"
                >
                  Berikutnya →
                </span>
              )}
            </div>
          </div>
        ) : null}
      </section>

      {selected ? (
        <div
          className="fixed inset-0 z-50 bg-black/40 p-4 backdrop-blur-[1px]"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Detail Order"
        >
          <div className="flex h-full items-center justify-center">
            <div
              className="w-full max-w-sm overflow-hidden rounded-xl border-2 border-[#111111] bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between bg-[#111111] px-5 py-3.5 text-white">
                <span className="font-mono text-xs font-bold tracking-wider uppercase">
                  Detail Order
                </span>
                <button
                  type="button"
                  className="cursor-pointer p-1 text-gray-300 hover:text-white"
                  aria-label="Tutup"
                  onClick={() => setSelected(null)}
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
                    {selected.tableName}
                  </p>
                  {selected.tableLabelSnapshot ? (
                    <p className="mt-0.5 font-mono text-[11px] font-medium text-gray-600">
                      {selected.tableLabelSnapshot}
                    </p>
                  ) : null}
                  <p className="mt-1 font-mono text-xs font-bold text-[#14532D]">
                    #{selected.orderNumber}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-gray-500">
                    {formatDateTime(selected.orderedAt)}
                  </p>
                </div>

                <div className="space-y-1.5 font-mono text-xs text-gray-500">
                  <div className="flex justify-between gap-3">
                    <span>Status</span>
                    <span className="font-sans font-semibold text-[#111111]">
                      {statusLabel(selected.status)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Tamu</span>
                    <span className="font-semibold text-[#111111]">
                      {selected.guestCount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Shift</span>
                    <span className="max-w-[180px] truncate text-right font-sans font-semibold text-[#111111]">
                      {selected.shiftName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span>Grand Total</span>
                    <span className="font-semibold text-[#111111]">
                      {formatRupiah(selected.grandTotal)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-dashed border-[#111111] pt-3 text-xs">
                  {selected.items.length === 0 ? (
                    <p className="font-mono text-gray-400">no data</p>
                  ) : (
                    selected.items.map((item) => {
                      const lineTotal = item.price * item.quantity;
                      const hasPrice = item.price > 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111111]">
                              {item.title}
                            </p>
                            <p className="font-mono text-[11px] text-gray-500">
                              {hasPrice ? formatRupiah(item.price) : "-"} x {item.quantity}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono font-semibold text-[#111111]">
                            {hasPrice ? formatRupiah(lineTotal) : "-"}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="space-y-1.5 border-t border-dashed border-[#111111] pt-3 font-mono text-xs text-gray-500">
                  <div className="flex justify-between gap-3">
                    <span>Subtotal Item</span>
                    <span className="font-semibold text-[#111111]">
                      {formatRupiah(
                        selected.items.reduce(
                          (sum, item) => sum + item.price * item.quantity,
                          0,
                        ),
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-sans font-bold text-[#111111]">
                      Grand Total
                    </span>
                    <span className="font-bold text-[#111111]">
                      {formatRupiah(selected.grandTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-[#E5E7EB] bg-[#FAFAFA] px-5 py-3">
                <button
                  type="button"
                  className="w-full cursor-pointer rounded-lg bg-[#111111] py-2 text-xs font-semibold text-white transition hover:bg-[#14532D]"
                  onClick={() => setSelected(null)}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
