import { and, count, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryIngredients,
	inventoryStockMovements,
} from "@/db/schema/inventory";
import {
	toConversionString,
	toMoneyString,
	toStockString,
	toUnitCostString,
} from "../shared";
import type { LedgerFilters, LedgerMeta, LedgerRowDTO } from "./types";

const MAKASSAR_OFFSET_MS = 8 * 60 * 60 * 1000;

function startOfDay(date: string) {
	const [y, m, d] = date.split("-").map(Number);
	return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 0, 0, 0) - MAKASSAR_OFFSET_MS);
}

function endOfDay(date: string) {
	const [y, m, d] = date.split("-").map(Number);
	return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 23, 59, 59, 999) - MAKASSAR_OFFSET_MS);
}

function buildWhere(filters: LedgerFilters): SQL | undefined {
	const conditions: SQL[] = [];
	if (filters.ingredientId) {
		conditions.push(eq(inventoryStockMovements.ingredientId, filters.ingredientId));
	}
	if (filters.movementType) {
		conditions.push(eq(inventoryStockMovements.movementType, filters.movementType));
	}
	if (filters.startDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.startDate)) {
		conditions.push(gte(inventoryStockMovements.createdAt, startOfDay(filters.startDate)));
	}
	if (filters.endDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate)) {
		conditions.push(lte(inventoryStockMovements.createdAt, endOfDay(filters.endDate)));
	}
	return conditions.length > 0 ? and(...conditions) : undefined;
}

export async function listLedgerRows(
	filters: LedgerFilters = {},
): Promise<LedgerRowDTO[]> {
	const limit = filters.limit ?? 25;
	const offset = filters.offset ?? 0;
	const where = buildWhere(filters);

	const rows = await db
		.select({
			id: inventoryStockMovements.id,
			createdAt: inventoryStockMovements.createdAt,
			ingredientId: inventoryStockMovements.ingredientId,
			ingredientName: inventoryIngredients.name,
			ingredientSku: inventoryIngredients.sku,
			baseUnit: inventoryIngredients.baseUnit,
			movementType: inventoryStockMovements.movementType,
			inputQty: inventoryStockMovements.inputQty,
			inputUnitName: inventoryStockMovements.inputUnitName,
			conversionFactorSnapshot: inventoryStockMovements.conversionFactorSnapshot,
			baseQtyDelta: inventoryStockMovements.baseQtyDelta,
			totalCost: inventoryStockMovements.totalCost,
			unitCostSnapshot: inventoryStockMovements.unitCostSnapshot,
			stockBefore: inventoryStockMovements.stockBefore,
			stockAfter: inventoryStockMovements.stockAfter,
			averageCostAfter: inventoryStockMovements.averageCostAfter,
			reference: inventoryStockMovements.reference,
			notes: inventoryStockMovements.notes,
		})
		.from(inventoryStockMovements)
		.innerJoin(
			inventoryIngredients,
			eq(inventoryStockMovements.ingredientId, inventoryIngredients.id),
		)
		.where(where)
		.orderBy(desc(inventoryStockMovements.createdAt), desc(inventoryStockMovements.id))
		.limit(limit)
		.offset(offset);

	return rows.map((row) => ({
		id: row.id,
		createdAt: row.createdAt.toISOString(),
		ingredientId: row.ingredientId,
		ingredientName: row.ingredientName,
		ingredientSku: row.ingredientSku,
		baseUnit: row.baseUnit,
		movementType: row.movementType,
		inputQty: toStockString(row.inputQty),
		inputUnitName: row.inputUnitName,
		conversionFactorSnapshot: toConversionString(row.conversionFactorSnapshot),
		baseQtyDelta: toStockString(row.baseQtyDelta),
		totalCost: toMoneyString(row.totalCost),
		unitCostSnapshot: toUnitCostString(row.unitCostSnapshot),
		stockBefore: toStockString(row.stockBefore),
		stockAfter: toStockString(row.stockAfter),
		averageCostAfter: toUnitCostString(row.averageCostAfter),
		reference: row.reference,
		notes: row.notes,
	}));
}

export async function getLedgerMeta(
	filters: LedgerFilters = {},
): Promise<LedgerMeta> {
	const where = buildWhere(filters);
	const [row] = await db
		.select({ value: count() })
		.from(inventoryStockMovements)
		.where(where);
	return { totalRows: Number(row?.value ?? 0) };
}
