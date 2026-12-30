import { z } from "zod";
import {
  formatTableCode,
  formatTableLabel,
  normalizeRotationDeg,
  tableShapeSchema,
  type TableShape,
} from "@/modules/floor-plan/schema";

export const FLOOR_PLAN_2_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
] as const;

export type FloorPlan2Model = (typeof FLOOR_PLAN_2_MODELS)[number];

export const floorPlan2TableSchema = z.object({
  tableNumber: z.number().finite().default(1),
  code: z.string().trim().optional(),
  label: z.string().trim().optional(),
  zone: z.string().trim().optional(),
  shape: tableShapeSchema.catch("square"),
  seats: z.number().finite().default(4),
  x: z.number().finite().default(0),
  z: z.number().finite().default(0),
  rotationDeg: z.number().finite().default(0),
});

export type FloorPlan2TableDraft = z.infer<typeof floorPlan2TableSchema>;

export type NormalizedFloorPlan2Table = {
  tableNumber: number;
  code: string;
  label: string;
  zone: string;
  shape: TableShape;
  seats: number;
  x: number;
  z: number;
  rotationDeg: number;
};

export const floorPlan2DraftSchema = z.object({
  summary: z.string().trim().default(""),
  roomWidth: z.number().finite().default(16),
  roomDepth: z.number().finite().default(14),
  detectedElements: z.array(z.string().trim()).default([]),
  tables: z.array(floorPlan2TableSchema).min(1),
  html: z.string().min(200),
});

export type FloorPlan2Draft = z.infer<typeof floorPlan2DraftSchema>;

export type NormalizedFloorPlan2Draft = {
  summary: string;
  roomWidth: number;
  roomDepth: number;
  detectedElements: string[];
  tables: NormalizedFloorPlan2Table[];
  html: string;
};

export const saveFloorPlan2InputSchema = z.object({
  name: z.string().trim().max(80).optional(),
  promptNotes: z.string().trim().max(1000).optional(),
  modelUsed: z.string().trim().max(80).optional(),
  activateImmediately: z.boolean().default(true),
  draft: floorPlan2DraftSchema,
});

export type SaveFloorPlan2Input = z.infer<typeof saveFloorPlan2InputSchema>;

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function truncateText(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 3)).trimEnd()}...`;
}

export function stripMarkdownHtmlFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:html)?\s*\n?([\s\S]*?)\n?```$/i);
  if (fenceMatch?.[1]) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

export function assertValidSceneHtml(rawHtml: string): string {
  const cleaned = stripMarkdownHtmlFences(rawHtml);
  const hasHtmlRoot = /(<!doctype\s+html|<html[\s>])/i.test(cleaned);
  const hasScript = /<script[\s>]/i.test(cleaned);

  if (!hasHtmlRoot || !hasScript) {
    throw new Error(
      "HTML 3D yang dihasilkan AI tidak lengkap (harus memiliki tag <html> dan <script> Three.js)."
    );
  }

  return cleaned;
}

const IFRAME_ERROR_BRIDGE_SCRIPT = `<script>
(function () {
  if (window.__floor3dErrorBridgeInstalled) return;
  window.__floor3dErrorBridgeInstalled = true;
  window.addEventListener("error", function (event) {
    try {
      window.parent.postMessage({
        type: "FLOOR_3D_ERROR",
        message: event && event.message ? String(event.message) : "Runtime error inside 3D scene"
      }, "*");
    } catch (_) {}
  });
  window.addEventListener("unhandledrejection", function (event) {
    try {
      var reason = event && event.reason ? (event.reason.message || String(event.reason)) : "Unhandled promise rejection";
      window.parent.postMessage({
        type: "FLOOR_3D_ERROR",
        message: String(reason)
      }, "*");
    } catch (_) {}
  });
})();
</script>`;

export function injectIframeErrorBridge(html: string): string {
  if (html.includes("FLOOR_3D_ERROR")) {
    return html;
  }

  const headMatch = html.match(/<head[^>]*>/i);
  if (headMatch && typeof headMatch.index === "number") {
    const insertAt = headMatch.index + headMatch[0].length;
    return `${html.slice(0, insertAt)}\n${IFRAME_ERROR_BRIDGE_SCRIPT}\n${html.slice(insertAt)}`;
  }

  return `${IFRAME_ERROR_BRIDGE_SCRIPT}\n${html}`;
}

export function normalizeFloorPlan2Draft(
  raw: FloorPlan2Draft
): NormalizedFloorPlan2Draft {
  const html = assertValidSceneHtml(raw.html);
  const roomWidth = roundToTwo(clamp(raw.roomWidth, 6, 60));
  const roomDepth = roundToTwo(clamp(raw.roomDepth, 6, 60));

  const seenElements = new Set<string>();
  const detectedElements: string[] = [];
  for (const el of raw.detectedElements) {
    const trimmed = truncateText(el, 100);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seenElements.has(key)) {
      seenElements.add(key);
      detectedElements.push(trimmed);
      if (detectedElements.length >= 20) break;
    }
  }

  const usedNumbers = new Set<number>();
  const nextAvailableNumber = () => {
    let candidate = 1;
    while (usedNumbers.has(candidate)) {
      candidate += 1;
    }
    return candidate;
  };

  const tables: NormalizedFloorPlan2Table[] = raw.tables.slice(0, 120).map((t) => {
    let tableNumber = Math.trunc(t.tableNumber);
    if (
      !Number.isFinite(tableNumber) ||
      tableNumber < 1 ||
      tableNumber > 999 ||
      usedNumbers.has(tableNumber)
    ) {
      tableNumber = nextAvailableNumber();
    }
    usedNumbers.add(tableNumber);

    return {
      tableNumber,
      code: truncateText(t.code?.trim() || formatTableCode(tableNumber), 24),
      label: truncateText(t.label?.trim() || formatTableLabel(tableNumber), 60),
      zone: truncateText(t.zone?.trim() || "Main Dining", 60),
      shape: t.shape,
      seats: Math.trunc(clamp(t.seats, 1, 20)),
      x: roundToTwo(t.x),
      z: roundToTwo(t.z),
      rotationDeg: normalizeRotationDeg(t.rotationDeg),
    };
  });

  tables.sort((a, b) => a.tableNumber - b.tableNumber);

  return {
    summary: truncateText(raw.summary, 800),
    roomWidth,
    roomDepth,
    detectedElements,
    tables,
    html,
  };
}
