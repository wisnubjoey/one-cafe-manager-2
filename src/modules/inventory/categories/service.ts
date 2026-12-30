import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { inventoryCategories, inventoryIngredients } from "@/db/schema/inventory";
import { InventoryError } from "../shared";
import type { CategoryFormValues, InventoryCategoryDTO } from "./types";

const DEFAULT_CATEGORIES = ["Raw Material", "Semi-Finished", "Packaging"];

export async function ensureDefaultCategories() {
	await db
		.insert(inventoryCategories)
		.values(DEFAULT_CATEGORIES.map((name) => ({ name })))
		.onConflictDoNothing({ target: inventoryCategories.name });
}

export async function listCategories(): Promise<InventoryCategoryDTO[]> {
	const [rows, counts] = await Promise.all([
		db.select().from(inventoryCategories).orderBy(asc(inventoryCategories.name)),
		db
			.select({
				categoryId: inventoryIngredients.categoryId,
				value: inventoryIngredients.id,
			})
			.from(inventoryIngredients),
	]);

	const countMap = new Map<string, number>();
	for (const row of counts) {
		if (!row.categoryId) continue;
		countMap.set(row.categoryId, (countMap.get(row.categoryId) ?? 0) + 1);
	}

	return rows.map((row) => ({
		id: row.id,
		name: row.name,
		description: row.description,
		isActive: row.isActive,
		ingredientCount: countMap.get(row.id) ?? 0,
		createdAt: row.createdAt.toISOString(),
		updatedAt: row.updatedAt.toISOString(),
	}));
}

export async function saveCategory(input: CategoryFormValues) {
	const name = input.name.trim();
	if (!name) throw new InventoryError("VALIDATION", "Category name is required");
	if (name.length > 128) throw new InventoryError("VALIDATION", "Category name is too long");

	const values = {
		name,
		description: input.description.trim() || null,
		isActive: input.isActive,
		updatedAt: new Date(),
	};

	try {
		if (input.id) {
			const [row] = await db
				.update(inventoryCategories)
				.set(values)
				.where(eq(inventoryCategories.id, input.id))
				.returning({ id: inventoryCategories.id });
			if (!row) throw new InventoryError("NOT_FOUND", "Category not found");
			return row;
		}
		const [row] = await db
			.insert(inventoryCategories)
			.values(values)
			.returning({ id: inventoryCategories.id });
		return row;
	} catch (error) {
		const message = error instanceof Error ? error.message : "";
		if (message.includes("inventory_categories_name_unique")) {
			throw new InventoryError("VALIDATION", "Category name is already used");
		}
		throw error;
	}
}

export async function deleteCategory(id: string) {
	const used = await db
		.select({ id: inventoryIngredients.id })
		.from(inventoryIngredients)
		.where(eq(inventoryIngredients.categoryId, id))
		.limit(1);
	if (used.length > 0) {
		throw new InventoryError(
			"VALIDATION",
			"This category is still used by ingredients. Deactivate it instead.",
		);
	}
	const [row] = await db
		.delete(inventoryCategories)
		.where(eq(inventoryCategories.id, id))
		.returning({ id: inventoryCategories.id });
	if (!row) throw new InventoryError("NOT_FOUND", "Category not found");
	return row;
}
