"use server";

import { db } from "@/db";
import { posOrderHistory } from "@/db/schema/order-history";
import { and, desc, gte, ne, sum } from "drizzle-orm";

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
  options?: { todayOnly?: boolean },
): Promise<{
  success: boolean;
  data: OrderHistoryDTO[];
  error?: string;
}> {
  try {
    const rows = await db.query.posOrderHistory.findMany({
      with: { items: true },
      where: options?.todayOnly
        ? gte(posOrderHistory.orderedAt, startOfTodayMakassar())
        : undefined,
      orderBy: [desc(posOrderHistory.orderedAt), desc(posOrderHistory.id)],
      limit,
    });

    const data: OrderHistoryDTO[] = rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      sessionId: row.sessionId,
      deviceId: row.deviceId,
      shiftName: row.shiftName,
      orderNumber: row.orderNumber,
      tableName: row.tableName,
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
