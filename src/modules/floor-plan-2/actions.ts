"use server";

import { revalidatePath } from "next/cache";
import { and, asc, count, desc, isNotNull, max, ne } from "drizzle-orm";
import { db } from "@/db";
import { floorDesigns, floorTables } from "@/db/schema/floor-plan";
import { posOrderHistory } from "@/db/schema/order-history";
import type { FloorTableDTO } from "@/modules/floor-plan/actions";
import { formatTableLabelSnapshot } from "@/modules/floor-plan/schema";
import {
  normalizeFloorPlan2Draft,
  saveFloorPlan2InputSchema,
  type SaveFloorPlan2Input,
} from "./schema";

export type FloorPlan2DesignDTO = {
  id: number;
  version: number;
  name: string;
  isActive: boolean;
  roomWidth: number;
  roomDepth: number;
  promptNotes: string | null;
  sceneHtml: string | null;
  aiSummary: string | null;
  detectedElements: string[];
  modelUsed: string | null;
  renderMode: "html-v2" | "basic-v1";
  createdAt: string;
  tables: FloorTableDTO[];
  orderCount: number;
  simulatedOrderCount: number;
};

function readStringField(
  metadata: Record<string, unknown> | null,
  key: string
): string | null {
  if (!metadata) return null;
  const val = metadata[key];
  return typeof val === "string" && val.trim() ? val.trim() : null;
}

function readStringArrayField(
  metadata: Record<string, unknown> | null,
  key: string
): string[] {
  if (!metadata) return [];
  const val = metadata[key];
  if (!Array.isArray(val)) return [];
  return val.filter((item): item is string => typeof item === "string");
}

export async function listFloorPlan2Designs(): Promise<{
  success: boolean;
  data: FloorPlan2DesignDTO[];
  nextVersion: number;
  error?: string;
}> {
  try {
    const [designs, orderCounts] = await Promise.all([
      db.query.floorDesigns.findMany({
        orderBy: [desc(floorDesigns.version)],
        with: {
          tables: {
            orderBy: [asc(floorTables.tableNumber)],
          },
        },
      }),
      db
        .select({
          floorDesignId: posOrderHistory.floorDesignId,
          isSimulated: posOrderHistory.isSimulated,
          total: count(),
        })
        .from(posOrderHistory)
        .where(
          and(
            isNotNull(posOrderHistory.floorDesignId),
            ne(posOrderHistory.status, "CANCELLED"),
            ne(posOrderHistory.status, "DIBATALKAN")
          )
        )
        .groupBy(posOrderHistory.floorDesignId, posOrderHistory.isSimulated),
    ]);

    const countMap = new Map<
      number,
      { total: number; simulated: number }
    >();
    for (const row of orderCounts) {
      if (!row.floorDesignId) continue;
      const existing = countMap.get(row.floorDesignId) ?? {
        total: 0,
        simulated: 0,
      };
      const value = Number(row.total ?? 0);
      existing.total += value;
      if (row.isSimulated) {
        existing.simulated += value;
      }
      countMap.set(row.floorDesignId, existing);
    }

    const data: FloorPlan2DesignDTO[] = designs.map((design) => {
      const counts = countMap.get(design.id) ?? { total: 0, simulated: 0 };
      return {
        id: design.id,
        version: design.version,
        name: design.name,
        isActive: design.isActive,
        roomWidth: design.roomWidth,
        roomDepth: design.roomDepth,
        promptNotes: design.promptNotes,
        sceneHtml: design.sceneHtml ?? null,
        aiSummary: readStringField(design.layoutMetadata, "aiSummary"),
        detectedElements: readStringArrayField(
          design.layoutMetadata,
          "detectedElements"
        ),
        modelUsed: readStringField(design.layoutMetadata, "modelUsed"),
        renderMode: design.sceneHtml ? "html-v2" : "basic-v1",
        createdAt: design.createdAt.toISOString(),
        orderCount: counts.total,
        simulatedOrderCount: counts.simulated,
        tables: design.tables.map((t) => ({
          id: t.id,
          floorDesignId: t.floorDesignId,
          tableNumber: t.tableNumber,
          code: t.code,
          label: t.label,
          zone: t.zone,
          shape: t.shape,
          seats: t.seats,
          x: t.posX,
          z: t.posZ,
          rotationDeg: t.rotationDeg,
          snapshotLabel: formatTableLabelSnapshot(
            design.version,
            t.tableNumber
          ),
        })),
      };
    });

    const nextVersion = (designs[0]?.version ?? 0) + 1;
    return { success: true, data, nextVersion };
  } catch (error: unknown) {
    console.error("listFloorPlan2Designs error:", error);
    return {
      success: false,
      data: [],
      nextVersion: 1,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mengambil daftar floor design.",
    };
  }
}

export async function saveFloorPlan2Version(
  input: SaveFloorPlan2Input
): Promise<{
  success: boolean;
  data?: FloorPlan2DesignDTO;
  error?: string;
}> {
  try {
    const parsed = saveFloorPlan2InputSchema.parse(input);
    const normalized = normalizeFloorPlan2Draft(parsed.draft);

    const saved = await db.transaction(async (tx) => {
      const [maxRow] = await tx
        .select({ maxVersion: max(floorDesigns.version) })
        .from(floorDesigns);
      const nextVersion = Number(maxRow?.maxVersion ?? 0) + 1;
      const shouldActivate = parsed.activateImmediately || nextVersion === 1;

      if (shouldActivate) {
        await tx.update(floorDesigns).set({ isActive: false });
      }

      const designName =
        parsed.name?.trim() || `Floor Design ${nextVersion}`;

      const metadata: Record<string, unknown> = {
        mode: "html-v2",
        aiSummary: normalized.summary,
        detectedElements: normalized.detectedElements,
        modelUsed: parsed.modelUsed ?? null,
      };

      const [insertedDesign] = await tx
        .insert(floorDesigns)
        .values({
          version: nextVersion,
          name: designName,
          isActive: shouldActivate,
          roomWidth: normalized.roomWidth,
          roomDepth: normalized.roomDepth,
          promptNotes: parsed.promptNotes?.trim() || null,
          sceneHtml: normalized.html,
          layoutMetadata: metadata,
        })
        .returning();

      const insertedTables = await tx
        .insert(floorTables)
        .values(
          normalized.tables.map((t) => ({
            floorDesignId: insertedDesign.id,
            tableNumber: t.tableNumber,
            code: t.code,
            label: t.label,
            zone: t.zone,
            shape: t.shape,
            seats: t.seats,
            posX: t.x,
            posZ: t.z,
            rotationDeg: t.rotationDeg,
          }))
        )
        .returning();

      insertedTables.sort((a, b) => a.tableNumber - b.tableNumber);

      const dto: FloorPlan2DesignDTO = {
        id: insertedDesign.id,
        version: insertedDesign.version,
        name: insertedDesign.name,
        isActive: insertedDesign.isActive,
        roomWidth: insertedDesign.roomWidth,
        roomDepth: insertedDesign.roomDepth,
        promptNotes: insertedDesign.promptNotes,
        sceneHtml: insertedDesign.sceneHtml ?? null,
        aiSummary: normalized.summary || null,
        detectedElements: normalized.detectedElements,
        modelUsed: parsed.modelUsed ?? null,
        renderMode: "html-v2",
        createdAt: insertedDesign.createdAt.toISOString(),
        orderCount: 0,
        simulatedOrderCount: 0,
        tables: insertedTables.map((t) => ({
          id: t.id,
          floorDesignId: t.floorDesignId,
          tableNumber: t.tableNumber,
          code: t.code,
          label: t.label,
          zone: t.zone,
          shape: t.shape,
          seats: t.seats,
          x: t.posX,
          z: t.posZ,
          rotationDeg: t.rotationDeg,
          snapshotLabel: formatTableLabelSnapshot(
            insertedDesign.version,
            t.tableNumber
          ),
        })),
      };

      return dto;
    });

    revalidatePath("/Dashboard/Floor-Plan-2");
    revalidatePath("/Dashboard/Floor-Plan");
    return { success: true, data: saved };
  } catch (error: unknown) {
    console.error("saveFloorPlan2Version error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal menyimpan versi Floor Plan 2.",
    };
  }
}
