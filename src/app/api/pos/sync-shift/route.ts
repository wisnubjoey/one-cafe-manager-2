import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { posOfflineLogs, posShiftLogs } from "@/db/schema/POS";
import { posOrderHistory, posOrderHistoryItems } from "@/db/schema/order-history";
import { floorDesigns, floorTables } from "@/db/schema/floor-plan";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  formatTableLabelSnapshot,
  resolveFloorTableMatch,
} from "@/modules/floor-plan/schema";

function parseOpenedAt(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value < 1e12 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const trimmed = value.trim();
    const numeric = Number(trimmed);
    if (!Number.isNaN(numeric) && /^\d+$/.test(trimmed)) {
      const ms = numeric < 1e12 ? numeric * 1000 : numeric;
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function parseInteger(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  if (typeof value === "string" && value.trim() !== "") {
    const numeric = Number(value.trim());
    if (Number.isFinite(numeric)) return Math.trunc(numeric);
  }
  return fallback;
}

type NormalizedOrderItem = {
  title: string;
  quantity: number;
  price: number;
};

type NormalizedOrder = {
  orderId: string;
  orderNumber: number;
  tableName: string;
  hasExplicitFloorFields: boolean;
  floorDesignId: number | null;
  floorTableId: number | null;
  tableLabelSnapshot: string | null;
  guestCount: number;
  status: string;
  grandTotal: number;
  orderedAt: Date;
  items: NormalizedOrderItem[];
};

function normalizeOrders(raw: unknown): NormalizedOrder[] {
  if (!Array.isArray(raw)) return [];

  const orders: NormalizedOrder[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const order = entry as Record<string, unknown>;

    const orderId = typeof order.orderId === "string" ? order.orderId.trim() : "";
    if (!orderId) continue;

    const orderedAt = parseOpenedAt(order.createdAt);
    if (!orderedAt) continue;

    const status =
      typeof order.status === "string" && order.status.trim() !== ""
        ? order.status.trim().toUpperCase()
        : "OPEN";

    const tableName =
      typeof order.tableName === "string" && order.tableName.trim() !== ""
        ? order.tableName.trim()
        : "-";

    const itemsRaw = Array.isArray(order.items) ? order.items : [];
    const items: NormalizedOrderItem[] = [];
    for (const itemEntry of itemsRaw) {
      if (!itemEntry || typeof itemEntry !== "object") continue;
      const item = itemEntry as Record<string, unknown>;
      const title =
        typeof item.title === "string" && item.title.trim() !== ""
          ? item.title.trim()
          : "Item";
      const quantity = Math.max(1, parseInteger(item.quantity, 1));
      const price = Math.max(
        0,
        parseInteger(item.price ?? item.unitPrice, 0),
      );
      items.push({ title, quantity, price });
    }

    const hasExplicitFloorFields =
      Object.prototype.hasOwnProperty.call(order, "floorTableId") ||
      Object.prototype.hasOwnProperty.call(order, "floorDesignId");
    const parsedFloorDesignId = parseInteger(order.floorDesignId, 0);
    const parsedFloorTableId = parseInteger(order.floorTableId, 0);
    const parsedSnapshot =
      typeof order.tableLabelSnapshot === "string" &&
      order.tableLabelSnapshot.trim() !== ""
        ? order.tableLabelSnapshot.trim().slice(0, 120)
        : null;

    orders.push({
      orderId,
      orderNumber: parseInteger(order.orderNumber, 0),
      tableName,
      hasExplicitFloorFields,
      floorDesignId: parsedFloorDesignId > 0 ? parsedFloorDesignId : null,
      floorTableId: parsedFloorTableId > 0 ? parsedFloorTableId : null,
      tableLabelSnapshot: parsedSnapshot,
      guestCount: Math.max(0, parseInteger(order.guestCount, 0)),
      status,
      grandTotal: Math.max(0, parseInteger(order.grandTotal, 0)),
      orderedAt,
      items,
    });
  }

  return orders;
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = request.headers.get("x-api-key");
    const expectedApiKey = process.env.POS_API_KEY || "pos-secret-123";

    if (apiKey !== expectedApiKey) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Invalid or missing x-api-key",
        },
        { status: 401 }
      );
    }

    let body: {
      sessionId?: unknown;
      shiftName?: unknown;
      openedAt?: unknown;
      deviceId?: unknown;
      status?: unknown;
      reason?: unknown;
      orders?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON body",
        },
        { status: 400 }
      );
    }

    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const shiftName =
      typeof body.shiftName === "string" ? body.shiftName.trim() : "";
    const deviceId =
      typeof body.deviceId === "string" ? body.deviceId.trim() : "";
    const openedAtDate = parseOpenedAt(body.openedAt);

    if (!sessionId || !deviceId) {
      return NextResponse.json(
        {
          success: false,
          message: "Field sessionId dan deviceId wajib diisi",
        },
        { status: 400 }
      );
    }

    let resolvedShiftName = shiftName;
    let resolvedOpenedAt = openedAtDate;

    if (!resolvedShiftName || !resolvedOpenedAt) {
      const existing = await db
        .select()
        .from(posShiftLogs)
        .where(eq(posShiftLogs.sessionId, sessionId))
        .limit(1);

      if (existing.length > 0) {
        resolvedShiftName = resolvedShiftName || existing[0].shiftName;
        resolvedOpenedAt = resolvedOpenedAt || existing[0].openedAt;
      }
    }

    if (!resolvedShiftName || !resolvedOpenedAt) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Field shiftName dan openedAt wajib diisi untuk registrasi sesi shift baru",
        },
        { status: 400 }
      );
    }

    const rawStatus =
      typeof body.status === "string"
        ? body.status.trim().toUpperCase()
        : "ONLINE";
    const normalizedStatus = rawStatus === "OFFLINE" ? "OFFLINE" : "ONLINE";
    const reasonText =
      typeof body.reason === "string" && body.reason.trim() !== ""
        ? body.reason.trim()
        : "Perangkat melaporkan status Offline";

    const now = new Date();

    if (normalizedStatus === "OFFLINE") {
      await db
        .insert(posShiftLogs)
        .values({
          sessionId,
          shiftName: resolvedShiftName,
          openedAt: resolvedOpenedAt,
          deviceId,
          status: "OFFLINE",
          lastSeenAt: now,
          offlineAt: now,
        })
        .onConflictDoUpdate({
          target: posShiftLogs.sessionId,
          set: {
            shiftName: resolvedShiftName,
            deviceId,
            status: "OFFLINE",
            lastSeenAt: now,
            offlineAt: now,
          },
        });

      const activeOfflineLogs = await db
        .select({ id: posOfflineLogs.id })
        .from(posOfflineLogs)
        .where(
          and(
            eq(posOfflineLogs.sessionId, sessionId),
            isNull(posOfflineLogs.reconnectedAt)
          )
        )
        .limit(1);

      if (activeOfflineLogs.length === 0) {
        await db.insert(posOfflineLogs).values({
          sessionId,
          deviceId,
          shiftName: resolvedShiftName,
          offlineAt: now,
          reason: reasonText,
        });
      }
    } else {
      await db
        .insert(posShiftLogs)
        .values({
          sessionId,
          shiftName: resolvedShiftName,
          openedAt: resolvedOpenedAt,
          deviceId,
          status: "ONLINE",
          lastSeenAt: now,
          offlineAt: null,
        })
        .onConflictDoUpdate({
          target: posShiftLogs.sessionId,
          set: {
            shiftName: resolvedShiftName,
            deviceId,
            status: "ONLINE",
            lastSeenAt: now,
            offlineAt: null,
          },
        });

      await db
        .update(posOfflineLogs)
        .set({ reconnectedAt: now })
        .where(
          and(
            eq(posOfflineLogs.sessionId, sessionId),
            isNull(posOfflineLogs.reconnectedAt)
          )
        );
    }

    const orders = normalizeOrders(body.orders);
    if (orders.length > 0) {
      const explicitTableIds = Array.from(
        new Set(
          orders
            .map((o) => o.floorTableId)
            .filter((id): id is number => id !== null && id > 0)
        )
      );
      const orderIds = orders.map((o) => o.orderId);

      const [activeDesign, explicitTables, existingOrderRows] =
        await Promise.all([
          db.query.floorDesigns.findFirst({
            where: eq(floorDesigns.isActive, true),
            with: {
              tables: {
                orderBy: [asc(floorTables.tableNumber)],
              },
            },
          }),
          explicitTableIds.length > 0
            ? db.query.floorTables.findMany({
                where: inArray(floorTables.id, explicitTableIds),
                with: {
                  design: {
                    columns: {
                      id: true,
                      version: true,
                    },
                  },
                },
              })
            : Promise.resolve([]),
          db
            .select({
              orderId: posOrderHistory.orderId,
              floorDesignId: posOrderHistory.floorDesignId,
              floorTableId: posOrderHistory.floorTableId,
              tableLabelSnapshot: posOrderHistory.tableLabelSnapshot,
            })
            .from(posOrderHistory)
            .where(inArray(posOrderHistory.orderId, orderIds)),
        ]);

      const explicitTableById = new Map(explicitTables.map((t) => [t.id, t]));
      const existingOrderById = new Map(
        existingOrderRows.map((row) => [row.orderId, row])
      );

      await db.transaction(async (tx) => {
        for (const order of orders) {
          let floorDesignId: number | null = null;
          let floorTableId: number | null = null;
          let tableLabelSnapshot: string | null = null;

          if (order.hasExplicitFloorFields) {
            // Respect explicit 3D seat assignment (or explicit null) from POS client.
            if (order.floorTableId !== null) {
              const tableRecord = explicitTableById.get(order.floorTableId);
              if (tableRecord) {
                floorDesignId = tableRecord.floorDesignId;
                floorTableId = tableRecord.id;
                tableLabelSnapshot =
                  order.tableLabelSnapshot ??
                  formatTableLabelSnapshot(
                    tableRecord.design.version,
                    tableRecord.tableNumber
                  );
              } else {
                tableLabelSnapshot = order.tableLabelSnapshot;
              }
            }
          } else {
            const existingOrder = existingOrderById.get(order.orderId);
            if (
              existingOrder &&
              (existingOrder.floorDesignId !== null ||
                existingOrder.tableLabelSnapshot !== null)
            ) {
              // Preserve historical floor assignment on legacy 200-order re-syncs.
              floorDesignId = existingOrder.floorDesignId;
              floorTableId = existingOrder.floorTableId;
              tableLabelSnapshot = existingOrder.tableLabelSnapshot;
            } else {
              const matchedTable = activeDesign
                ? resolveFloorTableMatch(activeDesign.tables, {
                    tableName: order.tableName,
                  })
                : null;
              floorDesignId =
                activeDesign && matchedTable ? activeDesign.id : null;
              floorTableId = matchedTable ? matchedTable.id : null;
              tableLabelSnapshot =
                activeDesign && matchedTable
                  ? formatTableLabelSnapshot(
                      activeDesign.version,
                      matchedTable.tableNumber
                    )
                  : null;
            }
          }

          await tx
            .insert(posOrderHistory)
            .values({
              orderId: order.orderId,
              sessionId,
              deviceId,
              shiftName: resolvedShiftName!,
              orderNumber: order.orderNumber,
              tableName: order.tableName,
              floorDesignId,
              floorTableId,
              tableLabelSnapshot,
              isSimulated: false,
              guestCount: order.guestCount,
              status: order.status,
              grandTotal: order.grandTotal,
              orderedAt: order.orderedAt,
              receivedAt: now,
            })
            .onConflictDoUpdate({
              target: posOrderHistory.orderId,
              set: {
                sessionId,
                deviceId,
                shiftName: resolvedShiftName!,
                orderNumber: order.orderNumber,
                tableName: order.tableName,
                floorDesignId,
                floorTableId,
                tableLabelSnapshot,
                isSimulated: false,
                guestCount: order.guestCount,
                status: order.status,
                grandTotal: order.grandTotal,
                orderedAt: order.orderedAt,
                receivedAt: now,
              },
            });

          await tx
            .delete(posOrderHistoryItems)
            .where(eq(posOrderHistoryItems.orderId, order.orderId));

          if (order.items.length > 0) {
            await tx.insert(posOrderHistoryItems).values(
              order.items.map((item) => ({
                orderId: order.orderId,
                title: item.title,
                quantity: item.quantity,
                price: item.price,
              }))
            );
          }
        }
      });
    }

    revalidatePath("/POS");
    revalidatePath("/Dashboard/POS");
    revalidatePath("/Dashboard/Floor-Plan-2");
    revalidatePath("/Dashboard/Menu/Items");

    return NextResponse.json(
      {
        success: true,
        message: "Shift synced",
        status: normalizedStatus,
        ordersProcessed: orders.length,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("POST /api/pos/sync-shift error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to sync shift";
    return NextResponse.json(
      {
        success: false,
        message,
      },
      { status: 500 }
    );
  }
}
