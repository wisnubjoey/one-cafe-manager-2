"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertTriangleIcon,
  CheckIcon,
  Code2Icon,
  CopyIcon,
  DownloadIcon,
  Maximize2Icon,
  Minimize2Icon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { injectIframeErrorBridge } from "../schema";

export type FloorHtmlIframeProps = {
  html: string;
  selectedTableNumber: number | null;
  onSelectTable: (tableNumber: number) => void;
  orderCountByTableNumber?: Record<number, number>;
  title?: string;
  downloadFilename?: string;
  heightClassName?: string;
  showCodeActions?: boolean;
  overlayRight?: ReactNode;
};

export function FloorHtmlIframe({
  html,
  selectedTableNumber,
  onSelectTable,
  orderCountByTableNumber,
  title = "3D Floor Plan",
  downloadFilename = "floor-plan-3d.html",
  heightClassName = "h-[560px]",
  showCodeActions = true,
  overlayRight,
}: FloorHtmlIframeProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const onSelectTableRef = useRef(onSelectTable);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [runtimeErrorState, setRuntimeErrorState] = useState<{
    html: string;
    message: string;
  } | null>(null);

  const runtimeError =
    runtimeErrorState?.html === html ? runtimeErrorState.message : null;

  useEffect(() => {
    onSelectTableRef.current = onSelectTable;
  }, [onSelectTable]);

  const srcDoc = useMemo(() => injectIframeErrorBridge(html), [html]);

  const statsPayload = useMemo(() => {
    const mapped: Record<number, { orderCount: number }> = {};
    if (orderCountByTableNumber) {
      for (const [key, count] of Object.entries(orderCountByTableNumber)) {
        const num = Number(key);
        if (Number.isInteger(num) && num > 0) {
          mapped[num] = { orderCount: count };
        }
      }
    }
    return mapped;
  }, [orderCountByTableNumber]);

  const postStateToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: "SYNC_TABLE_STATS", stats: statsPayload }, "*");
    win.postMessage(
      { type: "HIGHLIGHT_TABLE", tableNumber: selectedTableNumber },
      "*"
    );
  }, [selectedTableNumber, statsPayload]);

  useEffect(() => {
    postStateToIframe();
  }, [postStateToIframe]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as
        | { type?: unknown; tableNumber?: unknown; message?: unknown }
        | null
        | undefined;
      if (!data || typeof data !== "object") return;

      if (
        data.type === "SELECT_TABLE" &&
        typeof data.tableNumber === "number" &&
        Number.isInteger(data.tableNumber) &&
        data.tableNumber > 0
      ) {
        onSelectTableRef.current(data.tableNumber);
      } else if (data.type === "FLOOR_3D_ERROR") {
        setRuntimeErrorState({
          html,
          message:
            typeof data.message === "string" && data.message.trim()
              ? data.message.trim()
              : "Terjadi error runtime di dalam scene 3D.",
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [html]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  function handleDownloadHtml() {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(html);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard might be unavailable in restricted contexts
    }
  }

  return (
    <>
      {isFullscreen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
          onClick={() => setIsFullscreen(false)}
        />
      )}

      <div
        className={cn(
          "relative overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#EFECE6]",
          isFullscreen
            ? "fixed inset-4 z-50 h-auto shadow-2xl"
            : cn("w-full", heightClassName)
        )}
      >
        <iframe
          ref={iframeRef}
          title={title}
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          onLoad={postStateToIframe}
          className="h-full w-full border-0 bg-[#EFECE6]"
        />

        {runtimeError && (
          <div
            data-ui-overlay="true"
            className="absolute bottom-14 left-3 z-30 flex max-w-md items-start gap-2 rounded-xl border border-red-200 bg-red-50/95 px-3 py-2 text-xs text-red-800 shadow-md backdrop-blur"
          >
            <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">Error Runtime Scene 3D</p>
              <p className="mt-0.5 font-mono text-[11px]">{runtimeError}</p>
            </div>
          </div>
        )}

        {/* Bottom-right utility bar */}
        <div
          data-ui-overlay="true"
          className="absolute right-3 bottom-3 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-neutral-200 bg-white/95 p-1 shadow-sm backdrop-blur"
        >
          {showCodeActions && (
            <>
              <button
                type="button"
                onClick={() => setShowCodeModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 transition hover:bg-neutral-100"
              >
                <Code2Icon className="h-3.5 w-3.5" />
                Kode HTML
              </button>
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-neutral-700 transition hover:bg-neutral-100"
              >
                <DownloadIcon className="h-3.5 w-3.5" />
                Download
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-neutral-800"
          >
            {isFullscreen ? (
              <>
                <Minimize2Icon className="h-3.5 w-3.5" />
                Keluar
              </>
            ) : (
              <>
                <Maximize2Icon className="h-3.5 w-3.5" />
                Fullscreen
              </>
            )}
          </button>
        </div>

        {overlayRight}
      </div>

      {showCodeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setShowCodeModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  Source HTML 3D — {title}
                </h3>
                <p className="text-[11px] text-gray-500">
                  {html.length.toLocaleString("id-ID")} karakter &bull; Tersimpan
                  di database PostgreSQL (floor_designs.scene_html)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#FAFAFA]"
                >
                  {copiedCode ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5 text-[#14532D]" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5" />
                      Salin Kode
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCodeModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-gray-500 hover:bg-[#FAFAFA]"
                  aria-label="Tutup modal kode"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto bg-[#111111] p-4 font-mono text-[11px] leading-relaxed text-emerald-100">
              <code>{html}</code>
            </pre>
          </div>
        </div>
      )}
    </>
  );
}
