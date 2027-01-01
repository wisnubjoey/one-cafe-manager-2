"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { floorDesigns, floorTables } from "@/db/schema/floor-plan";
import {
  posOrderHistory,
  posOrderHistoryItems,
} from "@/db/schema/order-history";
import { activateFloorDesign } from "@/modules/floor-plan/actions";
import { formatTableLabelSnapshot } from "@/modules/floor-plan/schema";
import { and, asc, count, desc, eq, gte, ne, sql, sum } from "drizzle-orm";
import {
  buildPosFloorPlanPayload,
  type PosFloorDesignDTO,
  type PosFloorDesignSummaryDTO,
  type PosFloorPlanPayload,
} from "./floor-plan-utils";

export type OrderHistoryItemDTO = {
  id: number;
  title: string;
  quantity: number;
  price: number;
};

export type OrderHistoryDTO = {
  id: number;
  orderId: string;
  sessionId: string;
  deviceId: string;
  shiftName: string;
  orderNumber: number;
  tableName: string;
  floorDesignId: number | null;
  floorTableId: number | null;
  tableLabelSnapshot: string | null;
  guestCount: number;
  status: string;
  grandTotal: number;
  orderedAt: string;
  receivedAt: string;
  items: OrderHistoryItemDTO[];
};

function startOfTodayMakassar() {
  const offsetMs = 8 * 60 * 60 * 1000;
  const now = new Date();
  const shifted = new Date(now.getTime() + offsetMs);
  return new Date(
    Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate(),
    ) - offsetMs,
  );
}

export async function getOrderHistory(
  limit = 10,
  options?: { todayOnly?: boolean; offset?: number },
): Promise<{
  success: boolean;
  data: OrderHistoryDTO[];
  error?: string;
}> {
  try {
    const rows = await db.query.posOrderHistory.findMany({
      with: { items: true },
      where: options?.todayOnly
        ? and(
            eq(posOrderHistory.isSimulated, false),
            gte(posOrderHistory.orderedAt, startOfTodayMakassar()),
          )
        : eq(posOrderHistory.isSimulated, false),
      orderBy: [desc(posOrderHistory.orderedAt), desc(posOrderHistory.id)],
      limit,
      offset: options?.offset ?? 0,
    });

    const data: OrderHistoryDTO[] = rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      sessionId: row.sessionId,
      deviceId: row.deviceId,
      shiftName: row.shiftName,
      orderNumber: row.orderNumber,
      tableName: row.tableName,
      floorDesignId: row.floorDesignId ?? null,
      floorTableId: row.floorTableId ?? null,
      tableLabelSnapshot: row.tableLabelSnapshot ?? null,
      guestCount: row.guestCount,
      status: row.status,
      grandTotal: row.grandTotal,
      orderedAt: row.orderedAt.toISOString(),
      receivedAt: row.receivedAt.toISOString(),
      items: row.items.map((item) => ({
        id: item.id,
        title: item.title,
        quantity: item.quantity,
        price: item.price,
      })),
    }));

    return { success: true, data };
  } catch (error: unknown) {
    console.error("Failed to fetch order history:", error);
    const message =
      error instanceof Error ? error.message : "Gagal mengambil order history";
    return { success: false, data: [], error: message };
  }
}

export async function getOrderHistoryMeta(): Promise<{
  success: boolean;
  totalOrders: number;
  totalItems: number;
  paidOrders: number;
  error?: string;
}> {
  try {
    const [ordersRow] = await db
      .select({ value: count() })
      .from(posOrderHistory)
      .where(eq(posOrderHistory.isSimulated, false));
    const [paidRow] = await db
      .select({ value: count() })
      .from(posOrderHistory)
      .where(
        and(
          eq(posOrderHistory.isSimulated, false),
          eq(posOrderHistory.status, "PAID"),
        ),
      );
    const [itemsRow] = await db
      .select({ value: sum(posOrderHistoryItems.quantity) })
      .from(posOrderHistoryItems)
      .innerJoin(
        posOrderHistory,
        eq(posOrderHistoryItems.orderId, posOrderHistory.orderId),
      )
      .where(eq(posOrderHistory.isSimulated, false));

    return {
      success: true,
      totalOrders: Number(ordersRow?.value ?? 0),
      totalItems: Number(itemsRow?.value ?? 0),
      paidOrders: Number(paidRow?.value ?? 0),
    };
  } catch (error: unknown) {
    console.error("Failed to fetch order history meta:", error);
    const message =
      error instanceof Error ? error.message : "Gagal mengambil ringkasan order";
    return {
      success: false,
      totalOrders: 0,
      totalItems: 0,
      paidOrders: 0,
      error: message,
    };
  }
}

export async function getTodayOmzet(): Promise<{
  success: boolean;
  total: number;
  error?: string;
}> {
  try {
    const [row] = await db
      .select({ total: sum(posOrderHistory.grandTotal) })
      .from(posOrderHistory)
      .where(
        and(
          eq(posOrderHistory.isSimulated, false),
          gte(posOrderHistory.orderedAt, startOfTodayMakassar()),
          ne(posOrderHistory.status, "CANCELLED"),
          ne(posOrderHistory.status, "DIBATALKAN"),
        ),
      );

    return { success: true, total: Number(row?.total ?? 0) };
  } catch (error: unknown) {
    console.error("Failed to fetch today omzet:", error);
    const message =
      error instanceof Error ? error.message : "Gagal mengambil total omzet";
    return { success: false, total: 0, error: message };
  }
}

export async function getPosFloorPlanData(): Promise<{
  success: boolean;
  data: PosFloorPlanPayload;
  error?: string;
}> {
  try {
    const [activeRow, summaryRows, tableCountRows, todayOrdersRows] =
      await Promise.all([
        db.query.floorDesigns.findFirst({
          where: eq(floorDesigns.isActive, true),
          with: {
            tables: {
              orderBy: [asc(floorTables.tableNumber)],
            },
          },
        }),
        db
          .select({
            id: floorDesigns.id,
            version: floorDesigns.version,
            name: floorDesigns.name,
            isActive: floorDesigns.isActive,
            hasSceneHtml: sql<boolean>`${floorDesigns.sceneHtml} is not null`,
            createdAt: floorDesigns.createdAt,
          })
          .from(floorDesigns)
          .orderBy(desc(floorDesigns.version)),
        db
          .select({
            floorDesignId: floorTables.floorDesignId,
            total: count(),
          })
          .from(floorTables)
          .groupBy(floorTables.floorDesignId),
        db.query.posOrderHistory.findMany({
          with: { items: true },
          where: and(
            eq(posOrderHistory.isSimulated, false),
            gte(posOrderHistory.orderedAt, startOfTodayMakassar())
          ),
          orderBy: [desc(posOrderHistory.orderedAt), desc(posOrderHistory.id)],
        }),
      ]);

    const tableCountMap = new Map<number, number>();
    for (const row of tableCountRows) {
      tableCountMap.set(row.floorDesignId, Number(row.total ?? 0));
    }

    const availableDesigns: PosFloorDesignSummaryDTO[] = summaryRows.map(
      (row) => ({
        id: row.id,
        version: row.version,
        name: row.name,
        isActive: row.isActive,
        renderMode: row.hasSceneHtml ? "html-v2" : "basic-v1",
        tableCount: tableCountMap.get(row.id) ?? 0,
        createdAt: row.createdAt.toISOString(),
      })
    );

    const activeDesign: PosFloorDesignDTO | null = activeRow
      ? {
          id: activeRow.id,
          version: activeRow.version,
          name: activeRow.name,
          isActive: activeRow.isActive,
          roomWidth: activeRow.roomWidth,
          roomDepth: activeRow.roomDepth,
          sceneHtml: activeRow.sceneHtml ?? null,
          renderMode: activeRow.sceneHtml ? "html-v2" : "basic-v1",
          createdAt: activeRow.createdAt.toISOString(),
          tables: activeRow.tables.map((t) => ({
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
              activeRow.version,
              t.tableNumber
            ),
          })),
        }
      : null;

    const todayOrders: OrderHistoryDTO[] = todayOrdersRows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      sessionId: row.sessionId,
      deviceId: row.deviceId,
      shiftName: row.shiftName,
      orderNumber: row.orderNumber,
      tableName: row.tableName,
      floorDesignId: row.floorDesignId ?? null,
      floorTableId: row.floorTableId ?? null,
      tableLabelSnapshot: row.tableLabelSnapshot ?? null,
      guestCount: row.guestCount,
      status: row.status,
      grandTotal: row.grandTotal,
      orderedAt: row.orderedAt.toISOString(),
      receivedAt: row.receivedAt.toISOString(),
      items: row.items.map((item) => ({
        id: item.id,
        title: item.title,
        quantity: item.quantity,
        price: item.price,
      })),
    }));

    return {
      success: true,
      data: buildPosFloorPlanPayload({
        activeDesign,
        availableDesigns,
        todayOrders,
      }),
    };
  } catch (error: unknown) {
    console.error("Failed to fetch POS floor plan data:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil floor plan POS";
    return {
      success: false,
      data: buildPosFloorPlanPayload({
        activeDesign: null,
        availableDesigns: [],
        todayOrders: [],
      }),
      error: message,
    };
  }
}

export async function syncPosFloorPlan(targetDesignId?: number): Promise<{
  success: boolean;
  data?: PosFloorPlanPayload;
  error?: string;
}> {
  try {
    if (
      typeof targetDesignId === "number" &&
      Number.isInteger(targetDesignId) &&
      targetDesignId > 0
    ) {
      const activation = await activateFloorDesign(targetDesignId);
      if (!activation.success) {
        return {
          success: false,
          error: activation.error ?? "Gagal menyamakan versi floor plan.",
        };
      }
    }

    revalidatePath("/Dashboard/POS");
    const latest = await getPosFloorPlanData();
    if (!latest.success) {
      return {
        success: false,
        error: latest.error ?? "Gagal menyinkronkan floor plan POS.",
      };
    }

    return { success: true, data: latest.data };
  } catch (error: unknown) {
    console.error("Failed to sync POS floor plan:", error);
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menyinkronkan floor plan POS";
    return { success: false, error: message };
  }
}
