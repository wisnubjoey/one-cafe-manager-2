import { z } from "zod";

export const tableShapeSchema = z.enum(["round", "square", "rect"]);
export type TableShape = z.infer<typeof tableShapeSchema>;

export const floorTableDraftSchema = z.object({
  tableNumber: z.number().int().min(1).max(999),
  code: z.string().trim().min(1).max(24).optional(),
  label: z.string().trim().min(1).max(60).optional(),
  zone: z.string().trim().min(1).max(60).optional(),
  shape: tableShapeSchema,
  seats: z.number().int().min(1).max(12),
  x: z.number().finite(),
  z: z.number().finite(),
  rotationDeg: z.number().finite().optional(),
});

export type FloorTableDraft = z.infer<typeof floorTableDraftSchema>;

export type NormalizedFloorTableDraft = {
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

export const floorLayoutDraftSchema = z.object({
  roomWidth: z.number().finite().min(6).max(30).default(14),
  roomDepth: z.number().finite().min(6).max(30).default(10.5),
  summary: z.string().trim().max(500).default(""),
  tables: z.array(floorTableDraftSchema).min(1).max(60),
});

export type FloorLayoutDraft = z.infer<typeof floorLayoutDraftSchema>;

export type NormalizedFloorLayoutDraft = {
  roomWidth: number;
  roomDepth: number;
  summary: string;
  tables: NormalizedFloorTableDraft[];
};

export const saveFloorDesignInputSchema = z.object({
  name: z.string().trim().max(80).optional(),
  promptNotes: z.string().trim().max(1000).optional(),
  activateImmediately: z.boolean().default(true),
  layout: floorLayoutDraftSchema,
});

export type SaveFloorDesignInput = z.infer<typeof saveFloorDesignInputSchema>;

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatTableCode(tableNumber: number): string {
  return `M-${String(tableNumber).padStart(2, "0")}`;
}

export function formatTableLabel(tableNumber: number): string {
  return `Meja ${String(tableNumber).padStart(2, "0")}`;
}

export function formatTableLabelSnapshot(
  version: number,
  tableNumber: number
): string {
  return `Floor Design ${version}, Table ${tableNumber}`;
}

export function normalizeRotationDeg(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}

/**
 * Normalizes AI-generated or preset floor layouts so table numbers are unique,
 * metadata defaults are populated, and coordinates stay safely inside the floor bounds.
 */
export function normalizeFloorLayoutDraft(
  raw: FloorLayoutDraft
): NormalizedFloorLayoutDraft {
  const roomWidth = roundToTwo(clamp(raw.roomWidth, 6, 30));
  const roomDepth = roundToTwo(clamp(raw.roomDepth, 6, 30));

  const usedNumbers = new Set<number>();
  const nextAvailableNumber = () => {
    let candidate = 1;
    while (usedNumbers.has(candidate)) {
      candidate += 1;
    }
    return candidate;
  };

  const tables: NormalizedFloorTableDraft[] = raw.tables.map((t) => {
    let tableNumber = Math.trunc(t.tableNumber);
    if (!Number.isFinite(tableNumber) || tableNumber < 1 || usedNumbers.has(tableNumber)) {
      tableNumber = nextAvailableNumber();
    }
    usedNumbers.add(tableNumber);

    const baseMargin = t.shape === "rect" ? 1.3 : 1.0;
    const maxX = Math.max(0.5, roomWidth / 2 - Math.min(baseMargin, roomWidth / 2 - 0.5));
    const maxZ = Math.max(0.5, roomDepth / 2 - Math.min(baseMargin, roomDepth / 2 - 0.5));

    const code = t.code?.trim() || formatTableCode(tableNumber);
    const label = t.label?.trim() || formatTableLabel(tableNumber);
    const zone = t.zone?.trim() || "Main Dining";

    return {
      tableNumber,
      code,
      label,
      zone,
      shape: t.shape,
      seats: Math.trunc(clamp(t.seats, 1, 12)),
      x: roundToTwo(clamp(t.x, -maxX, maxX)),
      z: roundToTwo(clamp(t.z, -maxZ, maxZ)),
      rotationDeg: normalizeRotationDeg(t.rotationDeg ?? 0),
    };
  });

  tables.sort((a, b) => a.tableNumber - b.tableNumber);

  return {
    roomWidth,
    roomDepth,
    summary: raw.summary.trim(),
    tables,
  };
}

const TRAILING_TABLE_NUMBER_REGEX =
  /(?:^|[\s,])(?:table|meja|m|t)?[\s#-]*0*(\d+)$/i;

/**
 * Matches an incoming POS order table reference (explicit floorTableId or free-text tableName)
 * against a list of tables from a floor design.
 */
export function resolveFloorTableMatch<
  T extends { id: number; tableNumber: number; code: string; label: string },
>(
  tables: T[],
  input: { floorTableId?: number | null; tableName?: string | null }
): T | null {
  if (
    typeof input.floorTableId === "number" &&
    Number.isInteger(input.floorTableId) &&
    input.floorTableId > 0
  ) {
    const byId = tables.find((t) => t.id === input.floorTableId);
    if (byId) return byId;
  }

  const rawName = input.tableName?.trim();
  if (!rawName || rawName === "-") {
    return null;
  }

  const normalizedName = rawName.toLowerCase();
  const exactMatch = tables.find(
    (t) =>
      t.code.trim().toLowerCase() === normalizedName ||
      t.label.trim().toLowerCase() === normalizedName
  );
  if (exactMatch) return exactMatch;

  const numberMatch = rawName.match(TRAILING_TABLE_NUMBER_REGEX);
  if (numberMatch?.[1]) {
    const parsedNumber = Number.parseInt(numberMatch[1], 10);
    if (Number.isInteger(parsedNumber) && parsedNumber > 0) {
      return tables.find((t) => t.tableNumber === parsedNumber) ?? null;
    }
  }

  return null;
}
