"use server";

import { revalidatePath } from "next/cache";
import { and, asc, count, desc, eq, isNotNull, max, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  floorDesigns,
  floorTables,
  type FloorTableShape,
} from "@/db/schema/floor-plan";
import {
  posOrderHistory,
  posOrderHistoryItems,
} from "@/db/schema/order-history";
import {
  formatTableLabelSnapshot,
  normalizeFloorLayoutDraft,
  saveFloorDesignInputSchema,
  type SaveFloorDesignInput,
} from "./schema";

export type FloorTableDTO = {
  id: number;
  floorDesignId: number;
  tableNumber: number;
  code: string;
  label: string;
  zone: string;
  shape: FloorTableShape;
  seats: number;
  x: number;
  z: number;
  rotationDeg: number;
  snapshotLabel: string;
};

export type FloorDesignDTO = {
  id: number;
  version: number;
  name: string;
  isActive: boolean;
  roomWidth: number;
  roomDepth: number;
  promptNotes: string | null;
  aiSummary: string | null;
  createdAt: string;
  tables: FloorTableDTO[];
  orderCount: number;
  simulatedOrderCount: number;
};

export type TableAnalyticsRow = {
  floorTableId: number | null;
  tableNumber: number | null;
  code: string;
  label: string;
  zone: string;
  snapshotLabel: string;
  orderCount: number;
  simulatedCount: number;
  realCount: number;
  totalGuests: number;
  totalRevenue: number;
  sharePercent: number;
};

export type VersionAnalyticsSummary = {
  floorDesignId: number;
  version: number;
  name: string;
  isActive: boolean;
  totalOrders: number;
  simulatedOrders: number;
  realOrders: number;
  totalGuests: number;
  totalRevenue: number;
  topTable: TableAnalyticsRow | null;
  tableBreakdown: TableAnalyticsRow[];
};

export type RecentFloorOrderRow = {
  id: number;
  orderId: string;
  orderNumber: number;
  tableName: string;
  tableLabelSnapshot: string | null;
  floorDesignId: number | null;
  floorTableId: number | null;
  isSimulated: boolean;
  guestCount: number;
  grandTotal: number;
  orderedAt: string;
};

export type FloorAnalyticsPayload = {
  versions: VersionAnalyticsSummary[];
  recentOrders: RecentFloorOrderRow[];
  totalSimulatedOrders: number;
};

const SIMULATED_MENU_ITEMS = [
  { title: "Es Kopi Susu Gula Aren", price: 28000 },
  { title: "Butter Croissant", price: 25000 },
  { title: "Hot Cappuccino", price: 30000 },
  { title: "Iced Matcha Latte", price: 34000 },
  { title: "Nasi Goreng Spesial", price: 48000 },
  { title: "Truffle Fries", price: 36000 },
] as const;

function buildSimulatedItems(seed: number) {
  const first = SIMULATED_MENU_ITEMS[seed % SIMULATED_MENU_ITEMS.length];
  const second = SIMULATED_MENU_ITEMS[(seed + 2) % SIMULATED_MENU_ITEMS.length];
  const qty1 = (seed % 2) + 1;
  const items = [{ title: first.title, quantity: qty1, price: first.price }];
  if (seed % 3 !== 0) {
    items.push({ title: second.title, quantity: 1, price: second.price });
  }
  const total = items.reduce((acc, item) => acc + item.quantity * item.price, 0);
  return { items, total };
}

function readAiSummary(metadata: Record<string, unknown> | null): string | null {
  if (!metadata) return null;
  const summary = metadata.aiSummary;
  return typeof summary === "string" && summary.trim() ? summary.trim() : null;
}

export async function listFloorDesigns(): Promise<{
  success: boolean;
  data: FloorDesignDTO[];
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

    const data: FloorDesignDTO[] = designs.map((design) => {
      const counts = countMap.get(design.id) ?? { total: 0, simulated: 0 };
      return {
        id: design.id,
        version: design.version,
        name: design.name,
        isActive: design.isActive,
        roomWidth: design.roomWidth,
        roomDepth: design.roomDepth,
        promptNotes: design.promptNotes,
        aiSummary: readAiSummary(design.layoutMetadata),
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
    console.error("listFloorDesigns error:", error);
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

export async function saveFloorDesignVersion(
  input: SaveFloorDesignInput
): Promise<{
  success: boolean;
  data?: FloorDesignDTO;
  error?: string;
}> {
  try {
    const parsed = saveFloorDesignInputSchema.parse(input);
    const normalized = normalizeFloorLayoutDraft(parsed.layout);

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

      const [insertedDesign] = await tx
        .insert(floorDesigns)
        .values({
          version: nextVersion,
          name: designName,
          isActive: shouldActivate,
          roomWidth: normalized.roomWidth,
          roomDepth: normalized.roomDepth,
          promptNotes: parsed.promptNotes?.trim() || null,
          layoutMetadata: normalized.summary
            ? { aiSummary: normalized.summary }
            : null,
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

      const dto: FloorDesignDTO = {
        id: insertedDesign.id,
        version: insertedDesign.version,
        name: insertedDesign.name,
        isActive: insertedDesign.isActive,
        roomWidth: insertedDesign.roomWidth,
        roomDepth: insertedDesign.roomDepth,
        promptNotes: insertedDesign.promptNotes,
        aiSummary: readAiSummary(insertedDesign.layoutMetadata),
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

    revalidatePath("/Dashboard/Floor-Plan");
    revalidatePath("/Dashboard/Floor-Plan-2");
    return { success: true, data: saved };
  } catch (error: unknown) {
    console.error("saveFloorDesignVersion error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal menyimpan versi floor design.",
    };
  }
}

export async function activateFloorDesign(designId: number): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const existing = await db.query.floorDesigns.findFirst({
      where: eq(floorDesigns.id, designId),
    });

    if (!existing) {
      return { success: false, error: "Floor design tidak ditemukan." };
    }

    await db.transaction(async (tx) => {
      await tx.update(floorDesigns).set({ isActive: false });
      await tx
        .update(floorDesigns)
        .set({ isActive: true })
        .where(eq(floorDesigns.id, designId));
    });

    revalidatePath("/Dashboard/Floor-Plan");
    revalidatePath("/Dashboard/Floor-Plan-2");
    return { success: true };
  } catch (error: unknown) {
    console.error("activateFloorDesign error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mengaktifkan floor design.",
    };
  }
}

export async function recordSimulatedOrder(input: {
  floorDesignId: number;
  floorTableId: number;
  guestCount?: number;
  grandTotal?: number;
}): Promise<{
  success: boolean;
  snapshotLabel?: string;
  orderId?: string;
  error?: string;
}> {
  try {
    const [design, table] = await Promise.all([
      db.query.floorDesigns.findFirst({
        where: eq(floorDesigns.id, input.floorDesignId),
      }),
      db.query.floorTables.findFirst({
        where: eq(floorTables.id, input.floorTableId),
      }),
    ]);

    if (!design || !table || table.floorDesignId !== design.id) {
      return {
        success: false,
        error: "Meja atau floor design tidak valid.",
      };
    }

    const snapshotLabel = formatTableLabelSnapshot(
      design.version,
      table.tableNumber
    );
    const seed = Math.floor(Math.random() * 1000) + table.tableNumber;
    const { items, total } = buildSimulatedItems(seed);
    const grandTotal =
      typeof input.grandTotal === "number" && input.grandTotal > 0
        ? Math.trunc(input.grandTotal)
        : total;
    const guestCount =
      typeof input.guestCount === "number" && input.guestCount > 0
        ? Math.trunc(input.guestCount)
        : Math.max(1, Math.min(table.seats, (seed % table.seats) + 1));

    const now = new Date();
    const orderId = `SIM-${design.version}-${table.tableNumber}-${now.getTime()}-${Math.floor(Math.random() * 1000)}`;
    const orderNumber = Math.floor((now.getTime() % 90000) + 10000);

    await db.transaction(async (tx) => {
      await tx.insert(posOrderHistory).values({
        orderId,
        sessionId: "SIM-WEB",
        deviceId: "WEB-SIMULATOR",
        shiftName: "Simulasi Web",
        orderNumber,
        tableName: table.label,
        floorDesignId: design.id,
        floorTableId: table.id,
        tableLabelSnapshot: snapshotLabel,
        isSimulated: true,
        guestCount,
        status: "PAID",
        grandTotal,
        orderedAt: now,
        receivedAt: now,
      });

      await tx.insert(posOrderHistoryItems).values(
        items.map((item) => ({
          orderId,
          title: item.title,
          quantity: item.quantity,
          price: item.price,
        }))
      );
    });

    revalidatePath("/Dashboard/Floor-Plan");
    revalidatePath("/Dashboard/Floor-Plan-2");
    return { success: true, snapshotLabel, orderId };
  } catch (error: unknown) {
    console.error("recordSimulatedOrder error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mencatat simulasi order.",
    };
  }
}

export async function generateSimulatedOrdersBatch(
  floorDesignId: number,
  countInput = 10
): Promise<{
  success: boolean;
  created: number;
  error?: string;
}> {
  try {
    const safeCount = Math.min(30, Math.max(1, Math.trunc(countInput)));
    const design = await db.query.floorDesigns.findFirst({
      where: eq(floorDesigns.id, floorDesignId),
      with: {
        tables: {
          orderBy: [asc(floorTables.tableNumber)],
        },
      },
    });

    if (!design || design.tables.length === 0) {
      return {
        success: false,
        created: 0,
        error: "Floor design atau daftar meja tidak ditemukan.",
      };
    }

    const tables = design.tables;
    const hotspotIdx = (design.version + 1) % tables.length;
    const secondaryIdx = (design.version + 2) % tables.length;
    const nowMs = Date.now();

    await db.transaction(async (tx) => {
      for (let i = 0; i < safeCount; i++) {
        const roll = Math.random();
        let chosen = tables[i % tables.length];
        if (roll < 0.42) {
          chosen = tables[hotspotIdx];
        } else if (roll < 0.65) {
          chosen = tables[secondaryIdx];
        } else {
          chosen = tables[Math.floor(Math.random() * tables.length)];
        }

        const { items, total } = buildSimulatedItems(i + chosen.tableNumber);
        const guestCount = Math.max(
          1,
          Math.min(chosen.seats, ((i + chosen.tableNumber) % chosen.seats) + 1)
        );
        const orderedAt = new Date(nowMs - (safeCount - i) * 60_000);
        const orderId = `SIM-BATCH-${design.version}-${chosen.tableNumber}-${nowMs}-${i}`;
        const orderNumber = ((nowMs + i) % 90000) + 10000;

        await tx.insert(posOrderHistory).values({
          orderId,
          sessionId: "SIM-WEB",
          deviceId: "WEB-SIMULATOR",
          shiftName: "Simulasi Web",
          orderNumber,
          tableName: chosen.label,
          floorDesignId: design.id,
          floorTableId: chosen.id,
          tableLabelSnapshot: formatTableLabelSnapshot(
            design.version,
            chosen.tableNumber
          ),
          isSimulated: true,
          guestCount,
          status: "PAID",
          grandTotal: total,
          orderedAt,
          receivedAt: orderedAt,
        });

        await tx.insert(posOrderHistoryItems).values(
          items.map((item) => ({
            orderId,
            title: item.title,
            quantity: item.quantity,
            price: item.price,
          }))
        );
      }
    });

    revalidatePath("/Dashboard/Floor-Plan");
    revalidatePath("/Dashboard/Floor-Plan-2");
    return { success: true, created: safeCount };
  } catch (error: unknown) {
    console.error("generateSimulatedOrdersBatch error:", error);
    return {
      success: false,
      created: 0,
      error:
        error instanceof Error
          ? error.message
          : "Gagal membuat batch order simulasi.",
    };
  }
}

export async function resetSimulatedOrders(floorDesignId?: number): Promise<{
  success: boolean;
  deleted: number;
  error?: string;
}> {
  try {
    const condition =
      typeof floorDesignId === "number"
        ? and(
            eq(posOrderHistory.isSimulated, true),
            eq(posOrderHistory.floorDesignId, floorDesignId)
          )
        : eq(posOrderHistory.isSimulated, true);

    const deletedRows = await db
      .delete(posOrderHistory)
      .where(condition)
      .returning({ id: posOrderHistory.id });

    revalidatePath("/Dashboard/Floor-Plan");
    revalidatePath("/Dashboard/Floor-Plan-2");
    return { success: true, deleted: deletedRows.length };
  } catch (error: unknown) {
    console.error("resetSimulatedOrders error:", error);
    return {
      success: false,
      deleted: 0,
      error:
        error instanceof Error
          ? error.message
          : "Gagal mereset data simulasi.",
    };
  }
}

export async function getFloorAnalyticsData(): Promise<{
  success: boolean;
  data: FloorAnalyticsPayload;
  error?: string;
}> {
  try {
    const [designs, relevantOrders, [simCountRow]] = await Promise.all([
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
          id: posOrderHistory.id,
          orderId: posOrderHistory.orderId,
          orderNumber: posOrderHistory.orderNumber,
          tableName: posOrderHistory.tableName,
          tableLabelSnapshot: posOrderHistory.tableLabelSnapshot,
          floorDesignId: posOrderHistory.floorDesignId,
          floorTableId: posOrderHistory.floorTableId,
          isSimulated: posOrderHistory.isSimulated,
          guestCount: posOrderHistory.guestCount,
          grandTotal: posOrderHistory.grandTotal,
          orderedAt: posOrderHistory.orderedAt,
        })
        .from(posOrderHistory)
        .where(
          and(
            or(
              isNotNull(posOrderHistory.floorDesignId),
              isNotNull(posOrderHistory.tableLabelSnapshot)
            ),
            ne(posOrderHistory.status, "CANCELLED"),
            ne(posOrderHistory.status, "DIBATALKAN")
          )
        )
        .orderBy(desc(posOrderHistory.orderedAt), desc(posOrderHistory.id)),
      db
        .select({ value: sql<number>`count(*)` })
        .from(posOrderHistory)
        .where(eq(posOrderHistory.isSimulated, true)),
    ]);

    const ordersByDesign = new Map<number, typeof relevantOrders>();
    for (const order of relevantOrders) {
      if (!order.floorDesignId) continue;
      const list = ordersByDesign.get(order.floorDesignId) ?? [];
      list.push(order);
      ordersByDesign.set(order.floorDesignId, list);
    }

    const versions: VersionAnalyticsSummary[] = designs.map((design) => {
      const designOrders = ordersByDesign.get(design.id) ?? [];
      const totalOrders = designOrders.length;
      let simulatedOrders = 0;
      let realOrders = 0;
      let totalGuests = 0;
      let totalRevenue = 0;

      const byTableId = new Map<
        number,
        {
          orderCount: number;
          simulatedCount: number;
          realCount: number;
          totalGuests: number;
          totalRevenue: number;
        }
      >();

      for (const order of designOrders) {
        if (order.isSimulated) simulatedOrders += 1;
        else realOrders += 1;
        totalGuests += order.guestCount;
        totalRevenue += order.grandTotal;

        if (order.floorTableId) {
          const entry = byTableId.get(order.floorTableId) ?? {
            orderCount: 0,
            simulatedCount: 0,
            realCount: 0,
            totalGuests: 0,
            totalRevenue: 0,
          };
          entry.orderCount += 1;
          if (order.isSimulated) entry.simulatedCount += 1;
          else entry.realCount += 1;
          entry.totalGuests += order.guestCount;
          entry.totalRevenue += order.grandTotal;
          byTableId.set(order.floorTableId, entry);
        }
      }

      const tableBreakdown: TableAnalyticsRow[] = design.tables.map((t) => {
        const stats = byTableId.get(t.id) ?? {
          orderCount: 0,
          simulatedCount: 0,
          realCount: 0,
          totalGuests: 0,
          totalRevenue: 0,
        };
        const sharePercent =
          totalOrders > 0
            ? Math.round((stats.orderCount / totalOrders) * 1000) / 10
            : 0;

        return {
          floorTableId: t.id,
          tableNumber: t.tableNumber,
          code: t.code,
          label: t.label,
          zone: t.zone,
          snapshotLabel: formatTableLabelSnapshot(
            design.version,
            t.tableNumber
          ),
          orderCount: stats.orderCount,
          simulatedCount: stats.simulatedCount,
          realCount: stats.realCount,
          totalGuests: stats.totalGuests,
          totalRevenue: stats.totalRevenue,
          sharePercent,
        };
      });

      tableBreakdown.sort((a, b) => {
        if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
        if (b.totalRevenue !== a.totalRevenue)
          return b.totalRevenue - a.totalRevenue;
        return (a.tableNumber ?? 0) - (b.tableNumber ?? 0);
      });

      const topTable =
        tableBreakdown.length > 0 && tableBreakdown[0].orderCount > 0
          ? tableBreakdown[0]
          : null;

      return {
        floorDesignId: design.id,
        version: design.version,
        name: design.name,
        isActive: design.isActive,
        totalOrders,
        simulatedOrders,
        realOrders,
        totalGuests,
        totalRevenue,
        topTable,
        tableBreakdown,
      };
    });

    const recentOrders: RecentFloorOrderRow[] = relevantOrders
      .slice(0, 15)
      .map((row) => ({
        id: row.id,
        orderId: row.orderId,
        orderNumber: row.orderNumber,
        tableName: row.tableName,
        tableLabelSnapshot: row.tableLabelSnapshot,
        floorDesignId: row.floorDesignId,
        floorTableId: row.floorTableId,
        isSimulated: row.isSimulated,
        guestCount: row.guestCount,
        grandTotal: row.grandTotal,
        orderedAt: row.orderedAt.toISOString(),
      }));

    return {
      success: true,
      data: {
        versions,
        recentOrders,
        totalSimulatedOrders: Number(simCountRow?.value ?? 0),
      },
    };
  } catch (error: unknown) {
    console.error("getFloorAnalyticsData error:", error);
    return {
      success: false,
      data: {
        versions: [],
        recentOrders: [],
        totalSimulatedOrders: 0,
      },
      error:
        error instanceof Error
          ? error.message
          : "Gagal mengambil analitik floor plan.",
    };
  }
}
