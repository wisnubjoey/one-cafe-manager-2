import { relations } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

export const menus = pgTable(
	"menus",
	{
		id: serial("id").primaryKey(),
		syncId: uuid("sync_id").defaultRandom().notNull(),
		name: text("name").notNull(),
		slug: text("slug").notNull(),
		description: text("description"),
		sortOrder: integer("sort_order").default(0).notNull(),
		isActive: boolean("is_active").default(true).notNull(),
		deletedAt: timestamp("deleted_at"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	(table) => [
		uniqueIndex("menus_sync_id_unique").on(table.syncId),
		uniqueIndex("menus_slug_unique").on(table.slug),
	],
);

export const menuItems = pgTable(
	"menu_items",
	{
		id: serial("id").primaryKey(),
		syncId: uuid("sync_id").defaultRandom().notNull(),
		menuId: integer("menu_id").references(() => menus.id, {
			onDelete: "restrict",
		}),
		sku: text("sku"),
		name: text("name").notNull(),
		description: text("description"),
		imageUrl: text("image_url"),
		imageKey: text("image_key"),
		price: integer("price").default(0).notNull(),
		sortOrder: integer("sort_order").default(0).notNull(),
		isActive: boolean("is_active").default(true).notNull(),
		deletedAt: timestamp("deleted_at"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	(table) => [
		uniqueIndex("menu_items_sync_id_unique").on(table.syncId),
		uniqueIndex("menu_items_sku_unique").on(table.sku),
		index("menu_items_menu_id_idx").on(table.menuId),
		index("menu_items_is_active_idx").on(table.isActive),
	],
);

export const menusRelations = relations(menus, ({ many }) => ({
	menuItems: many(menuItems),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
	menu: one(menus, {
		fields: [menuItems.menuId],
		references: [menus.id],
	}),
}));

export const menuAddOns = pgTable(
	"menu_add_ons",
	{
		id: serial("id").primaryKey(),
		syncId: uuid("sync_id").defaultRandom().notNull(),
		sku: text("sku"),
		name: text("name").notNull(),
		description: text("description"),
		imageUrl: text("image_url"),
		imageKey: text("image_key"),
		price: integer("price").default(0).notNull(),
		sortOrder: integer("sort_order").default(0).notNull(),
		isActive: boolean("is_active").default(true).notNull(),
		deletedAt: timestamp("deleted_at"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
		updatedAt: timestamp("updated_at")
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	(table) => [
		uniqueIndex("menu_add_ons_sync_id_unique").on(table.syncId),
		uniqueIndex("menu_add_ons_sku_unique").on(table.sku),
		index("menu_add_ons_is_active_idx").on(table.isActive),
	],
);

export type Menu = typeof menus.$inferSelect;
export type NewMenu = typeof menus.$inferInsert;
export type MenuItem = typeof menuItems.$inferSelect;
export type NewMenuItem = typeof menuItems.$inferInsert;
export type MenuAddOn = typeof menuAddOns.$inferSelect;
export type NewMenuAddOn = typeof menuAddOns.$inferInsert;
