import { asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryIngredients,
	inventoryStockMovements,
	inventoryStockOpnameLines,
	inventoryStockOpnames,
} from "@/db/schema/inventory";
import {
	computeLineCost,
	InventoryError,
	opnameInputSchema,
	parseLocaleNumber,
	toMoneyString,
	toStockString,
	toUnitCostString,
} from "../shared";
import type { OpnameLineDraft, OpnameSessionDTO } from "./types";

function makeCode() {
	const d = new Date();
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	const h = String(d.getHours()).padStart(2, "0");
	const min = String(d.getMinutes()).padStart(2, "0");
	const s = String(d.getSeconds()).padStart(2, "0");
	return `OPN-${y}${m}${day}-${h}${min}${s}`;
}

export async function listOpnameDraftLines(): Promise<OpnameLineDraft[]> {
	const rows = await db
		.select({
			ingredientId: inventoryIngredients.id,
			ingredientName: inventoryIngredients.name,
			ingredientSku: inventoryIngredients.sku,
			baseUnit: inventoryIngredients.baseUnit,
			systemQty: inventoryIngredients.currentStock,
			unitCostSnapshot: inventoryIngredients.averageCostPerBaseUnit,
		})
		.from(inventoryIngredients)
		.where(eq(inventoryIngredients.isActive, true))
		.orderBy(asc(inventoryIngredients.name));

	return rows.map((row) => ({
		ingredientId: row.ingredientId,
		ingredientName: row.ingredientName,
		ingredientSku: row.ingredientSku,
		baseUnit: row.baseUnit,
		systemQty: toStockString(row.systemQty),
		countedQty: toStockString(row.systemQty),
		unitCostSnapshot: toUnitCostString(row.unitCostSnapshot),
	}));
}

export async function createStockOpname(input: unknown) {
	const parsed = opnameInputSchema.parse(input);

	return await db.transaction(async (tx) => {
		const ingredientIds = parsed.lines.map((line) => line.ingredientId);
		const uniqueIds = [...new Set(ingredientIds)];
		if (uniqueIds.length !== ingredientIds.length) {
			throw new InventoryError("VALIDATION", "Duplicate ingredients found in stock count");
		}

		const ingredients = await tx
			.select()
			.from(inventoryIngredients)
			.where(inArray(inventoryIngredients.id, uniqueIds))
			.for("update");

		const ingredientMap = new Map(ingredients.map((item) => [item.id, item]));
		if (ingredients.length !== uniqueIds.length) {
			throw new InventoryError("NOT_FOUND", "Sebagian bahan tidak ditemukan");
		}

		const [opname] = await tx
			.insert(inventoryStockOpnames)
			.values({ code: makeCode(), notes: parsed.notes?.trim() || null })
			.returning({ id: inventoryStockOpnames.id, code: inventoryStockOpnames.code });

		for (const line of parsed.lines) {
			const ingredient = ingredientMap.get(line.ingredientId);
			if (!ingredient) continue;

			const systemQty = parseLocaleNumber(ingredient.currentStock);
			const countedQty = parseLocaleNumber(line.countedQty);
			const deltaQty = countedQty.minus(systemQty);
			const unitCost = parseLocaleNumber(ingredient.averageCostPerBaseUnit);
			const totalCost = computeLineCost(deltaQty.abs(), unitCost);

			await tx.insert(inventoryStockOpnameLines).values({
				opnameId: opname.id,
				ingredientId: ingredient.id,
				systemQty: toStockString(systemQty),
				countedQty: toStockString(countedQty),
				deltaQty: toStockString(deltaQty),
				unitCostSnapshot: toUnitCostString(unitCost),
				totalCost: toMoneyString(totalCost),
			});

			if (!deltaQty.isZero()) {
				const stockAfter = countedQty;
				await tx
					.update(inventoryIngredients)
					.set({
						currentStock: toStockString(stockAfter),
						updatedAt: new Date(),
					})
					.where(eq(inventoryIngredients.id, ingredient.id));

				await tx.insert(inventoryStockMovements).values({
					ingredientId: ingredient.id,
					movementType: "OPNAME_ADJUSTMENT",
					inputQty: toStockString(deltaQty.abs()),
					inputUnitName: ingredient.baseUnit,
					purchaseUnitId: null,
					conversionFactorSnapshot: "1.0000",
					baseQtyDelta: toStockString(deltaQty),
					totalCost: toMoneyString(totalCost),
					unitCostSnapshot: toUnitCostString(unitCost),
					stockBefore: toStockString(systemQty),
					stockAfter: toStockString(stockAfter),
					averageCostAfter: toUnitCostString(unitCost),
					reference: opname.code,
					notes: parsed.notes?.trim() || null,
				});
			}
		}

		return opname;
	});
}

export async function listOpnameSessions(limit = 20): Promise<OpnameSessionDTO[]> {
	const rows = await db
		.select({
			id: inventoryStockOpnames.id,
			code: inventoryStockOpnames.code,
			notes: inventoryStockOpnames.notes,
			createdAt: inventoryStockOpnames.createdAt,
			lineCount: count(inventoryStockOpnameLines.id),
			adjustedCount: sql<number>`count(*) filter (where ${inventoryStockOpnameLines.deltaQty} <> 0)`,
			totalAdjustmentValue: sql<string>`coalesce(sum(${inventoryStockOpnameLines.totalCost}), 0)`,
		})
		.from(inventoryStockOpnames)
		.leftJoin(
			inventoryStockOpnameLines,
			eq(inventoryStockOpnames.id, inventoryStockOpnameLines.opnameId),
		)
		.groupBy(inventoryStockOpnames.id)
		.orderBy(desc(inventoryStockOpnames.createdAt))
		.limit(limit);

	return rows.map((row) => ({
		id: row.id,
		code: row.code,
		notes: row.notes,
		createdAt: row.createdAt.toISOString(),
		lineCount: Number(row.lineCount),
		adjustedCount: Number(row.adjustedCount),
		totalAdjustmentValue: toMoneyString(row.totalAdjustmentValue),
	}));
}
