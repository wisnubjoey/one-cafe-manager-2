import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuItems, menus } from "@/db/schema/menu";
import type { MenuCategoryOption, MenuItemCardData } from "./types";

const menuItemSelectFields = {
	id: menuItems.id,
	name: menuItems.name,
	sku: menuItems.sku,
	price: menuItems.price,
	description: menuItems.description,
	imageUrl: menuItems.imageUrl,
	imageKey: menuItems.imageKey,
	menuId: menuItems.menuId,
	sortOrder: menuItems.sortOrder,
	isActive: menuItems.isActive,
	categoryName: menus.name,
};

/** Lists all non-deleted menu items joined with their category name. */
export async function listMenuItems(): Promise<MenuItemCardData[]> {
	return db
		.select(menuItemSelectFields)
		.from(menuItems)
		.leftJoin(menus, eq(menuItems.menuId, menus.id))
		.where(isNull(menuItems.deletedAt))
		.orderBy(asc(menuItems.sortOrder), asc(menuItems.name));
}

/** Lists all non-deleted menu categories for dropdowns and filters. */
export async function listMenuCategories(): Promise<MenuCategoryOption[]> {
	return db
		.select({ id: menus.id, name: menus.name })
		.from(menus)
		.where(isNull(menus.deletedAt))
		.orderBy(asc(menus.sortOrder), asc(menus.name));
}

/** Fetches a single non-deleted menu item by ID, or null if not found. */
export async function getMenuItemById(
	id: number,
): Promise<MenuItemCardData | null> {
	const [row] = await db
		.select(menuItemSelectFields)
		.from(menuItems)
		.leftJoin(menus, eq(menuItems.menuId, menus.id))
		.where(and(eq(menuItems.id, id), isNull(menuItems.deletedAt)))
		.limit(1);

	return row ?? null;
}
