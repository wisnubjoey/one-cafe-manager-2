"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2Icon,
  ExternalLinkIcon,
  LayersIcon,
  RefreshCwIcon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Floor3DCanvas,
  type Floor3DTableItem,
} from "@/modules/floor-plan/components/floor-3d-canvas";
import { FloorHtmlIframe } from "@/modules/floor-plan-2/components/floor-html-iframe";
import { syncPosFloorPlan } from "./actions";
import type { PosFloorPlanPayload } from "./floor-plan-utils";

function formatRupiah(value: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
}

function formatWitaTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Makassar",
    }).format(date) + " WITA"
  );
}

function statusBadgeLabel(status: string) {
  switch (status.trim().toUpperCase()) {
    case "OPEN":
      return "Open";
    case "WAITING_VERIFICATION":
      return "Menunggu Verifikasi";
    case "PAID":
      return "Lunas";
    default:
      return status;
  }
}

export function PosFloorPlanSection({
  initialData,
  error,
}: {
  initialData: PosFloorPlanPayload;
  error?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [syncedOverride, setSyncedOverride] =
    useState<PosFloorPlanPayload | null>(null);
  const [pickedDesignId, setPickedDesignId] = useState<number | null>(null);
  const [selectedTableNumber, setSelectedTableNumber] = useState<number | null>(
    null
  );
  const [syncNotice, setSyncNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Use manual sync payload only while it is newer than server props so 5s router.refresh() stays live.
  const data =
    syncedOverride && syncedOverride.fetchedAt >= initialData.fetchedAt
      ? syncedOverride
      : initialData;

  const activeDesign = data.activeDesign;
  const effectiveDesignId =
    pickedDesignId ?? activeDesign?.id ?? data.availableDesigns[0]?.id ?? null;

  const pickedDesignSummary =
    data.availableDesigns.find((d) => d.id === effectiveDesignId) ?? null;
  const willSwitchDesign = Boolean(
    pickedDesignSummary && pickedDesignSummary.id !== activeDesign?.id
  );

  const selectedTable =
    data.tableStates.find((t) => t.tableNumber === selectedTableNumber) ?? null;

  const fallbackCanvasTables = useMemo<Floor3DTableItem[]>(
    () =>
      data.tableStates.map((t) => ({
        key: String(t.tableNumber),
        tableNumber: t.tableNumber,
        code: t.code,
        label: t.label,
        zone: t.zone,
        shape: t.shape,
        seats: t.seats,
        x: t.x,
        z: t.z,
        rotationDeg: t.rotationDeg,
        status: t.status,
        orderCount: t.todayOrderCount,
      })),
    [data.tableStates]
  );

  function handleSyncFloorPlan() {
    const targetId =
      effectiveDesignId && effectiveDesignId !== activeDesign?.id
        ? effectiveDesignId
        : undefined;

    setSyncNotice(null);
    startTransition(async () => {
      const res = await syncPosFloorPlan(targetId);
      if (!res.success || !res.data) {
        setSyncNotice({
          type: "error",
          text: res.error ?? "Gagal menyamakan floor plan dengan Floor Plan 2.",
        });
        return;
      }

      setSyncedOverride(res.data);
      setPickedDesignId(null);

      if (
        selectedTableNumber !== null &&
        !res.data.tableStates.some((t) => t.tableNumber === selectedTableNumber)
      ) {
        setSelectedTableNumber(null);
      }

      if (res.data.activeDesign) {
        setSyncNotice({
          type: "success",
          text: `Disamakan dengan ${res.data.activeDesign.name} (v${res.data.activeDesign.version}) • ${formatWitaTime(res.data.fetchedAt)}`,
        });
      } else {
        setSyncNotice({
          type: "error",
          text: "Belum ada desain aktif di Floor Plan 2. Buat & aktifkan versi terlebih dahulu.",
        });
      }

      router.refresh();
    });
  }

  const inspectorDrawer = selectedTable ? (
    <aside
      data-ui-overlay="true"
      className="absolute top-14 right-3 bottom-14 z-30 flex w-80 max-w-[calc(100%-1.5rem)] flex-col justify-between overflow-hidden rounded-2xl border border-neutral-200 bg-white/95 p-4 shadow-xl backdrop-blur-md"
    >
      <div className="flex-1 space-y-3.5 overflow-y-auto pr-1 [scrollbar-color:#D1D5DB_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[5px]">
        <div className="flex items-start justify-between border-b border-neutral-200 pb-3">
          <div>
            <span className="text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
              {selectedTable.zone}
            </span>
            <h3 className="mt-0.5 text-lg font-bold text-neutral-900">
              {selectedTable.label} ({selectedTable.code})
            </h3>
            <p className="text-xs text-neutral-500">
              Kapasitas {selectedTable.seats} Kursi &bull; Bentuk{" "}
              {selectedTable.shape}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTableNumber(null)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 text-neutral-500 hover:bg-neutral-100"
            aria-label="Tutup panel meja"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#14532D]/20 bg-[#14532D]/5 px-3 py-2.5">
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-[#14532D] uppercase">
              Snapshot Meja
            </p>
            <p className="mt-0.5 font-mono text-xs font-bold text-[#111111]">
              {selectedTable.snapshotLabel}
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-md px-2 py-1 text-[10px] font-bold uppercase",
              selectedTable.status === "occupied"
                ? "bg-[#111111] text-white"
                : "border border-[#14532D]/30 bg-white text-[#14532D]"
            )}
          >
            {selectedTable.status === "occupied" ? "Terisi" : "Tersedia"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2">
            <p className="text-[10px] text-neutral-500">Tamu Aktif</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-neutral-900">
              {selectedTable.activeGuestCount}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2">
            <p className="text-[10px] text-neutral-500">Order Hari Ini</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-neutral-900">
              {selectedTable.todayOrderCount}x
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2">
            <p className="text-[10px] text-neutral-500">Omzet Hari Ini</p>
            <p className="mt-0.5 truncate font-mono text-xs font-bold text-neutral-900">
              {formatRupiah(selectedTable.todayRevenue)}
            </p>
          </div>
        </div>

        {/* Active Orders */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-800">
              Pesanan Aktif Hari Ini
            </span>
            <span className="font-mono text-[11px] text-neutral-500">
              {selectedTable.activeOrders.length} order
            </span>
          </div>

          {selectedTable.activeOrders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-neutral-200 py-5 text-center">
              <p className="text-xs text-neutral-500">
                Meja sedang tersedia (tidak ada order aktif)
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedTable.activeOrders.map((order) => (
                <div
                  key={order.orderId}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 p-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-neutral-200/80 pb-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#111111]">
                        #{order.orderNumber}
                      </span>
                      <span className="ml-2 font-mono text-[10px] text-gray-500">
                        {formatWitaTime(order.orderedAt)}
                      </span>
                    </div>
                    <span className="rounded bg-[#111111] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {statusBadgeLabel(order.status)}
                    </span>
                  </div>

                  {order.items.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="truncate text-neutral-700">
                            {item.quantity}x {item.title}
                          </span>
                          <span className="shrink-0 font-mono font-semibold text-neutral-900">
                            {item.price > 0
                              ? formatRupiah(item.price * item.quantity)
                              : "-"}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-[11px] text-gray-400">
                      Tanpa rincian item
                    </p>
                  )}

                  <div className="mt-2 flex items-center justify-between border-t border-neutral-200/80 pt-1.5 text-[11px]">
                    <span className="text-neutral-500">
                      {order.guestCount} tamu
                    </span>
                    <span className="font-mono font-bold text-[#111111]">
                      {formatRupiah(order.grandTotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Paid orders today */}
        {selectedTable.completedOrders.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-700">
                Riwayat Lunas Hari Ini
              </span>
              <span className="font-mono text-[11px] text-[#14532D]">
                {selectedTable.completedOrders.length}x
              </span>
            </div>
            <div className="space-y-1.5">
              {selectedTable.completedOrders.map((order) => (
                <div
                  key={order.orderId}
                  className="flex items-center justify-between rounded-lg border border-neutral-200/70 bg-white px-2.5 py-1.5 text-[11px]"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#111111]">
                      #{order.orderNumber}
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-gray-500">
                      {formatWitaTime(order.orderedAt)}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-[#14532D]">
                    {formatRupiah(order.grandTotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedTable.activeOrders.length > 0 && (
        <div className="mt-3 border-t border-neutral-200 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">
              Total Tagihan Aktif
            </span>
            <span className="font-mono text-base font-bold text-[#111111]">
              {formatRupiah(selectedTable.activeBillTotal)}
            </span>
          </div>
        </div>
      )}
    </aside>
  ) : undefined;

  return (
    <section
      aria-label="Floor Plan 3D POS"
      className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-colors duration-150 hover:border-[#111111]"
    >
      {/* Card Header & Sync Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#14532D]" />
            <h2 className="text-sm font-bold tracking-tight text-[#111111]">
              FLOOR PLAN 3D
            </h2>
            {activeDesign ? (
              <>
                <span className="rounded-md border border-[#14532D]/25 bg-[#14532D]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#14532D]">
                  v{activeDesign.version} &bull; {activeDesign.name}
                </span>
                <span className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-0.5 text-[10px] font-semibold text-gray-600 uppercase">
                  {activeDesign.renderMode === "html-v2"
                    ? "HTML 3D"
                    : "Basic 3D"}
                </span>
              </>
            ) : (
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                Belum Ada Desain Aktif
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
            <span>Klik meja pada scene 3D untuk melihat order real hari ini</span>
            {activeDesign && (
              <>
                <span className="hidden text-gray-300 sm:inline">&bull;</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                  <span className="h-2 w-2 rounded-full bg-[#14532D]" />
                  Tersedia: <strong>{data.counts.available}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                  <span className="h-2 w-2 rounded-full bg-[#111111]" />
                  Terisi: <strong>{data.counts.occupied}</strong>
                </span>
                <span className="font-mono text-[11px] text-gray-500">
                  Order Hari Ini: {data.counts.todayOrders}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.availableDesigns.length > 1 && (
            <select
              aria-label="Pilih versi Floor Plan"
              value={effectiveDesignId ?? ""}
              onChange={(e) => setPickedDesignId(Number(e.target.value))}
              className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              {data.availableDesigns.map((d) => (
                <option key={d.id} value={d.id}>
                  v{d.version} — {d.name} ({d.tableCount} meja)
                  {d.isActive ? " [Aktif]" : ""}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={isPending}
            onClick={handleSyncFloorPlan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0F3D22] disabled:opacity-50"
          >
            <RefreshCwIcon
              className={cn("h-3.5 w-3.5", isPending && "animate-spin")}
            />
            {willSwitchDesign && pickedDesignSummary
              ? `Samakan ke v${pickedDesignSummary.version}`
              : "Samakan Floor Plan"}
          </button>

          <Link
            href="/Dashboard/Floor-Plan-2"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111111] transition hover:border-[#111111] hover:bg-[#FAFAFA]"
          >
            <LayersIcon className="h-3.5 w-3.5" />
            Floor Plan 2
            <ExternalLinkIcon className="h-3 w-3 text-gray-400" />
          </Link>
        </div>
      </div>

      {/* Sync / Error Notice */}
      {(syncNotice || error) && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 border-b px-5 py-2.5 text-xs font-medium",
            syncNotice?.type === "error" || error
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-[#14532D]/20 bg-[#14532D]/5 text-[#14532D]"
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            {syncNotice?.type === "success" && (
              <CheckCircle2Icon className="h-3.5 w-3.5 shrink-0" />
            )}
            {syncNotice?.text ?? error}
          </span>
          {syncNotice && (
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="rounded p-0.5 hover:bg-black/5"
              aria-label="Tutup notifikasi sinkronisasi"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* 3D Viewport */}
      {activeDesign ? (
        <div className="p-4">
          {activeDesign.sceneHtml ? (
            <FloorHtmlIframe
              html={activeDesign.sceneHtml}
              selectedTableNumber={selectedTableNumber}
              onSelectTable={setSelectedTableNumber}
              orderCountByTableNumber={data.orderCountByTableNumber}
              title={`${activeDesign.name} (v${activeDesign.version})`}
              heightClassName="h-[600px]"
              showCodeActions={false}
              overlayRight={inspectorDrawer}
            />
          ) : (
            <Floor3DCanvas
              roomWidth={activeDesign.roomWidth}
              roomDepth={activeDesign.roomDepth}
              tables={fallbackCanvasTables}
              selectedKey={
                selectedTableNumber ? String(selectedTableNumber) : null
              }
              onSelectTable={(key) =>
                setSelectedTableNumber(key ? Number(key) : null)
              }
              title={`FLOOR DESIGN v${activeDesign.version} — ${activeDesign.name}`}
              subtitle={`${activeDesign.tables.length} Meja • Klik meja untuk lihat order real hari ini`}
              heightClassName="h-[600px]"
              overlayRight={inspectorDrawer}
            />
          )}

          {/* Quick Table Selector Chips */}
          {data.tableStates.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {data.tableStates.map((t) => {
                  const isSelected = selectedTableNumber === t.tableNumber;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setSelectedTableNumber(isSelected ? null : t.tableNumber)
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition",
                        isSelected
                          ? "border-[#14532D] bg-[#14532D] text-white"
                          : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111111] hover:border-gray-400"
                      )}
                    >
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          isSelected
                            ? "bg-white"
                            : t.status === "occupied"
                              ? "bg-[#111111]"
                              : "bg-[#14532D]"
                        )}
                      />
                      <span>{t.code}</span>
                      <span className="opacity-75">&bull; {t.seats}p</span>
                      {t.todayOrderCount > 0 && (
                        <span
                          className={cn(
                            "rounded px-1 text-[10px]",
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-[#111111]/10 text-[#111111]"
                          )}
                        >
                          {t.todayOrderCount}x
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {data.unmatchedTodayOrders > 0 && (
                <span className="font-mono text-[11px] text-gray-500">
                  {data.unmatchedTodayOrders} order hari ini berada di versi
                  lain / belum terhubung ke meja aktif
                </span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFECE6] text-[#14532D]">
            <SparklesIcon className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-sm font-bold text-[#111111]">
            Belum Ada Floor Plan 3D yang Aktif
          </h3>
          <p className="mt-1.5 max-w-md text-xs text-gray-500">
            Buat dan aktifkan desain 3D terlebih dahulu di menu Floor Plan 2,
            lalu klik <strong>Samakan Floor Plan</strong> agar tampilan meja di
            POS sinkron.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={isPending}
              onClick={handleSyncFloorPlan}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F3D22] disabled:opacity-50"
            >
              <RefreshCwIcon
                className={cn("h-3.5 w-3.5", isPending && "animate-spin")}
              />
              Samakan Floor Plan
            </button>
            <Link
              href="/Dashboard/Floor-Plan-2"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#111111] transition hover:border-[#111111]"
            >
              Buka Floor Plan 2
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
