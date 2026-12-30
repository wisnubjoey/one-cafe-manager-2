import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { floorDesigns, floorTables } from "./floor-plan";

export const posOrderHistory = pgTable(
  "pos_order_history",
  {
    id: serial("id").primaryKey(),
    orderId: text("order_id").notNull().unique(),
    sessionId: text("session_id").notNull(),
    deviceId: text("device_id").notNull(),
    shiftName: text("shift_name").notNull(),
    orderNumber: integer("order_number").notNull(),
    tableName: text("table_name").notNull(),
    guestCount: integer("guest_count").default(0).notNull(),
    status: text("status").notNull(),
    grandTotal: integer("grand_total").default(0).notNull(),
    floorDesignId: integer("floor_design_id").references(() => floorDesigns.id, {
      onDelete: "set null",
    }),
    floorTableId: integer("floor_table_id").references(() => floorTables.id, {
      onDelete: "set null",
    }),
    tableLabelSnapshot: text("table_label_snapshot"),
    isSimulated: boolean("is_simulated").default(false).notNull(),
    orderedAt: timestamp("ordered_at").notNull(),
    receivedAt: timestamp("received_at").defaultNow().notNull(),
  },
  (table) => [
    index("pos_order_history_session_id_idx").on(table.sessionId),
    index("pos_order_history_ordered_at_idx").on(table.orderedAt),
    index("pos_order_history_floor_design_id_idx").on(table.floorDesignId),
    index("pos_order_history_floor_table_id_idx").on(table.floorTableId),
    index("pos_order_history_is_simulated_idx").on(table.isSimulated),
  ]
);

export const posOrderHistoryItems = pgTable(
  "pos_order_history_items",
  {
    id: serial("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => posOrderHistory.orderId, { onDelete: "cascade" }),
    title: text("title").notNull(),
    quantity: integer("quantity").notNull(),
    price: integer("price").default(0).notNull(),
  },
  (table) => [index("pos_order_history_items_order_id_idx").on(table.orderId)]
);

export const posOrderHistoryRelations = relations(
  posOrderHistory,
  ({ one, many }) => ({
    items: many(posOrderHistoryItems),
    floorDesign: one(floorDesigns, {
      fields: [posOrderHistory.floorDesignId],
      references: [floorDesigns.id],
    }),
    floorTable: one(floorTables, {
      fields: [posOrderHistory.floorTableId],
      references: [floorTables.id],
    }),
  })
);

export const posOrderHistoryItemsRelations = relations(
  posOrderHistoryItems,
  ({ one }) => ({
    order: one(posOrderHistory, {
      fields: [posOrderHistoryItems.orderId],
      references: [posOrderHistory.orderId],
    }),
  })
);

export type PosOrderHistory = typeof posOrderHistory.$inferSelect;
export type NewPosOrderHistory = typeof posOrderHistory.$inferInsert;
export type PosOrderHistoryItem = typeof posOrderHistoryItems.$inferSelect;
export type NewPosOrderHistoryItem = typeof posOrderHistoryItems.$inferInsert;
