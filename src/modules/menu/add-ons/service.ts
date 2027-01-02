import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { menuAddOns } from "@/db/schema/menu";
import type { MenuAddOnCardData } from "./types";

const menuAddOnSelectFields = {
	id: menuAddOns.id,
	name: menuAddOns.name,
	sku: menuAddOns.sku,
	price: menuAddOns.price,
	description: menuAddOns.description,
	imageUrl: menuAddOns.imageUrl,
	imageKey: menuAddOns.imageKey,
	sortOrder: menuAddOns.sortOrder,
	isActive: menuAddOns.isActive,
};

/** Lists all non-deleted menu add-ons ordered by sortOrder and name. */
export async function listMenuAddOns(): Promise<MenuAddOnCardData[]> {
	return db
		.select(menuAddOnSelectFields)
		.from(menuAddOns)
		.where(isNull(menuAddOns.deletedAt))
		.orderBy(asc(menuAddOns.sortOrder), asc(menuAddOns.name));
}

/** Fetches a single non-deleted menu add-on by ID, or null if not found. */
export async function getMenuAddOnById(
	id: number,
): Promise<MenuAddOnCardData | null> {
	const [row] = await db
		.select(menuAddOnSelectFields)
		.from(menuAddOns)
		.where(and(eq(menuAddOns.id, id), isNull(menuAddOns.deletedAt)))
		.limit(1);

	return row ?? null;
}
