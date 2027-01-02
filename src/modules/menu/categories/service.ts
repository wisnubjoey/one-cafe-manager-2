import { asc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuItems, menus } from "@/db/schema/menu";
import type { MenuCategoryListItem } from "./types";

/** Lists all non-deleted menu categories along with the count of active menu items in each. */
export async function listMenuCategoriesWithCounts(): Promise<
	MenuCategoryListItem[]
> {
	const [categoryRows, itemRows] = await Promise.all([
		db
			.select({
				id: menus.id,
				name: menus.name,
				slug: menus.slug,
				description: menus.description,
				sortOrder: menus.sortOrder,
				isActive: menus.isActive,
			})
			.from(menus)
			.where(isNull(menus.deletedAt))
			.orderBy(asc(menus.sortOrder), asc(menus.name)),
		db
			.select({ menuId: menuItems.menuId })
			.from(menuItems)
			.where(isNull(menuItems.deletedAt)),
	]);

	const itemCountByMenuId = new Map<number, number>();
	for (const row of itemRows) {
		if (row.menuId === null) continue;
		itemCountByMenuId.set(
			row.menuId,
			(itemCountByMenuId.get(row.menuId) ?? 0) + 1,
		);
	}

	return categoryRows.map((category) => ({
		...category,
		itemCount: itemCountByMenuId.get(category.id) ?? 0,
	}));
}
