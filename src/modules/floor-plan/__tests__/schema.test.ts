import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  floorDesigns,
  floorDesignsRelations,
  floorTables,
  floorTablesRelations,
} from "@/db/schema/floor-plan";
import {
  posOrderHistory,
  posOrderHistoryRelations,
} from "@/db/schema/order-history";
import { SAMPLE_FLOOR_PRESETS } from "../sample-data";
import {
  floorLayoutDraftSchema,
  formatTableLabelSnapshot,
  normalizeFloorLayoutDraft,
  resolveFloorTableMatch,
} from "../schema";

describe("floor-plan schema & domain helpers", () => {
  it("registers Drizzle tables and evaluates relations without circular errors", () => {
    expect(getTableName(floorDesigns)).toBe("floor_designs");
    expect(getTableName(floorTables)).toBe("floor_tables");
    expect(getTableName(posOrderHistory)).toBe("pos_order_history");
    expect(floorDesignsRelations).toBeDefined();
    expect(floorTablesRelations).toBeDefined();
    expect(posOrderHistoryRelations).toBeDefined();
  });

  it("formats table_label_snapshot consistently", () => {
    expect(formatTableLabelSnapshot(1, 3)).toBe("Floor Design 1, Table 3");
    expect(formatTableLabelSnapshot(2, 4)).toBe("Floor Design 2, Table 4");
  });

  it("normalizes duplicates, defaults, rotations, and out-of-bounds coordinates", () => {
    const normalized = normalizeFloorLayoutDraft({
      roomWidth: 12,
      roomDepth: 10,
      summary: "  Test layout  ",
      tables: [
        {
          tableNumber: 3,
          shape: "square",
          seats: 4,
          x: 99,
          z: -99,
          rotationDeg: -90,
        },
        {
          tableNumber: 3,
          shape: "rect",
          seats: 6,
          x: -2,
          z: 1,
          rotationDeg: 450,
        },
      ],
    });

    expect(normalized.summary).toBe("Test layout");
    expect(normalized.tables).toHaveLength(2);
    expect(normalized.tables[0]).toMatchObject({
      tableNumber: 1,
      code: "M-01",
      label: "Meja 01",
      zone: "Main Dining",
      rotationDeg: 90,
      x: -2,
      z: 1,
    });
    expect(normalized.tables[1]).toMatchObject({
      tableNumber: 3,
      code: "M-03",
      label: "Meja 03",
      zone: "Main Dining",
      rotationDeg: 270,
    });
    expect(normalized.tables[1].x).toBeLessThanOrEqual(5);
    expect(normalized.tables[1].z).toBeGreaterThanOrEqual(-4);
  });

  it("resolves table matches by id, code, label, or natural table number", () => {
    const tables = [
      { id: 101, tableNumber: 1, code: "M-01", label: "Meja 01" },
      { id: 103, tableNumber: 3, code: "M-03", label: "Meja 03" },
    ];

    expect(resolveFloorTableMatch(tables, { floorTableId: 103 })?.id).toBe(103);
    expect(resolveFloorTableMatch(tables, { tableName: "m-03" })?.id).toBe(103);
    expect(resolveFloorTableMatch(tables, { tableName: "Meja 01" })?.id).toBe(101);
    expect(resolveFloorTableMatch(tables, { tableName: "Table 3" })?.id).toBe(103);
    expect(resolveFloorTableMatch(tables, { tableName: "table 03" })?.id).toBe(103);
    expect(resolveFloorTableMatch(tables, { tableName: "3" })?.id).toBe(103);
    expect(
      resolveFloorTableMatch(tables, { tableName: "Floor Design 1, Table 3" })?.id
    ).toBe(103);
    expect(resolveFloorTableMatch(tables, { tableName: "-" })).toBeNull();
    expect(resolveFloorTableMatch(tables, { tableName: "Table 99" })).toBeNull();
  });

  it("validates all sample presets against floorLayoutDraftSchema", () => {
    expect(SAMPLE_FLOOR_PRESETS.length).toBeGreaterThanOrEqual(2);
    for (const preset of SAMPLE_FLOOR_PRESETS) {
      const parsed = floorLayoutDraftSchema.safeParse(preset.layout);
      expect(parsed.success).toBe(true);
    }
  });
});
