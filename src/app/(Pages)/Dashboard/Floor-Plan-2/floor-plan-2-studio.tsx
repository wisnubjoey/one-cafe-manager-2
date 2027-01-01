"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  BarChart3Icon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  LayersIcon,
  Loader2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  SparklesIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  activateFloorDesign,
  generateSimulatedOrdersBatch,
  getFloorAnalyticsData,
  recordSimulatedOrder,
  resetSimulatedOrders,
  type FloorAnalyticsPayload,
} from "@/modules/floor-plan/actions";
import {
  Floor3DCanvas,
  type Floor3DTableItem,
} from "@/modules/floor-plan/components/floor-3d-canvas";
import {
  listFloorPlan2Designs,
  saveFloorPlan2Version,
  type FloorPlan2DesignDTO,
} from "@/modules/floor-plan-2/actions";
import { FloorHtmlIframe } from "@/modules/floor-plan-2/components/floor-html-iframe";
import { SAMPLE_HIGH_FIDELITY_PRESET } from "@/modules/floor-plan-2/sample-html";
import type {
  FloorPlan2Model,
  NormalizedFloorPlan2Draft,
} from "@/modules/floor-plan-2/schema";

type StudioTab = "create" | "versions" | "analytics";

type FloorPlan2StudioProps = {
  initialDesigns: FloorPlan2DesignDTO[];
  initialNextVersion: number;
  initialAnalytics: FloorAnalyticsPayload;
  initialError?: string;
};

function formatRupiah(value: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(value)}`;
}

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const cardCrisp =
  "rounded-xl border border-[#E5E7EB] bg-white transition-colors duration-150";

export function FloorPlan2Studio({
  initialDesigns,
  initialNextVersion,
  initialAnalytics,
  initialError,
}: FloorPlan2StudioProps) {
  const [designs, setDesigns] = useState<FloorPlan2DesignDTO[]>(initialDesigns);
  const [nextVersion, setNextVersion] = useState<number>(initialNextVersion);
  const [analytics, setAnalytics] =
    useState<FloorAnalyticsPayload>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<StudioTab>(
    initialDesigns.some((d) => Boolean(d.sceneHtml)) ? "versions" : "create"
  );

  const [banner, setBanner] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(
    initialError
      ? {
          type: "error",
          text: `${initialError} — Pastikan Anda sudah menjalankan "npm run db:push" agar kolom scene_html tersedia.`,
        }
      : null
  );

  // Tab 1 (AI Full-HTML Create) state
  const [sketchFile, setSketchFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [selectedModel, setSelectedModel] =
    useState<FloorPlan2Model>("gemini-3.8-flash");
  const [draft, setDraft] = useState<NormalizedFloorPlan2Draft | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftModelUsed, setDraftModelUsed] = useState<string | null>(null);
  const [draftSelectedTableNumber, setDraftSelectedTableNumber] = useState<
    number | null
  >(null);
  const [activateOnSave, setActivateOnSave] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  // Tab 2 (Versions & Simulation) state
  const [selectedDesignId, setSelectedDesignId] = useState<number | null>(() => {
    const active = initialDesigns.find((d) => d.isActive);
    const firstHtml = initialDesigns.find((d) => Boolean(d.sceneHtml));
    return active?.id ?? firstHtml?.id ?? initialDesigns[0]?.id ?? null;
  });
  const [selectedTableNumber, setSelectedTableNumber] = useState<number | null>(
    null
  );

  // Tab 3 (Analytics) state
  const [analyticsDesignId, setAnalyticsDesignId] = useState<number | null>(
    () => {
      const active = initialDesigns.find((d) => d.isActive);
      return active?.id ?? initialDesigns[0]?.id ?? null;
    }
  );

  const [isPending, startTransition] = useTransition();

  const sketchPreviewUrl = useMemo(
    () => (sketchFile ? URL.createObjectURL(sketchFile) : null),
    [sketchFile]
  );

  useEffect(() => {
    return () => {
      if (sketchPreviewUrl) {
        URL.revokeObjectURL(sketchPreviewUrl);
      }
    };
  }, [sketchPreviewUrl]);

  const activeDesign = useMemo(
    () => designs.find((d) => d.isActive) ?? null,
    [designs]
  );

  const selectedDesign = useMemo(
    () =>
      designs.find((d) => d.id === selectedDesignId) ?? designs[0] ?? null,
    [designs, selectedDesignId]
  );

  const selectedDesignAnalytics = useMemo(
    () =>
      analytics.versions.find(
        (v) => v.floorDesignId === selectedDesign?.id
      ) ?? null,
    [analytics.versions, selectedDesign?.id]
  );

  const analyticsTargetVersion = useMemo(
    () =>
      analytics.versions.find((v) => v.floorDesignId === analyticsDesignId) ??
      analytics.versions[0] ??
      null,
    [analytics.versions, analyticsDesignId]
  );

  const orderCountByTableNumber = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const row of selectedDesignAnalytics?.tableBreakdown ?? []) {
      if (typeof row.tableNumber === "number") {
        counts[row.tableNumber] = row.orderCount;
      }
    }
    return counts;
  }, [selectedDesignAnalytics]);

  const fallbackCanvasTables: Floor3DTableItem[] = useMemo(() => {
    if (!selectedDesign) return [];
    return selectedDesign.tables.map((t) => ({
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
      status:
        (orderCountByTableNumber[t.tableNumber] ?? 0) > 0
          ? "occupied"
          : "available",
      orderCount: orderCountByTableNumber[t.tableNumber] ?? 0,
    }));
  }, [selectedDesign, orderCountByTableNumber]);

  const selectedTable = useMemo(() => {
    if (!selectedDesign || !selectedTableNumber) return null;
    return (
      selectedDesign.tables.find(
        (t) => t.tableNumber === selectedTableNumber
      ) ?? null
    );
  }, [selectedDesign, selectedTableNumber]);

  const selectedTableStats = useMemo(() => {
    if (!selectedDesignAnalytics || !selectedTable) return null;
    return (
      selectedDesignAnalytics.tableBreakdown.find(
        (row) => row.floorTableId === selectedTable.id
      ) ?? null
    );
  }, [selectedDesignAnalytics, selectedTable]);

  async function refreshAllData(preferDesignId?: number) {
    const [designsRes, analyticsRes] = await Promise.all([
      listFloorPlan2Designs(),
      getFloorAnalyticsData(),
    ]);
    if (designsRes.success) {
      setDesigns(designsRes.data);
      setNextVersion(designsRes.nextVersion);
      if (preferDesignId) {
        setSelectedDesignId(preferDesignId);
        setAnalyticsDesignId(preferDesignId);
      } else if (designsRes.data.length > 0 && !selectedDesignId) {
        const firstActive = designsRes.data.find((d) => d.isActive);
        const fallbackId = firstActive?.id ?? designsRes.data[0].id;
        setSelectedDesignId(fallbackId);
        setAnalyticsDesignId(fallbackId);
      }
    }
    if (analyticsRes.success) {
      setAnalytics(analyticsRes.data);
    }
  }

  async function handleGenerateAi() {
    if (!sketchFile) {
      setBanner({
        type: "error",
        text: "Pilih gambar sketch denah terlebih dahulu, atau klik Coba Sample High-Fidelity.",
      });
      return;
    }

    setIsGenerating(true);
    setBanner(null);

    try {
      const formData = new FormData();
      formData.append("image", sketchFile);
      formData.append("model", selectedModel);
      if (notes.trim()) {
        formData.append("notes", notes.trim());
      }

      const res = await fetch("/api/floor-plan-2/generate", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        success: boolean;
        draft?: NormalizedFloorPlan2Draft;
        modelUsed?: string;
        message?: string;
      };

      if (!res.ok || !json.success || !json.draft) {
        setBanner({
          type: "error",
          text:
            json.message ??
            "Gagal generate HTML 3D high-fidelity dengan Gemini.",
        });
        return;
      }

      setDraft(json.draft);
      setDraftModelUsed(json.modelUsed ?? selectedModel);
      setDraftSelectedTableNumber(null);
      if (!draftName.trim()) {
        setDraftName(`Floor Design ${nextVersion}`);
      }
      setBanner({
        type: "success",
        text: `Berhasil generate scene 3D high-fidelity (${json.draft.tables.length} meja) menggunakan ${json.modelUsed ?? selectedModel}.`,
      });
    } catch (error: unknown) {
      setBanner({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat menghubungi API AI.",
      });
    } finally {
      setIsGenerating(false);
    }
  }

  function handleLoadSample() {
    setDraft(SAMPLE_HIGH_FIDELITY_PRESET.draft);
    setDraftModelUsed("Sample High-Fidelity (Lokal)");
    setDraftSelectedTableNumber(null);
    setDraftName(`Floor Design ${nextVersion}`);
    setBanner({
      type: "info",
      text: `${SAMPLE_HIGH_FIDELITY_PRESET.title} dimuat ke preview 3D. Klik meja di dalam canvas atau langsung simpan sebagai versi baru.`,
    });
  }

  function handleSaveDraft() {
    if (!draft) return;
    setBanner(null);

    startTransition(async () => {
      const res = await saveFloorPlan2Version({
        name: draftName.trim() || undefined,
        promptNotes: notes.trim() || undefined,
        modelUsed: draftModelUsed ?? undefined,
        activateImmediately: activateOnSave,
        draft,
      });

      if (!res.success || !res.data) {
        setBanner({
          type: "error",
          text: res.error ?? "Gagal menyimpan versi Floor Plan 2.",
        });
        return;
      }

      await refreshAllData(res.data.id);
      setSelectedTableNumber(null);
      setActiveTab("versions");
      setBanner({
        type: "success",
        text: `${res.data.name} (v${res.data.version}) tersimpan ke PostgreSQL (scene_html + floor_tables)${res.data.isActive ? " dan langsung diaktifkan" : ""}.`,
      });
    });
  }

  function handleActivateVersion(designId: number) {
    setBanner(null);
    startTransition(async () => {
      const res = await activateFloorDesign(designId);
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Gagal mengaktifkan versi.",
        });
        return;
      }
      const target = designs.find((d) => d.id === designId);
      await refreshAllData(designId);
      setBanner({
        type: "success",
        text: target
          ? `Floor Design v${target.version} berhasil disamakan ke POS (/Dashboard/POS & API Kotlin).`
          : "Versi floor design aktif berhasil disamakan ke POS.",
      });
    });
  }

  function handleRecordSingleOrder() {
    if (!selectedDesign || !selectedTable) return;
    setBanner(null);
    startTransition(async () => {
      const res = await recordSimulatedOrder({
        floorDesignId: selectedDesign.id,
        floorTableId: selectedTable.id,
      });
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Gagal mencatat simulasi order.",
        });
        return;
      }
      await refreshAllData(selectedDesign.id);
      setBanner({
        type: "success",
        text: `Simulasi order tercatat dengan snapshot "${res.snapshotLabel}".`,
      });
    });
  }

  function handleGenerateBatch(designId: number) {
    setBanner(null);
    startTransition(async () => {
      const res = await generateSimulatedOrdersBatch(designId, 10);
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Gagal generate batch simulasi.",
        });
        return;
      }
      await refreshAllData(designId);
      setBanner({
        type: "success",
        text: `${res.created} order simulasi berhasil dibuat pada versi ini.`,
      });
    });
  }

  function handleResetSimulation(designId?: number) {
    setBanner(null);
    startTransition(async () => {
      const res = await resetSimulatedOrders(designId);
      if (!res.success) {
        setBanner({
          type: "error",
          text: res.error ?? "Gagal mereset data simulasi.",
        });
        return;
      }
      await refreshAllData(selectedDesign?.id);
      setBanner({
        type: "info",
        text: `${res.deleted} order simulasi telah dibersihkan (data POS asli tetap aman).`,
      });
    });
  }

  const inspectorOverlay = selectedTable ? (
    <aside
      data-ui-overlay="true"
      className="absolute top-14 right-3 bottom-14 z-30 flex w-80 max-w-[calc(100%-1.5rem)] flex-col justify-between rounded-2xl border border-neutral-200 bg-white/95 p-4 shadow-xl backdrop-blur-md"
    >
      <div className="space-y-3.5 overflow-y-auto pr-1">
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

        <div className="rounded-xl border border-[#14532D]/20 bg-[#14532D]/5 p-3">
          <p className="text-[10px] font-semibold tracking-wider text-[#14532D] uppercase">
            Format Snapshot di Order History
          </p>
          <p className="mt-1 font-mono text-xs font-bold text-[#111111]">
            {selectedTable.snapshotLabel}
          </p>
          <p className="mt-1 font-mono text-[10px] text-gray-500">
            FK: floor_design_id={selectedDesign?.id} &bull; floor_table_id=
            {selectedTable.id}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="text-[10px] text-neutral-500">Order di Versi Ini</p>
            <p className="mt-0.5 font-mono text-base font-bold text-neutral-900">
              {selectedTableStats?.orderCount ?? 0}x
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="text-[10px] text-neutral-500">Porsi Okupansi</p>
            <p className="mt-0.5 font-mono text-base font-bold text-neutral-900">
              {selectedTableStats?.sharePercent ?? 0}%
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
            <p className="text-[10px] text-neutral-500">
              Total Omzet Meja (Simulasi + POS)
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold text-neutral-900">
              {formatRupiah(selectedTableStats?.totalRevenue ?? 0)}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-200 pt-3">
        <button
          type="button"
          disabled={isPending}
          onClick={handleRecordSingleOrder}
          className="w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0F3D22] disabled:opacity-50"
        >
          {isPending ? "Menyimpan..." : "+ Catat 1 Simulasi Order"}
        </button>
      </div>
    </aside>
  ) : undefined;

  return (
    <div className="-m-4 flex flex-1 flex-col bg-[#FAFAFA] font-sans text-[#111111] md:-m-6">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-xs font-extrabold tracking-tight text-white">
              HF2
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg leading-tight font-extrabold tracking-tight text-[#111111]">
                  Floor Plan 2 — High-Fidelity AI
                </h1>
                <span className="rounded-md bg-[#14532D]/10 px-2 py-0.5 text-[10px] font-bold text-[#14532D]">
                  Full HTML 3D
                </span>
              </div>
              <p className="text-xs font-medium text-gray-500">
                {activeDesign
                  ? `Aktif: ${activeDesign.name} (v${activeDesign.version}) • ${activeDesign.tables.length} Meja`
                  : "Belum ada versi floor aktif — generate HTML 3D atau muat sample"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("create")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                activeTab === "create"
                  ? "bg-[#111111] text-white"
                  : "text-gray-600 hover:text-[#111111]"
              )}
            >
              <SparklesIcon className="h-3.5 w-3.5" />
              Buat Floor 3D (AI HTML)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("versions")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                activeTab === "versions"
                  ? "bg-[#111111] text-white"
                  : "text-gray-600 hover:text-[#111111]"
              )}
            >
              <LayersIcon className="h-3.5 w-3.5" />
              Versi & Simulasi ({designs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("analytics")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                activeTab === "analytics"
                  ? "bg-[#111111] text-white"
                  : "text-gray-600 hover:text-[#111111]"
              )}
            >
              <BarChart3Icon className="h-3.5 w-3.5" />
              Analitik Antar Versi
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {banner && (
          <div
            className={cn(
              "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium",
              banner.type === "success" &&
                "border-[#14532D]/30 bg-[#14532D]/5 text-[#14532D]",
              banner.type === "error" &&
                "border-red-200 bg-red-50 text-red-800",
              banner.type === "info" &&
                "border-amber-200 bg-amber-50 text-amber-900"
            )}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="shrink-0 rounded p-1 hover:bg-black/5"
              aria-label="Tutup notifikasi"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: AI FULL-HTML GENERATOR */}
        {activeTab === "create" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className={cn(cardCrisp, "space-y-4 p-5 lg:col-span-5")}>
              <div>
                <h2 className="text-sm font-bold text-[#111111]">
                  1. Unggah Sketsa Arsitektur
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  AI bebas menggambar bentuk bangunan (W, L, melengkung), tembok,
                  pintu, jendela, booth, serta seluruh meja menjadi 1 file HTML
                  3D utuh.
                </p>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-[#FAFAFA] p-4 text-center transition hover:border-[#111111]">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setSketchFile(file);
                  }}
                />
                {sketchPreviewUrl ? (
                  <div className="relative h-48 w-full overflow-hidden rounded-lg border border-gray-200 bg-white">
                    <Image
                      src={sketchPreviewUrl}
                      alt="Preview sketch arsitektur"
                      fill
                      unoptimized
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <div className="py-5">
                    <UploadIcon className="mx-auto h-6 w-6 text-gray-400" />
                    <p className="mt-2 text-xs font-semibold text-[#111111]">
                      Pilih gambar sketch (PNG, JPG, WEBP)
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      Maksimal 10MB
                    </p>
                  </div>
                )}
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#111111]">
                  Model Gemini
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedModel("gemini-3.8-flash")}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-left transition",
                      selectedModel === "gemini-3.8-flash"
                        ? "border-[#111111] bg-[#111111] text-white"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111111] hover:border-gray-400"
                    )}
                  >
                    <p className="text-xs font-bold">Gemini 3.8 Flash</p>
                    <p
                      className={cn(
                        "text-[10px]",
                        selectedModel === "gemini-3.8-flash"
                          ? "text-neutral-300"
                          : "text-gray-500"
                      )}
                    >
                      Rekomendasi High-Fidelity
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedModel("gemini-3.5-flash")}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-left transition",
                      selectedModel === "gemini-3.5-flash"
                        ? "border-[#111111] bg-[#111111] text-white"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111111] hover:border-gray-400"
                    )}
                  >
                    <p className="text-xs font-bold">Gemini 3.5 Flash</p>
                    <p
                      className={cn(
                        "text-[10px]",
                        selectedModel === "gemini-3.5-flash"
                          ? "text-neutral-300"
                          : "text-gray-500"
                      )}
                    >
                      Cepat &amp; Efisien
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="sketch-notes-v2"
                  className="mb-1.5 block text-xs font-semibold text-[#111111]"
                >
                  Catatan / Penjelasan Sketsa (Opsional)
                </label>
                <textarea
                  id="sketch-notes-v2"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Bangunan berbentuk huruf W, tembok warna biru, pintu masuk utama di tengah bawah, lengkapi sofa booth menempel dinding."
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111111] placeholder:text-gray-400 focus:border-[#111111] focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={isGenerating || !sketchFile}
                onClick={handleGenerateAi}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0F3D22] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGenerating ? (
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                ) : draft ? (
                  <RefreshCwIcon className="h-4 w-4" />
                ) : (
                  <SparklesIcon className="h-4 w-4" />
                )}
                {isGenerating
                  ? "AI Sedang Merancang 3D HTML..."
                  : draft
                    ? "Generate Ulang (Regenerate)"
                    : "Generate 3D High-Fidelity"}
              </button>

              <div className="border-t border-[#E5E7EB] pt-3">
                <p className="mb-2 text-[11px] font-semibold tracking-wider text-gray-500 uppercase">
                  Atau Uji Cepat Tanpa API Key
                </p>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2.5 text-left transition hover:border-[#111111] hover:bg-white"
                >
                  <p className="text-xs font-bold text-[#111111]">
                    {SAMPLE_HIGH_FIDELITY_PRESET.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    {SAMPLE_HIGH_FIDELITY_PRESET.description}
                  </p>
                </button>
              </div>
            </section>

            <section className="space-y-4 lg:col-span-7">
              {draft ? (
                <>
                  <FloorHtmlIframe
                    html={draft.html}
                    selectedTableNumber={draftSelectedTableNumber}
                    onSelectTable={setDraftSelectedTableNumber}
                    title={`Preview Floor Design ${nextVersion}`}
                    downloadFilename={`preview-floor-design-v${nextVersion}.html`}
                    heightClassName="h-[460px]"
                  />

                  <div className={cn(cardCrisp, "space-y-4 p-5")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-semibold tracking-wider text-gray-500 uppercase">
                          Hasil Bacaan AI ({draftModelUsed ?? selectedModel})
                        </span>
                        <p className="text-xs text-[#111111]">
                          {draft.summary ||
                            `${draft.tables.length} meja terdeteksi pada area ${draft.roomWidth}m × ${draft.roomDepth}m.`}
                        </p>
                        {draft.detectedElements.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {draft.detectedElements.map((el) => (
                              <span
                                key={el}
                                className="rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2 py-0.5 text-[11px] font-medium text-gray-700"
                              >
                                {el}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#111111]">
                        {draft.tables.length} Meja
                      </span>
                    </div>

                    {/* Interactive table chips to test 2-way sync */}
                    <div className="flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-3">
                      {draft.tables.map((t) => {
                        const isPicked =
                          draftSelectedTableNumber === t.tableNumber;
                        return (
                          <button
                            key={t.tableNumber}
                            type="button"
                            onClick={() =>
                              setDraftSelectedTableNumber(t.tableNumber)
                            }
                            className={cn(
                              "rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition",
                              isPicked
                                ? "border-[#14532D] bg-[#14532D] text-white"
                                : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111111] hover:border-gray-400"
                            )}
                          >
                            {t.code} &bull; {t.seats}p
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 gap-3 border-t border-[#E5E7EB] pt-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="design-name-v2"
                          className="mb-1 block text-xs font-semibold text-[#111111]"
                        >
                          Nama Versi (Opsional)
                        </label>
                        <input
                          id="design-name-v2"
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          placeholder={`Floor Design ${nextVersion}`}
                          className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-end">
                        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs font-medium text-[#111111]">
                          <input
                            type="checkbox"
                            checked={activateOnSave}
                            onChange={(e) =>
                              setActivateOnSave(e.target.checked)
                            }
                            className="h-4 w-4 accent-[#14532D]"
                          />
                          Langsung aktifkan &amp; samakan ke POS
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
                      <p className="text-[11px] text-gray-500">
                        HTML disimpan di{" "}
                        <code className="font-mono text-[#111111]">
                          floor_designs.scene_html
                        </code>{" "}
                        &amp; meja ke{" "}
                        <code className="font-mono text-[#111111]">
                          floor_tables
                        </code>
                      </p>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={handleSaveDraft}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                      >
                        {isPending && (
                          <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Simpan sebagai Floor Design {nextVersion}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div
                  className={cn(
                    cardCrisp,
                    "flex h-[580px] flex-col items-center justify-center p-8 text-center"
                  )}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFECE6] text-[#14532D]">
                    <SparklesIcon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-[#111111]">
                    Preview 3D High-Fidelity Akan Muncul di Sini
                  </h3>
                  <p className="mt-1.5 max-w-md text-xs text-gray-500">
                    Unggah sketsa bangunan (mis. bentuk W dengan tembok biru)
                    lalu klik{" "}
                    <span className="font-semibold text-[#111111]">
                      Generate 3D High-Fidelity
                    </span>
                    , atau klik{" "}
                    <span className="font-semibold text-[#111111]">
                      Sample High-Fidelity
                    </span>{" "}
                    di sebelah kiri.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: VERSIONS & SIMULATION */}
        {activeTab === "versions" && (
          <div className="space-y-5">
            {designs.length === 0 ? (
              <div
                className={cn(
                  cardCrisp,
                  "flex flex-col items-center justify-center p-12 text-center"
                )}
              >
                <p className="text-sm font-bold text-[#111111]">
                  Belum Ada Floor Design Tersimpan
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Buat versi pertama lewat tab Buat Floor 3D (AI HTML) atau
                  Sample.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("create")}
                  className="mt-4 rounded-xl bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3D22]"
                >
                  Buat Floor Design 1
                </button>
              </div>
            ) : (
              <>
                <div className={cn(cardCrisp, "space-y-4 p-4")}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {designs.map((design) => {
                        const isSelected = design.id === selectedDesign?.id;
                        return (
                          <button
                            key={design.id}
                            type="button"
                            onClick={() => {
                              setSelectedDesignId(design.id);
                              setSelectedTableNumber(null);
                            }}
                            className={cn(
                              "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                              isSelected
                                ? "border-[#111111] bg-[#111111] text-white"
                                : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111111] hover:border-gray-400"
                            )}
                          >
                            <span>v{design.version}</span>
                            <span className="max-w-[140px] truncate">
                              {design.name}
                            </span>
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[9px] font-bold uppercase",
                                design.renderMode === "html-v2"
                                  ? isSelected
                                    ? "bg-white/15 text-white"
                                    : "bg-neutral-200 text-neutral-700"
                                  : "bg-gray-100 text-gray-500"
                              )}
                            >
                              {design.renderMode === "html-v2"
                                ? "HTML 3D"
                                : "Basic"}
                            </span>
                            {design.isActive && (
                              <span className="rounded-md bg-[#14532D] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                ACTIVE
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedDesign && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isPending || selectedDesign.isActive}
                          onClick={() =>
                            handleActivateVersion(selectedDesign.id)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111111] transition hover:border-[#111111] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <CheckCircle2Icon className="h-3.5 w-3.5 text-[#14532D]" />
                          {selectedDesign.isActive
                            ? "Sama dengan POS (Aktif)"
                            : "Samakan ke POS"}
                        </button>

                        <Link
                          href="/Dashboard/POS"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#111111] transition hover:border-[#111111] hover:bg-white"
                        >
                          Buka POS Monitor
                          <ExternalLinkIcon className="h-3.5 w-3.5 text-gray-500" />
                        </Link>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleGenerateBatch(selectedDesign.id)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532D] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0F3D22] disabled:opacity-50"
                        >
                          <SparklesIcon className="h-3.5 w-3.5" />
                          Generate 10 Order Simulasi
                        </button>

                        {selectedDesign.simulatedOrderCount > 0 && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleResetSimulation(selectedDesign.id)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                          >
                            <RotateCcwIcon className="h-3.5 w-3.5" />
                            Reset Simulasi ({selectedDesign.simulatedOrderCount})
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {selectedDesign &&
                  (selectedDesign.sceneHtml ? (
                    <FloorHtmlIframe
                      html={selectedDesign.sceneHtml}
                      selectedTableNumber={selectedTableNumber}
                      onSelectTable={setSelectedTableNumber}
                      orderCountByTableNumber={orderCountByTableNumber}
                      title={`${selectedDesign.name} (v${selectedDesign.version})`}
                      downloadFilename={`floor-design-v${selectedDesign.version}.html`}
                      heightClassName="h-[580px]"
                      overlayRight={inspectorOverlay}
                    />
                  ) : (
                    <Floor3DCanvas
                      roomWidth={selectedDesign.roomWidth}
                      roomDepth={selectedDesign.roomDepth}
                      tables={fallbackCanvasTables}
                      selectedKey={
                        selectedTableNumber ? String(selectedTableNumber) : null
                      }
                      onSelectTable={(key) =>
                        setSelectedTableNumber(key ? Number(key) : null)
                      }
                      title={`FLOOR DESIGN v${selectedDesign.version} — ${selectedDesign.name} (Basic 3D)`}
                      subtitle={`${selectedDesign.tables.length} Meja • ${selectedDesign.orderCount} Total Order • Klik meja untuk simulasi`}
                      heightClassName="h-[580px]"
                      overlayRight={inspectorOverlay}
                    />
                  ))}

                <div
                  className={cn(
                    cardCrisp,
                    "flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  )}
                >
                  <div>
                    <span className="font-bold text-[#111111]">
                      Endpoint Integrasi POS Kotlin:
                    </span>{" "}
                    <code className="rounded bg-[#FAFAFA] px-2 py-0.5 font-mono text-[11px] text-[#14532D]">
                      GET /api/pos/floor-plan/active
                    </code>
                    <span className="ml-2 text-gray-500">
                      (Header <code className="font-mono">x-api-key</code>)
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-500">
                    Data simulasi terisolasi dari omzet asli di /Dashboard/POS
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: ANALYTICS */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111111]">
                  Perbandingan Okupansi Antar Versi Floor Design
                </h2>
                <p className="text-xs text-gray-500">
                  Melihat perubahan meja paling ramai saat layout berpindah dari
                  Floor Design 1 ke Floor Design 2, dst.
                </p>
              </div>
              {analytics.totalSimulatedOrders > 0 && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleResetSimulation()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2Icon className="h-3.5 w-3.5" />
                  Reset Semua Simulasi ({analytics.totalSimulatedOrders})
                </button>
              )}
            </div>

            {analytics.versions.length === 0 ? (
              <div
                className={cn(
                  cardCrisp,
                  "p-8 text-center text-xs text-gray-500"
                )}
              >
                Belum ada versi floor design yang tersimpan.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {analytics.versions.map((ver) => {
                    const isFocused =
                      ver.floorDesignId ===
                      analyticsTargetVersion?.floorDesignId;
                    return (
                      <button
                        key={ver.floorDesignId}
                        type="button"
                        onClick={() => setAnalyticsDesignId(ver.floorDesignId)}
                        className={cn(
                          cardCrisp,
                          "flex flex-col justify-between p-5 text-left",
                          isFocused
                            ? "border-[#111111] ring-1 ring-[#111111]"
                            : "hover:border-gray-400"
                        )}
                      >
                        <div className="w-full">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-gray-500">
                              FLOOR DESIGN v{ver.version}
                            </span>
                            {ver.isActive && (
                              <span className="rounded bg-[#14532D] px-2 py-0.5 text-[10px] font-bold text-white">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 truncate text-sm font-bold text-[#111111]">
                            {ver.name}
                          </h3>

                          <div className="mt-4 rounded-xl border border-[#14532D]/20 bg-[#14532D]/5 p-3">
                            <p className="text-[10px] font-semibold tracking-wider text-[#14532D] uppercase">
                              Meja Teramai
                            </p>
                            {ver.topTable ? (
                              <>
                                <p className="mt-1 font-mono text-xs font-bold text-[#111111]">
                                  {ver.topTable.snapshotLabel}
                                </p>
                                <p className="mt-0.5 text-[11px] text-gray-600">
                                  {ver.topTable.orderCount} order (
                                  {ver.topTable.sharePercent}%) &bull;{" "}
                                  {ver.topTable.zone}
                                </p>
                              </>
                            ) : (
                              <p className="mt-1 text-[11px] text-gray-500">
                                Belum ada order tercatat
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 grid w-full grid-cols-3 gap-2 border-t border-[#E5E7EB] pt-3 text-[11px]">
                          <div>
                            <p className="text-gray-400">Order</p>
                            <p className="font-mono font-bold text-[#111111]">
                              {ver.totalOrders}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-400">Tamu</p>
                            <p className="font-mono font-bold text-[#111111]">
                              {ver.totalGuests}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-400">Omzet</p>
                            <p className="truncate font-mono font-bold text-[#111111]">
                              {formatRupiah(ver.totalRevenue)}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {analyticsTargetVersion && (
                  <section className={cn(cardCrisp, "overflow-hidden")}>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#111111]">
                          Ranking Meja — {analyticsTargetVersion.name} (v
                          {analyticsTargetVersion.version})
                        </h3>
                        <p className="text-xs text-gray-500">
                          Simulasi: {analyticsTargetVersion.simulatedOrders}x
                          &bull; POS Asli: {analyticsTargetVersion.realOrders}x
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-[#E5E7EB] px-5 py-2">
                      {analyticsTargetVersion.tableBreakdown.map((row, idx) => (
                        <div
                          key={row.snapshotLabel}
                          className="grid grid-cols-1 items-center gap-3 py-3 sm:grid-cols-12"
                        >
                          <div className="flex items-center gap-3 sm:col-span-5">
                            <span
                              className={cn(
                                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold",
                                idx === 0 && row.orderCount > 0
                                  ? "bg-[#14532D] text-white"
                                  : "border border-[#E5E7EB] bg-[#FAFAFA] text-[#111111]"
                              )}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-mono text-xs font-bold text-[#111111]">
                                {row.snapshotLabel}
                              </p>
                              <p className="truncate text-[11px] text-gray-500">
                                {row.label} &bull; {row.zone}
                              </p>
                            </div>
                          </div>

                          <div className="sm:col-span-4">
                            <div className="h-2 w-full overflow-hidden rounded-full border border-[#E5E7EB] bg-[#FAFAFA]">
                              <div
                                className="h-full rounded-full bg-[#14532D]"
                                style={{ width: `${row.sharePercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-4 font-mono text-xs sm:col-span-3">
                            <span className="font-bold text-[#111111]">
                              {row.orderCount}x ({row.sharePercent}%)
                            </span>
                            <span className="text-gray-500">
                              {formatRupiah(row.totalRevenue)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className={cn(cardCrisp, "overflow-hidden")}>
                  <div className="border-b border-[#E5E7EB] px-5 py-4">
                    <h3 className="text-sm font-bold text-[#111111]">
                      Log Order History Terbaru (Hybrid FK + Snapshot Text)
                    </h3>
                    <p className="text-xs text-gray-500">
                      Menunjukkan bagaimana setiap order menyimpan teks snapshot
                      sekaligus foreign key versi &amp; meja.
                    </p>
                  </div>

                  {analytics.recentOrders.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-500">
                      Belum ada order yang terhubung ke floor design.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E5E7EB] bg-[#FAFAFA] text-[11px] text-gray-500 uppercase">
                          <tr>
                            <th className="px-4 py-2.5">Order</th>
                            <th className="px-4 py-2.5">
                              table_label_snapshot
                            </th>
                            <th className="px-4 py-2.5">Foreign Keys</th>
                            <th className="px-4 py-2.5">Sumber</th>
                            <th className="px-4 py-2.5 text-right">Total</th>
                            <th className="px-4 py-2.5 text-right">Waktu</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {analytics.recentOrders.map((order) => (
                            <tr key={order.id} className="hover:bg-[#FAFAFA]">
                              <td className="px-4 py-2.5 font-mono font-semibold text-[#111111]">
                                #{order.orderNumber}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-bold text-[#14532D]">
                                {order.tableLabelSnapshot ?? order.tableName}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-gray-500">
                                design={order.floorDesignId ?? "-"} / table=
                                {order.floorTableId ?? "-"}
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className={cn(
                                    "rounded px-2 py-0.5 text-[10px] font-bold",
                                    order.isSimulated
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-[#14532D]/10 text-[#14532D]"
                                  )}
                                >
                                  {order.isSimulated ? "Simulasi" : "POS Asli"}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#111111]">
                                {formatRupiah(order.grandTotal)}
                              </td>
                              <td className="px-4 py-2.5 text-right text-gray-500">
                                {formatDateTime(order.orderedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
