import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export * from "./schema/catalogue";
export * from "./schema/purchase-invoice";
export * from "./schema/POS";
export * from "./schema/order-history";
export * from "./schema/inventory";
export * from "./schema/menu";
export * from "./schema/floor-plan";

