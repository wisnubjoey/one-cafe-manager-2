import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const FLOOR_TABLE_SHAPES = ["round", "square", "rect"] as const;
export type FloorTableShape = (typeof FLOOR_TABLE_SHAPES)[number];

export const floorDesigns = pgTable(
  "floor_designs",
  {
    id: serial("id").primaryKey(),
    version: integer("version").notNull().unique(),
    name: text("name").notNull(),
    isActive: boolean("is_active").default(false).notNull(),
    roomWidth: real("room_width").default(14).notNull(),
    roomDepth: real("room_depth").default(10.5).notNull(),
    promptNotes: text("prompt_notes"),
    sceneHtml: text("scene_html"),
    layoutMetadata: jsonb("layout_metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("floor_designs_is_active_idx").on(table.isActive)]
);

export const floorTables = pgTable(
  "floor_tables",
  {
    id: serial("id").primaryKey(),
    floorDesignId: integer("floor_design_id")
      .notNull()
      .references(() => floorDesigns.id, { onDelete: "cascade" }),
    tableNumber: integer("table_number").notNull(),
    code: text("code").notNull(),
    label: text("label").notNull(),
    zone: text("zone").default("Main Dining").notNull(),
    shape: text("shape").$type<FloorTableShape>().notNull(),
    seats: integer("seats").default(2).notNull(),
    posX: real("pos_x").notNull(),
    posZ: real("pos_z").notNull(),
    rotationDeg: integer("rotation_deg").default(0).notNull(),
  },
  (table) => [
    uniqueIndex("floor_tables_design_number_uidx").on(
      table.floorDesignId,
      table.tableNumber
    ),
    index("floor_tables_design_id_idx").on(table.floorDesignId),
  ]
);

export const floorDesignsRelations = relations(floorDesigns, ({ many }) => ({
  tables: many(floorTables),
}));

export const floorTablesRelations = relations(floorTables, ({ one }) => ({
  design: one(floorDesigns, {
    fields: [floorTables.floorDesignId],
    references: [floorDesigns.id],
  }),
}));

export type FloorDesign = typeof floorDesigns.$inferSelect;
export type NewFloorDesign = typeof floorDesigns.$inferInsert;
export type FloorTable = typeof floorTables.$inferSelect;
export type NewFloorTable = typeof floorTables.$inferInsert;
