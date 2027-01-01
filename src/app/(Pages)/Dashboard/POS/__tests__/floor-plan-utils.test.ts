import { describe, expect, it } from "vitest";
import type { OrderHistoryDTO } from "../actions";
import {
  buildPosFloorPlanPayload,
  type PosFloorDesignDTO,
} from "../floor-plan-utils";

function makeDesign(overrides?: Partial<PosFloorDesignDTO>): PosFloorDesignDTO {
  return {
    id: 10,
    version: 2,
    name: "Floor Design 2",
    isActive: true,
    roomWidth: 14,
    roomDepth: 10,
    sceneHtml: "<!DOCTYPE html><html></html>",
    renderMode: "html-v2",
    createdAt: "2026-12-30T01:00:00.000Z",
    tables: [
      {
        id: 101,
        floorDesignId: 10,
        tableNumber: 1,
        code: "M-01",
        label: "Meja 01",
        zone: "Window Area",
        shape: "round",
        seats: 2,
        x: -3,
        z: -2,
        rotationDeg: 0,
        snapshotLabel: "Floor Design 2, Table 1",
      },
      {
        id: 102,
        floorDesignId: 10,
        tableNumber: 2,
        code: "M-02",
        label: "Meja 02",
        zone: "Main Dining",
        shape: "square",
        seats: 4,
        x: 0,
        z: 0,
        rotationDeg: 0,
        snapshotLabel: "Floor Design 2, Table 2",
      },
      {
        id: 103,
        floorDesignId: 10,
        tableNumber: 3,
        code: "M-03",
        label: "Meja 03",
        zone: "VIP",
        shape: "rect",
        seats: 6,
        x: 3,
        z: 2,
        rotationDeg: 90,
        snapshotLabel: "Floor Design 2, Table 3",
      },
    ],
    ...overrides,
  };
}

function makeOrder(overrides?: Partial<OrderHistoryDTO>): OrderHistoryDTO {
  return {
    id: 1,
    orderId: "ord-1",
    sessionId: "sess-1",
    deviceId: "dev-1",
    shiftName: "Shift Pagi",
    orderNumber: 1001,
    tableName: "Meja 01",
    floorDesignId: 10,
    floorTableId: 101,
    tableLabelSnapshot: "Floor Design 2, Table 1",
    guestCount: 2,
    status: "OPEN",
    grandTotal: 64000,
    orderedAt: "2026-12-30T04:00:00.000Z",
    receivedAt: "2026-12-30T04:00:01.000Z",
    items: [{ id: 1, title: "Kopi Susu", quantity: 2, price: 32000 }],
    ...overrides,
  };
}

describe("buildPosFloorPlanPayload", () => {
  it("marks tables occupied for OPEN / WAITING_VERIFICATION and available for PAID / CANCELLED", () => {
    const design = makeDesign();
    const orders: OrderHistoryDTO[] = [
      makeOrder({
        id: 1,
        orderId: "ord-open",
        floorTableId: 101,
        guestCount: 2,
        status: "OPEN",
        grandTotal: 64000,
      }),
      makeOrder({
        id: 2,
        orderId: "ord-wait",
        floorTableId: 101,
        guestCount: 1,
        status: "WAITING_VERIFICATION",
        grandTotal: 30000,
      }),
      makeOrder({
        id: 3,
        orderId: "ord-paid",
        floorTableId: 102,
        tableName: "Meja 02",
        guestCount: 4,
        status: "PAID",
        grandTotal: 150000,
      }),
      makeOrder({
        id: 4,
        orderId: "ord-cancel",
        floorTableId: 103,
        tableName: "Meja 03",
        guestCount: 3,
        status: "CANCELLED",
        grandTotal: 90000,
      }),
      makeOrder({
        id: 5,
        orderId: "ord-batal",
        floorTableId: 103,
        tableName: "Meja 03",
        guestCount: 2,
        status: "DIBATALKAN",
        grandTotal: 50000,
      }),
    ];

    const payload = buildPosFloorPlanPayload({
      activeDesign: design,
      availableDesigns: [],
      todayOrders: orders,
      fetchedAt: "2026-12-30T10:00:00.000Z",
    });

    expect(payload.counts).toEqual({
      available: 2,
      occupied: 1,
      todayOrders: 3,
    });
    expect(payload.unmatchedTodayOrders).toBe(0);
    expect(payload.orderCountByTableNumber).toEqual({
      1: 2,
      2: 1,
      3: 0,
    });

    const t1 = payload.tableStates.find((t) => t.tableNumber === 1)!;
    expect(t1.status).toBe("occupied");
    expect(t1.activeOrders).toHaveLength(2);
    expect(t1.activeGuestCount).toBe(3);
    expect(t1.activeBillTotal).toBe(94000);
    expect(t1.todayRevenue).toBe(94000);

    const t2 = payload.tableStates.find((t) => t.tableNumber === 2)!;
    expect(t2.status).toBe("available");
    expect(t2.activeOrders).toHaveLength(0);
    expect(t2.completedOrders).toHaveLength(1);
    expect(t2.todayOrderCount).toBe(1);
    expect(t2.todayRevenue).toBe(150000);

    const t3 = payload.tableStates.find((t) => t.tableNumber === 3)!;
    expect(t3.status).toBe("available");
    expect(t3.todayOrderCount).toBe(0);
  });

  it("keeps unassigned 3D orders (null) and orders from other design versions isolated", () => {
    const design = makeDesign();
    const orders: OrderHistoryDTO[] = [
      // Order that has not been assigned to a 3D seat yet (explicit null)
      makeOrder({
        id: 10,
        orderId: "ord-unassigned-3d",
        floorDesignId: null,
        floorTableId: null,
        tableLabelSnapshot: null,
        tableName: "Meja 2",
        status: "OPEN",
        grandTotal: 45000,
      }),
      // Order belonging to an older floor design version (v1 -> id 9)
      makeOrder({
        id: 11,
        orderId: "ord-old-version",
        floorDesignId: 9,
        floorTableId: 50,
        tableLabelSnapshot: "Floor Design 1, Table 3",
        tableName: "Meja 03",
        status: "OPEN",
        grandTotal: 120000,
      }),
    ];

    const payload = buildPosFloorPlanPayload({
      activeDesign: design,
      availableDesigns: [],
      todayOrders: orders,
    });

    const t2 = payload.tableStates.find((t) => t.tableNumber === 2)!;
    expect(t2.status).toBe("available");
    expect(t2.todayOrderCount).toBe(0);

    const t3 = payload.tableStates.find((t) => t.tableNumber === 3)!;
    expect(t3.status).toBe("available");
    expect(t3.todayOrderCount).toBe(0);

    expect(payload.unmatchedTodayOrders).toBe(2);
    expect(payload.counts.todayOrders).toBe(0);
  });

  it("handles null activeDesign gracefully", () => {
    const payload = buildPosFloorPlanPayload({
      activeDesign: null,
      availableDesigns: [],
      todayOrders: [makeOrder({ status: "OPEN" }), makeOrder({ id: 2, orderId: "o2", status: "CANCELLED" })],
    });

    expect(payload.activeDesign).toBeNull();
    expect(payload.tableStates).toEqual([]);
    expect(payload.counts).toEqual({
      available: 0,
      occupied: 0,
      todayOrders: 1,
    });
    expect(payload.unmatchedTodayOrders).toBe(1);
  });
});
