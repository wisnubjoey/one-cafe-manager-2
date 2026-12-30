import { and, desc, eq, gte, lte, sum } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryIngredients,
	inventoryStockMovements,
} from "@/db/schema/inventory";
import {
	computeLineCost,
	InventoryError,
	parseLocaleNumber,
	toMoneyString,
	toStockString,
	toUnitCostString,
	wasteInputSchema,
} from "../shared";
import type { WasteRowDTO } from "./types";

export async function recordWaste(input: unknown) {
	const parsed = wasteInputSchema.parse(input);

	return await db.transaction(async (tx) => {
		const [ingredient] = await tx
			.select()
			.from(inventoryIngredients)
			.where(eq(inventoryIngredients.id, parsed.ingredientId))
			.for("update");

		if (!ingredient) throw new InventoryError("NOT_FOUND", "Ingredient not found");
		if (!ingredient.isActive) {
			throw new InventoryError("VALIDATION", "Ingredient is inactive");
		}

		const qtyBase = parseLocaleNumber(parsed.qtyBase);
		const currentStock = parseLocaleNumber(ingredient.currentStock);
		const avgCost = parseLocaleNumber(ingredient.averageCostPerBaseUnit);

		if (qtyBase.gt(currentStock)) {
			throw new InventoryError(
				"INSUFFICIENT_STOCK",
				`Not enough stock. Current stock is ${toStockString(currentStock)} ${ingredient.baseUnit}`,
			);
		}

		const nextStock = currentStock.minus(qtyBase);
		const totalCost = computeLineCost(qtyBase, avgCost);

		await tx
			.update(inventoryIngredients)
			.set({
				currentStock: toStockString(nextStock),
				updatedAt: new Date(),
			})
			.where(eq(inventoryIngredients.id, ingredient.id));

		const [movement] = await tx
			.insert(inventoryStockMovements)
			.values({
				ingredientId: ingredient.id,
				movementType: "WASTE",
				inputQty: toStockString(qtyBase),
				inputUnitName: ingredient.baseUnit,
				purchaseUnitId: null,
				conversionFactorSnapshot: "1.0000",
				baseQtyDelta: toStockString(qtyBase.neg()),
				totalCost: toMoneyString(totalCost),
				unitCostSnapshot: toUnitCostString(avgCost),
				stockBefore: toStockString(currentStock),
				stockAfter: toStockString(nextStock),
				averageCostAfter: toUnitCostString(avgCost),
				reference: parsed.reference?.trim() || null,
				notes: parsed.notes?.trim() || null,
			})
			.returning({ id: inventoryStockMovements.id });

		return movement.id;
	});
}

export type WasteHistoryFilters = {
	reason?: string;
	startDate?: string;
	endDate?: string;
};

const MAKASSAR_OFFSET_MS = 8 * 60 * 60 * 1000;

function startOfDay(date: string) {
	const [y, m, d] = date.split("-").map(Number);
	return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0) - MAKASSAR_OFFSET_MS);
}

function endOfDay(date: string) {
	const [y, m, d] = date.split("-").map(Number);
	return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 23, 59, 59, 999) - MAKASSAR_OFFSET_MS);
}

function startOfMonth(offsetMonths: number) {
	const now = new Date(Date.now() + MAKASSAR_OFFSET_MS);
	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offsetMonths, 1) - MAKASSAR_OFFSET_MS);
}

export async function getWasteSummary() {
	const [today, month] = await Promise.all([
		db
			.select({ value: sum(inventoryStockMovements.totalCost) })
			.from(inventoryStockMovements)
			.where(
				and(
					eq(inventoryStockMovements.movementType, "WASTE"),
					gte(inventoryStockMovements.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)),
				),
			),
		db
			.select({ value: sum(inventoryStockMovements.totalCost) })
			.from(inventoryStockMovements)
			.where(
				and(
					eq(inventoryStockMovements.movementType, "WASTE"),
					gte(inventoryStockMovements.createdAt, startOfMonth(0)),
				),
			),
	]);
	return {
		today: toMoneyString(today[0]?.value ?? "0"),
		month: toMoneyString(month[0]?.value ?? "0"),
	};
}

export async function listRecentWaste(
	limit = 20,
	filters: WasteHistoryFilters = {},
): Promise<WasteRowDTO[]> {
	const conditions = [eq(inventoryStockMovements.movementType, "WASTE")];
	if (filters.reason) {
		conditions.push(eq(inventoryStockMovements.reference, filters.reason));
	}
	if (filters.startDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.startDate)) {
		conditions.push(gte(inventoryStockMovements.createdAt, startOfDay(filters.startDate)));
	}
	if (filters.endDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate)) {
		conditions.push(lte(inventoryStockMovements.createdAt, endOfDay(filters.endDate)));
	}
	const rows = await db
		.select({
			id: inventoryStockMovements.id,
			createdAt: inventoryStockMovements.createdAt,
			ingredientName: inventoryIngredients.name,
			ingredientSku: inventoryIngredients.sku,
			baseUnit: inventoryIngredients.baseUnit,
			qtyBase: inventoryStockMovements.inputQty,
			totalCost: inventoryStockMovements.totalCost,
			stockAfter: inventoryStockMovements.stockAfter,
			reference: inventoryStockMovements.reference,
			notes: inventoryStockMovements.notes,
		})
		.from(inventoryStockMovements)
		.innerJoin(
			inventoryIngredients,
			eq(inventoryStockMovements.ingredientId, inventoryIngredients.id),
		)
		.where(and(...conditions))
		.orderBy(desc(inventoryStockMovements.createdAt))
		.limit(limit);

	return rows.map((row) => ({
		id: row.id,
		createdAt: row.createdAt.toISOString(),
		ingredientName: row.ingredientName,
		ingredientSku: row.ingredientSku,
		baseUnit: row.baseUnit,
		qtyBase: toStockString(row.qtyBase),
		totalCost: toMoneyString(row.totalCost),
		stockAfter: toStockString(row.stockAfter),
		reference: row.reference,
		notes: row.notes,
	}));
}
