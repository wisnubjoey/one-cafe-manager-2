import { count, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import {
	inventoryIngredients,
	inventoryStockMovements,
} from "@/db/schema/inventory";
import {
	computeLineCost,
	formatIdr,
	formatQuantity,
	toMoneyString,
	toStockString,
} from "../shared";

function startOfTodayMakassar() {
	const offsetMs = 8 * 60 * 60 * 1000;
	const now = new Date();
	const shifted = new Date(now.getTime() + offsetMs);
	return new Date(
		Date.UTC(
			shifted.getUTCFullYear(),
			shifted.getUTCMonth(),
			shifted.getUTCDate(),
		) - offsetMs,
	);
}

export type InventoryOverviewDTO = {
	totalIngredients: number;
	activeIngredients: number;
	lowStockCount: number;
	movementsToday: number;
	totalStockValue: string;
	lowStockItems: Array<{
		id: string;
		sku: string;
		name: string;
		baseUnit: string;
		currentStock: string;
		minStockAlert: string;
		averageCostPerBaseUnit: string;
	}>;
	recentMovements: Array<{
		id: string;
		createdAt: string;
		ingredientName: string;
		movementType: string;
		baseQtyDelta: string;
		baseUnit: string;
		reference: string | null;
	}>;
};

export async function getInventoryOverview(): Promise<InventoryOverviewDTO> {
	const [ingredients, movementCountRow, recentMovements] = await Promise.all([
		db.select().from(inventoryIngredients).orderBy(inventoryIngredients.name),
		db
			.select({ value: count() })
			.from(inventoryStockMovements)
			.where(gte(inventoryStockMovements.createdAt, startOfTodayMakassar())),
		db
			.select({
				id: inventoryStockMovements.id,
				createdAt: inventoryStockMovements.createdAt,
				ingredientName: inventoryIngredients.name,
				movementType: inventoryStockMovements.movementType,
				baseQtyDelta: inventoryStockMovements.baseQtyDelta,
				baseUnit: inventoryIngredients.baseUnit,
				reference: inventoryStockMovements.reference,
			})
			.from(inventoryStockMovements)
			.innerJoin(
				inventoryIngredients,
				eq(inventoryStockMovements.ingredientId, inventoryIngredients.id),
			)
			.orderBy(desc(inventoryStockMovements.createdAt))
			.limit(8),
	]);

	const activeIngredients = ingredients.filter((item) => item.isActive);
	const lowStockItems = activeIngredients.filter((item) => {
		return Number(item.currentStock) <= Number(item.minStockAlert);
	});

	const totalStockValue = ingredients.reduce((sum, item) => {
		return sum.plus(computeLineCost(item.currentStock, item.averageCostPerBaseUnit));
	}, computeLineCost("0", "0"));

	return {
		totalIngredients: ingredients.length,
		activeIngredients: activeIngredients.length,
		lowStockCount: lowStockItems.length,
		movementsToday: Number(movementCountRow[0]?.value ?? 0),
		totalStockValue: toMoneyString(totalStockValue),
		lowStockItems: lowStockItems.slice(0, 8).map((item) => ({
			id: item.id,
			sku: item.sku,
			name: item.name,
			baseUnit: item.baseUnit,
			currentStock: toStockString(item.currentStock),
			minStockAlert: toStockString(item.minStockAlert),
			averageCostPerBaseUnit: item.averageCostPerBaseUnit,
		})),
		recentMovements: recentMovements.map((row) => ({
			id: row.id,
			createdAt: row.createdAt.toISOString(),
			ingredientName: row.ingredientName,
			movementType: row.movementType,
			baseQtyDelta: toStockString(row.baseQtyDelta),
			baseUnit: row.baseUnit,
			reference: row.reference,
		})),
	};
}

export function formatOverviewValue(value: string) {
	return formatIdr(value);
}

export function formatOverviewQty(value: string) {
	return formatQuantity(value);
}
