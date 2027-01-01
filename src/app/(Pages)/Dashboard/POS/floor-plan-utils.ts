import type { FloorTableDTO } from "@/modules/floor-plan/actions";
import { formatTableLabelSnapshot } from "@/modules/floor-plan/schema";
import type { OrderHistoryDTO } from "./actions";

export type PosFloorDesignSummaryDTO = {
  id: number;
  version: number;
  name: string;
  isActive: boolean;
  renderMode: "html-v2" | "basic-v1";
  tableCount: number;
  createdAt: string;
};

export type PosFloorDesignDTO = {
  id: number;
  version: number;
  name: string;
  isActive: boolean;
  roomWidth: number;
  roomDepth: number;
  sceneHtml: string | null;
  renderMode: "html-v2" | "basic-v1";
  createdAt: string;
  tables: FloorTableDTO[];
};

export type PosTableStatus = "available" | "occupied";

export type PosTableLiveState = FloorTableDTO & {
  status: PosTableStatus;
  activeOrders: OrderHistoryDTO[];
  completedOrders: OrderHistoryDTO[];
  todayOrderCount: number;
  activeGuestCount: number;
  activeBillTotal: number;
  todayRevenue: number;
};

export type PosFloorPlanPayload = {
  activeDesign: PosFloorDesignDTO | null;
  availableDesigns: PosFloorDesignSummaryDTO[];
  tableStates: PosTableLiveState[];
  orderCountByTableNumber: Record<number, number>;
  counts: {
    available: number;
    occupied: number;
    todayOrders: number;
  };
  unmatchedTodayOrders: number;
  fetchedAt: string;
};

const CANCELLED_STATUSES = new Set(["CANCELLED", "DIBATALKAN"]);
const ACTIVE_STATUSES = new Set(["OPEN", "WAITING_VERIFICATION"]);

export function buildPosFloorPlanPayload(input: {
  activeDesign: PosFloorDesignDTO | null;
  availableDesigns: PosFloorDesignSummaryDTO[];
  todayOrders: OrderHistoryDTO[];
  fetchedAt?: string;
}): PosFloorPlanPayload {
  const fetchedAt = input.fetchedAt ?? new Date().toISOString();
  const nonCancelledOrders = input.todayOrders.filter(
    (order) => !CANCELLED_STATUSES.has(order.status.trim().toUpperCase())
  );

  if (!input.activeDesign) {
    return {
      activeDesign: null,
      availableDesigns: input.availableDesigns,
      tableStates: [],
      orderCountByTableNumber: {},
      counts: {
        available: 0,
        occupied: 0,
        todayOrders: nonCancelledOrders.length,
      },
      unmatchedTodayOrders: nonCancelledOrders.length,
      fetchedAt,
    };
  }

  const activeDesign = input.activeDesign;
  const ordersByTableId = new Map<number, OrderHistoryDTO[]>();
  let unmatchedTodayOrders = 0;

  for (const order of nonCancelledOrders) {
    if (
      order.floorDesignId !== activeDesign.id ||
      typeof order.floorTableId !== "number" ||
      order.floorTableId <= 0
    ) {
      unmatchedTodayOrders += 1;
      continue;
    }

    const matchedTable = activeDesign.tables.find(
      (t) => t.id === order.floorTableId
    );

    if (!matchedTable) {
      unmatchedTodayOrders += 1;
      continue;
    }

    const list = ordersByTableId.get(matchedTable.id) ?? [];
    list.push(order);
    ordersByTableId.set(matchedTable.id, list);
  }

  const sortedTables = [...activeDesign.tables].sort(
    (a, b) => a.tableNumber - b.tableNumber
  );

  const orderCountByTableNumber: Record<number, number> = {};
  let availableCount = 0;
  let occupiedCount = 0;
  let matchedOrderCount = 0;

  const tableStates: PosTableLiveState[] = sortedTables.map((table) => {
    const matchedOrders = ordersByTableId.get(table.id) ?? [];
    const activeOrders: OrderHistoryDTO[] = [];
    const completedOrders: OrderHistoryDTO[] = [];

    for (const order of matchedOrders) {
      if (ACTIVE_STATUSES.has(order.status.trim().toUpperCase())) {
        activeOrders.push(order);
      } else {
        completedOrders.push(order);
      }
    }

    const status: PosTableStatus =
      activeOrders.length > 0 ? "occupied" : "available";
    if (status === "occupied") {
      occupiedCount += 1;
    } else {
      availableCount += 1;
    }

    const todayOrderCount = activeOrders.length + completedOrders.length;
    matchedOrderCount += todayOrderCount;
    orderCountByTableNumber[table.tableNumber] = todayOrderCount;

    const activeGuestCount = activeOrders.reduce(
      (sum, o) => sum + o.guestCount,
      0
    );
    const activeBillTotal = activeOrders.reduce(
      (sum, o) => sum + o.grandTotal,
      0
    );
    const todayRevenue = matchedOrders.reduce(
      (sum, o) => sum + o.grandTotal,
      0
    );

    return {
      ...table,
      snapshotLabel: formatTableLabelSnapshot(
        activeDesign.version,
        table.tableNumber
      ),
      status,
      activeOrders,
      completedOrders,
      todayOrderCount,
      activeGuestCount,
      activeBillTotal,
      todayRevenue,
    };
  });

  return {
    activeDesign,
    availableDesigns: input.availableDesigns,
    tableStates,
    orderCountByTableNumber,
    counts: {
      available: availableCount,
      occupied: occupiedCount,
      todayOrders: matchedOrderCount,
    },
    unmatchedTodayOrders,
    fetchedAt,
  };
}
