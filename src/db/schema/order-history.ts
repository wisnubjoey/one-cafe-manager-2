import { relations } from "drizzle-orm";
import {
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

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
    statuas: text("status").notNull(),
    grandTotal: integer("grand_total").default(0).notNull(),
    orderedAt: timestamp("ordered_at").notNull(),
    receivedAt: timestamp("received_at").defaultNow().notNull(),
  },
  (table) => [
    index("pos_order_history_session_id_idx").on(table.sessionId),
    index("pos_order_history_ordered_at_idx").on(table.orderedAt),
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

export const posOrderHistoryRelations = relations(posOrderHistory, ({ many }) => ({
  items: many(posOrderHistoryItems),
}));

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
