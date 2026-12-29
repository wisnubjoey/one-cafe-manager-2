import { asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryIngredients,
	inventoryPrepBatchInputs,
	inventoryPrepBatches,
	inventoryStockMovements,
} from "@/db/schema/inventory";
import {
	calculateMovingAverageCost,
	computeLineCost,
	computeUnitCost,
	InventoryError,
	parseLocaleNumber,
	prepBatchInputSchema,
	toMoneyString,
	toStockString,
	toUnitCostString,
} from "../shared";
import type { PrepBatchDTO } from "./types";

function makeBatchCode() {
	const d = new Date();
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	const h = String(d.getHours()).padStart(2, "0");
	const min = String(d.getMinutes()).padStart(2, "0");
	const s = String(d.getSeconds()).padStart(2, "0");
	return `PREP-${y}${m}${day}-${h}${min}${s}`;
}

export async function createPrepBatch(input: unknown) {
	const parsed = prepBatchInputSchema.parse(input);

	return await db.transaction(async (tx) => {
		const allIds = [
			parsed.outputIngredientId,
			...parsed.inputs.map((line) => line.ingredientId),
		];
		const uniqueIds = [...new Set(allIds)].sort();
		if (parsed.inputs.some((line) => line.ingredientId === parsed.outputIngredientId)) {
			throw new InventoryError(
				"VALIDATION",
				"Bahan hasil tidak boleh sama dengan bahan input",
			);
		}

		const ingredientRows = await tx
			.select()
			.from(inventoryIngredients)
			.where(inArray(inventoryIngredients.id, uniqueIds))
			.orderBy(asc(inventoryIngredients.id))
			.for("update");

		const ingredientMap = new Map(ingredientRows.map((row) => [row.id, row]));
		for (const id of uniqueIds) {
			if (!ingredientMap.has(id)) {
				throw new InventoryError("NOT_FOUND", "Sebagian bahan tidak ditemukan");
			}
		}

		const outputIngredient = ingredientMap.get(parsed.outputIngredientId);
		if (!outputIngredient) {
			throw new InventoryError("NOT_FOUND", "Bahan hasil tidak ditemukan");
		}
		if (!outputIngredient.isActive) {
			throw new InventoryError("VALIDATION", "Bahan hasil tidak aktif");
		}

		const outputQty = parseLocaleNumber(parsed.outputQty);
		let totalInputCost = parseLocaleNumber("0");
		const preparedInputs = parsed.inputs.map((line) => {
			const ingredient = ingredientMap.get(line.ingredientId);
			if (!ingredient) {
				throw new InventoryError("NOT_FOUND", "Bahan input tidak ditemukan");
			}
			if (!ingredient.isActive) {
				throw new InventoryError("VALIDATION", `Bahan "${ingredient.name}" tidak aktif`);
			}
			const qtyBase = parseLocaleNumber(line.qtyBase);
			const currentStock = parseLocaleNumber(ingredient.currentStock);
			if (qtyBase.gt(currentStock)) {
				throw new InventoryError(
					"INSUFFICIENT_STOCK",
					`Stok "${ingredient.name}" is not enough. Tersedia ${toStockString(currentStock)} ${ingredient.baseUnit}`,
				);
			}
			const unitCost = parseLocaleNumber(ingredient.averageCostPerBaseUnit);
			const totalCost = computeLineCost(qtyBase, unitCost);
			totalInputCost = totalInputCost.plus(totalCost);
			return {
				ingredient,
				qtyBase,
				currentStock,
				nextStock: currentStock.minus(qtyBase),
				unitCost,
				totalCost,
			};
		});

		const outputUnitCost = computeUnitCost(totalInputCost, outputQty, 6);
		const outputMac = calculateMovingAverageCost({
			currentStock: outputIngredient.currentStock,
			currentAverageCostPerBaseUnit: outputIngredient.averageCostPerBaseUnit,
			addedBaseQty: outputQty,
			totalPurchasePrice: totalInputCost,
		});

		const [batch] = await tx
			.insert(inventoryPrepBatches)
			.values({
				batchCode: makeBatchCode(),
				outputIngredientId: outputIngredient.id,
				outputQty: toStockString(outputQty),
				inputTotalCost: toMoneyString(totalInputCost),
				outputUnitCost: toUnitCostString(outputUnitCost),
				notes: parsed.notes?.trim() || null,
			})
			.returning({ id: inventoryPrepBatches.id, batchCode: inventoryPrepBatches.batchCode });

		for (const line of preparedInputs) {
			await tx.insert(inventoryPrepBatchInputs).values({
				batchId: batch.id,
				ingredientId: line.ingredient.id,
				quantityBase: toStockString(line.qtyBase),
				unitCostSnapshot: toUnitCostString(line.unitCost),
				totalCost: toMoneyString(line.totalCost),
			});

			await tx
				.update(inventoryIngredients)
				.set({
					currentStock: toStockString(line.nextStock),
					updatedAt: new Date(),
				})
				.where(eq(inventoryIngredients.id, line.ingredient.id));

			await tx.insert(inventoryStockMovements).values({
				ingredientId: line.ingredient.id,
				movementType: "PREP_OUT",
				inputQty: toStockString(line.qtyBase),
				inputUnitName: line.ingredient.baseUnit,
				purchaseUnitId: null,
				conversionFactorSnapshot: "1.0000",
				baseQtyDelta: toStockString(line.qtyBase.neg()),
				totalCost: toMoneyString(line.totalCost),
				unitCostSnapshot: toUnitCostString(line.unitCost),
				stockBefore: toStockString(line.currentStock),
				stockAfter: toStockString(line.nextStock),
				averageCostAfter: toUnitCostString(line.unitCost),
				reference: batch.batchCode,
				notes: parsed.notes?.trim() || null,
			});
		}

		await tx
			.update(inventoryIngredients)
			.set({
				currentStock: toStockString(outputMac.nextStock),
				averageCostPerBaseUnit: toUnitCostString(outputMac.nextAverageCost),
				updatedAt: new Date(),
			})
			.where(eq(inventoryIngredients.id, outputIngredient.id));

		await tx.insert(inventoryStockMovements).values({
			ingredientId: outputIngredient.id,
			movementType: "PREP_IN",
			inputQty: toStockString(outputQty),
			inputUnitName: outputIngredient.baseUnit,
			purchaseUnitId: null,
			conversionFactorSnapshot: "1.0000",
			baseQtyDelta: toStockString(outputMac.addedBaseQty),
			totalCost: toMoneyString(totalInputCost),
			unitCostSnapshot: toUnitCostString(outputUnitCost),
			stockBefore: toStockString(outputMac.previousStock),
			stockAfter: toStockString(outputMac.nextStock),
			averageCostAfter: toUnitCostString(outputMac.nextAverageCost),
			reference: batch.batchCode,
			notes: parsed.notes?.trim() || null,
		});

		return batch;
	});
}

export async function listPrepBatches(limit = 20): Promise<PrepBatchDTO[]> {
	const batches = await db.query.inventoryPrepBatches.findMany({
		with: {
			outputIngredient: true,
			inputs: {
				with: { ingredient: true },
			},
		},
		orderBy: [desc(inventoryPrepBatches.createdAt)],
		limit,
	});

	return batches.map((batch) => ({
		id: batch.id,
		batchCode: batch.batchCode,
		outputIngredientName: batch.outputIngredient.name,
		outputIngredientSku: batch.outputIngredient.sku,
		baseUnit: batch.outputIngredient.baseUnit,
		outputQty: toStockString(batch.outputQty),
		inputTotalCost: toMoneyString(batch.inputTotalCost),
		outputUnitCost: toUnitCostString(batch.outputUnitCost),
		notes: batch.notes,
		createdAt: batch.createdAt.toISOString(),
		inputs: batch.inputs.map((line) => ({
			ingredientId: line.ingredientId,
			ingredientName: line.ingredient.name,
			baseUnit: line.ingredient.baseUnit,
			quantityBase: toStockString(line.quantityBase),
			unitCostSnapshot: toUnitCostString(line.unitCostSnapshot),
			totalCost: toMoneyString(line.totalCost),
		})),
	}));
}
