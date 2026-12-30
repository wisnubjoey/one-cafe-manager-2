import { and, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryIngredients,
	inventoryPurchaseUnits,
	inventoryStockMovements,
	inventoryVendors,
} from "@/db/schema/inventory";
import {
	calculateMovingAverageCost,
	computeUnitCost,
	convertToBase,
	InventoryError,
	parseLocaleNumber,
	stockInInputSchema,
	toConversionString,
	toMoneyString,
	toStockString,
	toUnitCostString,
} from "../shared";
import type { StockInPreview, StockInReceiptDTO } from "./types";

export async function previewStockIn(input: unknown): Promise<StockInPreview> {
	const parsed = stockInInputSchema.parse(input);

	const [ingredient, purchaseUnit] = await Promise.all([
		db.query.inventoryIngredients.findFirst({
			where: eq(inventoryIngredients.id, parsed.ingredientId),
		}),
		db.query.inventoryPurchaseUnits.findFirst({
			where: eq(inventoryPurchaseUnits.id, parsed.purchaseUnitId),
		}),
	]);

	if (!ingredient) throw new InventoryError("NOT_FOUND", "Ingredient not found");
	if (!purchaseUnit || purchaseUnit.ingredientId !== ingredient.id) {
		throw new InventoryError(
			"VALIDATION",
			"Purchase unit does not match the selected ingredient",
		);
	}

	const qtyPurchased = parseLocaleNumber(parsed.qtyPurchased);
	const totalPurchasePrice = parseLocaleNumber(parsed.totalPurchasePrice);
	const conversionFactor = parseLocaleNumber(purchaseUnit.conversionFactor);
	const addedBaseQty = convertToBase(qtyPurchased, conversionFactor);
	const mac = calculateMovingAverageCost({
		currentStock: ingredient.currentStock,
		currentAverageCostPerBaseUnit: ingredient.averageCostPerBaseUnit,
		addedBaseQty,
		totalPurchasePrice,
	});
	const incomingUnitCostPerPurchaseUnit = computeUnitCost(
		totalPurchasePrice,
		qtyPurchased,
		2,
	);

	return {
		ingredientId: ingredient.id,
		ingredientName: ingredient.name,
		baseUnit: ingredient.baseUnit,
		purchaseUnitId: purchaseUnit.id,
		purchaseUnitName: purchaseUnit.unitName,
		conversionFactor: toConversionString(conversionFactor),
		qtyPurchased: toStockString(qtyPurchased),
		addedBaseQty: toStockString(addedBaseQty),
		totalPurchasePrice: toMoneyString(totalPurchasePrice),
		incomingUnitCostPerPurchaseUnit: toMoneyString(incomingUnitCostPerPurchaseUnit),
		incomingUnitCostPerBaseUnit: toUnitCostString(mac.incomingUnitCost),
		currentStock: toStockString(mac.previousStock),
		currentAverageCost: toUnitCostString(mac.previousAverageCost),
		nextStock: toStockString(mac.nextStock),
		nextAverageCost: toUnitCostString(mac.nextAverageCost),
	};
}

export async function receiveStock(input: unknown) {
	const parsed = stockInInputSchema.parse(input);

	const receipt = await db.transaction(async (tx) => {
		const [ingredient] = await tx
			.select()
			.from(inventoryIngredients)
			.where(eq(inventoryIngredients.id, parsed.ingredientId))
			.for("update");

		if (!ingredient) {
			throw new InventoryError("NOT_FOUND", "Ingredient not found");
		}
		if (!ingredient.isActive) {
			throw new InventoryError("VALIDATION", "Bahan tidak aktif");
		}

		const [purchaseUnit] = await tx
			.select()
			.from(inventoryPurchaseUnits)
			.where(eq(inventoryPurchaseUnits.id, parsed.purchaseUnitId))
			.limit(1);

		if (!purchaseUnit || purchaseUnit.ingredientId !== ingredient.id) {
			throw new InventoryError(
				"VALIDATION",
				"Purchase unit does not match the selected ingredient",
			);
		}

		const qtyPurchased = parseLocaleNumber(parsed.qtyPurchased);
		const totalPurchasePrice = parseLocaleNumber(parsed.totalPurchasePrice);
		const conversionFactor = parseLocaleNumber(purchaseUnit.conversionFactor);
		const addedBaseQty = convertToBase(qtyPurchased, conversionFactor);
		const mac = calculateMovingAverageCost({
			currentStock: ingredient.currentStock,
			currentAverageCostPerBaseUnit: ingredient.averageCostPerBaseUnit,
			addedBaseQty,
			totalPurchasePrice,
		});

		const unitCostPerPurchaseUnit = computeUnitCost(
			totalPurchasePrice,
			qtyPurchased,
			2,
		);

		await tx
			.update(inventoryIngredients)
			.set({
				currentStock: toStockString(mac.nextStock),
				averageCostPerBaseUnit: toUnitCostString(mac.nextAverageCost),
				updatedAt: new Date(),
			})
			.where(eq(inventoryIngredients.id, ingredient.id));

		await tx
			.update(inventoryPurchaseUnits)
			.set({
				lastPurchasePrice: toMoneyString(unitCostPerPurchaseUnit),
				updatedAt: new Date(),
			})
			.where(eq(inventoryPurchaseUnits.id, purchaseUnit.id));

		const [movement] = await tx
			.insert(inventoryStockMovements)
			.values({
				ingredientId: ingredient.id,
				movementType: "STOCK_IN",
				inputQty: toStockString(qtyPurchased),
				inputUnitName: purchaseUnit.unitName,
				purchaseUnitId: purchaseUnit.id,
				vendorId: parsed.vendorId || null,
				paymentStatus: parsed.paymentStatus ?? "UNPAID",
				conversionFactorSnapshot: toConversionString(conversionFactor),
				baseQtyDelta: toStockString(mac.addedBaseQty),
				totalCost: toMoneyString(totalPurchasePrice),
				unitCostSnapshot: toUnitCostString(mac.incomingUnitCost),
				stockBefore: toStockString(mac.previousStock),
				stockAfter: toStockString(mac.nextStock),
				averageCostAfter: toUnitCostString(mac.nextAverageCost),
				reference: parsed.reference?.trim() || null,
				notes: parsed.notes?.trim() || null,
			})
			.returning();

		return {
			movement,
			ingredient,
		};
	});

	return receipt.movement.id;
}

export type StockInHistoryFilters = {
	vendorId?: string;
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

export async function listRecentStockIns(
	limit = 20,
	filters: StockInHistoryFilters = {},
): Promise<StockInReceiptDTO[]> {
	const conditions = [eq(inventoryStockMovements.movementType, "STOCK_IN")];
	if (filters.vendorId && /^[\da-f-]{36}$/i.test(filters.vendorId)) {
		conditions.push(eq(inventoryStockMovements.vendorId, filters.vendorId));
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
			ingredientName: inventoryIngredients.name,
			ingredientSku: inventoryIngredients.sku,
			baseUnit: inventoryIngredients.baseUnit,
			inputQty: inventoryStockMovements.inputQty,
			inputUnitName: inventoryStockMovements.inputUnitName,
			baseQtyDelta: inventoryStockMovements.baseQtyDelta,
			totalCost: inventoryStockMovements.totalCost,
			unitCostSnapshot: inventoryStockMovements.unitCostSnapshot,
			stockAfter: inventoryStockMovements.stockAfter,
			averageCostAfter: inventoryStockMovements.averageCostAfter,
			vendorId: inventoryStockMovements.vendorId,
			vendorName: inventoryVendors.name,
			paymentStatus: inventoryStockMovements.paymentStatus,
			reference: inventoryStockMovements.reference,
			notes: inventoryStockMovements.notes,
			createdAt: inventoryStockMovements.createdAt,
		})
		.from(inventoryStockMovements)
		.innerJoin(
			inventoryIngredients,
			eq(inventoryStockMovements.ingredientId, inventoryIngredients.id),
		)
		.leftJoin(
			inventoryVendors,
			eq(inventoryStockMovements.vendorId, inventoryVendors.id),
		)
		.where(and(...conditions))
		.orderBy(desc(inventoryStockMovements.createdAt))
		.limit(limit);

	return rows.map((row) => ({
		id: row.id,
		ingredientName: row.ingredientName,
		ingredientSku: row.ingredientSku,
		baseUnit: row.baseUnit,
		inputQty: toStockString(row.inputQty),
		inputUnitName: row.inputUnitName,
		baseQtyDelta: toStockString(row.baseQtyDelta),
		totalCost: toMoneyString(row.totalCost),
		unitCostSnapshot: toUnitCostString(row.unitCostSnapshot),
		stockAfter: toStockString(row.stockAfter),
		averageCostAfter: toUnitCostString(row.averageCostAfter),
		vendorId: row.vendorId,
		vendorName: row.vendorName,
		paymentStatus: row.paymentStatus,
		reference: row.reference,
		notes: row.notes,
		createdAt: row.createdAt.toISOString(),
	}));
}
